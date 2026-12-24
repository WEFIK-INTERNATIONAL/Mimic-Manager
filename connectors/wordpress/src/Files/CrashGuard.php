<?php
/**
 * Undoes file changes that break the site.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Log;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Loads the site after a change, the same way the WordPress theme and plugin editors do.
 */
final class CrashGuard {

	/**
	 * Makes a change and takes it back when it causes a fatal error.
	 *
	 * @param string[] $paths Absolute paths being changed, both ends for a move.
	 * @param callable $apply Makes the change.
	 * @param callable $undo  Takes it back.
	 * @return string 'not_needed', 'passed', 'unverified' or 'already_broken'.
	 * @throws Problem When the change was undone.
	 */
	public static function run( array $paths, callable $apply, callable $undo ): string {
		if ( ! Settings::get( 'crash_guard' ) || ! array_filter( $paths, [ self::class, 'is_loaded' ] ) ) {
			$apply();
			return 'not_needed';
		}
		self::change( $paths, $apply );
		[ $after, $requests ] = self::check();
		if ( null === $after ) {
			return 'unverified';
		}
		if ( '' === $after ) {
			return 'passed';
		}
		self::change( $paths, $undo );
		// Only as far as the request that failed. An error further on was there before and is not this change's fault.
		[ $again ] = self::check( $requests );
		if ( $again ) {
			// The site was failing before this change, so the change may be the repair.
			self::change( $paths, $apply );
			return 'already_broken';
		}
		Log::add( 'reverted', Paths::relative( $paths[0] ) );
		throw new Problem(
			sprintf(
				null === $again
					/* translators: %s: PHP error message. */
					? esc_html__( 'This change caused a fatal error, so it was undone. The server could not load your site again, so open it to make sure that it works. PHP said: %s', 'mimic-manager' )
					/* translators: %s: PHP error message. */
					: esc_html__( 'This change caused a fatal error, so it was undone and your site is still running. PHP said: %s', 'mimic-manager' ),
				esc_html( $after )
			),
			422,
			'mimic_manager_crash'
		);
	}

	/**
	 * Makes several changes that belong together. When one of them fails or the site breaks, all are taken back.
	 *
	 * @param string[]     $paths Absolute paths being changed, both ends for moves.
	 * @param callable[][] $steps For each change, what makes it and what takes it back.
	 * @return string See run().
	 * @throws Problem When everything was undone.
	 */
	public static function run_all( array $paths, array $steps ): string {
		$done = [];
		$undo = static function () use ( &$done ): void {
			while ( $done ) {
				array_pop( $done )();
			}
		};
		return self::run(
			$paths,
			static function () use ( $steps, $undo, &$done ): void {
				try {
					foreach ( $steps as [ $make, $take_back ] ) {
						$make();
						$done[] = $take_back;
					}
				} catch ( Problem $e ) {
					$undo();
					throw $e;
				}
			},
			$undo
		);
	}

	/**
	 * Makes a change and drops the compiled code PHP keeps for these paths. Otherwise the check would run the old code and miss the error.
	 *
	 * @param string[] $paths  Absolute paths being changed.
	 * @param callable $change Makes the change.
	 */
	private static function change( array $paths, callable $change ): void {
		$files = self::files( $paths );
		// Before the change as well, because PHP 8.0 cannot drop the code of a file that is gone.
		array_map( [ Disk::class, 'refresh' ], $files );
		$change();
		array_map( [ Disk::class, 'refresh' ], [ ...$files, ...self::files( $paths ) ] );
	}

	/**
	 * Every file at or below some paths.
	 *
	 * @param string[] $paths Absolute paths.
	 * @return string[]
	 */
	private static function files( array $paths ): array {
		$files = [];
		foreach ( $paths as $path ) {
			foreach ( Disk::files( $path ) as $file ) {
				$files[] = $file;
			}
		}
		return $files;
	}

	/**
	 * Whether WordPress runs PHP from this path.
	 *
	 * @param string $path Absolute path.
	 */
	private static function is_loaded( string $path ): bool {
		$relative = Paths::relative( $path );
		if ( ! is_dir( $path ) && ! preg_match( '/\.(php|phtml|inc|json)$/i', $relative ) ) {
			return false;
		}
		$loaded = [ 'mu-plugins', ...preg_filter( '/^/', 'themes/', Paths::active_themes() ) ];
		foreach ( Paths::active_plugins() as $plugin ) {
			$loaded[] = 'plugins/' . strtok( $plugin, '/' );
		}
		foreach ( $loaded as $folder ) {
			if ( Paths::is_within( $relative, $folder ) ) {
				return true;
			}
		}
		return ! str_contains( $relative, '/' ) && str_ends_with( $relative, '.php' );
	}

	/**
	 * Loads the front page and the dashboard as the current user, and the front page as a visitor, for whom other code can run.
	 *
	 * @param int $requests How many of these requests to make.
	 * @return array{0: string|null, 1: int} Error message, '' when all load, null when the server cannot reach itself; and the number of requests made.
	 */
	private static function check( int $requests = 3 ): array {
		$plan = array_slice( [ [ 'front', true ], [ 'dashboard', true ], [ 'front', false ] ], 0, $requests );
		$seen = array_fill_keys( array_column( $plan, 0 ), false );
		foreach ( $plan as $i => [ $page, $logged_in ] ) {
			$key   = md5( wp_generate_password( 32, false ) );
			$proof = [
				'wp_scrape_key'   => $key,
				'wp_scrape_nonce' => wp_generate_password( 32, false ),
			];
			$url   = 'front' === $page ? home_url( '/' ) : admin_url();
			set_transient( 'scrape_key_' . $key, $proof['wp_scrape_nonce'], MINUTE_IN_SECONDS );

			$headers = [ 'Cache-Control' => 'no-cache' ];
			if ( isset( $_SERVER['PHP_AUTH_USER'], $_SERVER['PHP_AUTH_PW'] ) ) {
				// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- HTTP Basic auth for the loopback request, as core does.
				$headers['Authorization'] = 'Basic ' . base64_encode( wp_unslash( $_SERVER['PHP_AUTH_USER'] ) . ':' . wp_unslash( $_SERVER['PHP_AUTH_PW'] ) );
			}
			$response = wp_remote_get(
				add_query_arg( $proof, $url ),
				[
					'timeout'   => 20,
					// Page caches let a request with a login cookie through. WordPress does not accept this value, so it stays a visitor.
					'cookies'   => $logged_in ? self::cookies() : [ LOGGED_IN_COOKIE => 'visitor' ],
					'headers'   => $headers,
					// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- Core filter for loopback requests.
					'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
				]
			);
			delete_transient( 'scrape_key_' . $key );

			$body = wp_remote_retrieve_body( $response );
			if ( preg_match( "/###### wp_scraping_result_start:$key ######(.*?)###### wp_scraping_result_end:$key ######/s", $body, $match ) ) {
				$result = json_decode( trim( $match[1] ), true );
				if ( is_array( $result ) && isset( $result['message'] ) ) {
					return [ strtok( (string) $result['message'], "\n" ) . ' (' . basename( (string) ( $result['file'] ?? '' ) ) . ':' . (int) ( $result['line'] ?? 0 ) . ')', $i + 1 ];
				}
				$seen[ $page ] = true;
				continue;
			}
			// Must-use plugins and drop-ins load before WordPress starts reporting, so they only show up as a server error. A visitor can also get one because the site is closed.
			$status = (int) wp_remote_retrieve_response_code( $response );
			if ( $logged_in && $status >= 500 ) {
				/* translators: %d: HTTP status code. */
				return [ sprintf( __( 'the site answered with HTTP status %d', 'mimic-manager' ), $status ), $i + 1 ];
			}
			if ( is_wp_error( $response ) && 'dashboard' === $page ) {
				break; // Every request that gets no answer costs 20 seconds.
			}
		}
		return [ in_array( false, $seen, true ) ? null : '', $requests ];
	}

	/**
	 * Cookies that make a request to this same site count as the current user.
	 *
	 * @return array<string, string>
	 */
	private static function cookies(): array {
		$cookies = [];
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Passed back to this same site unchanged so the request is logged in, as core does.
		foreach ( wp_unslash( $_COOKIE ) as $name => $value ) {
			if ( is_string( $value ) ) {
				$cookies[ $name ] = $value;
			}
		}
		// Browsers send the wp-admin login cookie only to wp-admin, not to this REST request, so make a short-lived one for the same session.
		$secure = str_starts_with( admin_url(), 'https:' );

		$cookies[ $secure ? SECURE_AUTH_COOKIE : AUTH_COOKIE ] = wp_generate_auth_cookie( get_current_user_id(), time() + MINUTE_IN_SECONDS, $secure ? 'secure_auth' : 'auth', wp_get_session_token() );
		return $cookies;
	}
}
