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
		$apply();
		$after = self::check();
		if ( null === $after ) {
			return 'unverified';
		}
		if ( '' === $after ) {
			return 'passed';
		}
		$undo();
		if ( self::check() ) {
			// The site was failing before this change, so the change may be the repair.
			$apply();
			return 'already_broken';
		}
		Log::add( 'reverted', Paths::relative( $paths[0] ) );
		throw new Problem(
			sprintf(
				/* translators: %s: PHP error message. */
				esc_html__( 'This change caused a fatal error, so it was undone and your site is still running. PHP said: %s', 'mimic-manager' ),
				esc_html( $after )
			),
			422,
			'mimic_manager_crash'
		);
	}

	/**
	 * Whether WordPress runs PHP from this path.
	 *
	 * @param string $path Absolute path.
	 */
	private static function is_loaded( string $path ): bool {
		$relative = Paths::relative( $path );
		if ( ! is_dir( $path ) && ! preg_match( '/\.(php|inc|json)$/i', $relative ) ) {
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
	 * Requests the front end and the admin.
	 *
	 * @return string|null Error message, '' when both load, null when the server cannot reach itself.
	 */
	private static function check(): ?string {
		$verified = true;
		foreach ( [ home_url( '/' ), admin_url() ] as $url ) {
			$key   = md5( wp_generate_password( 32, false ) );
			$nonce = wp_generate_password( 32, false );
			set_transient( 'scrape_key_' . $key, $nonce, MINUTE_IN_SECONDS );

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

			$headers = [ 'Cache-Control' => 'no-cache' ];
			if ( isset( $_SERVER['PHP_AUTH_USER'], $_SERVER['PHP_AUTH_PW'] ) ) {
				// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- HTTP Basic auth for the loopback request, as core does.
				$headers['Authorization'] = 'Basic ' . base64_encode( wp_unslash( $_SERVER['PHP_AUTH_USER'] ) . ':' . wp_unslash( $_SERVER['PHP_AUTH_PW'] ) );
			}
			$response = wp_remote_get(
				add_query_arg(
					[
						'wp_scrape_key'   => $key,
						'wp_scrape_nonce' => $nonce,
					],
					$url
				),
				[
					'timeout'   => 20,
					'cookies'   => $cookies,
					'headers'   => $headers,
					// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- Core filter for loopback requests.
					'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
				]
			);
			delete_transient( 'scrape_key_' . $key );

			$body = wp_remote_retrieve_body( $response );
			if ( ! preg_match( "/###### wp_scraping_result_start:$key ######(.*?)###### wp_scraping_result_end:$key ######/s", $body, $match ) ) {
				// Must-use plugins and drop-ins load before WordPress starts reporting, so they only show up as a server error.
				$status = (int) wp_remote_retrieve_response_code( $response );
				if ( $status >= 500 ) {
					/* translators: %d: HTTP status code. */
					return sprintf( __( 'the site answered with HTTP status %d', 'mimic-manager' ), $status );
				}
				// A cached page, for example. The other address may still show an error.
				$verified = false;
				continue;
			}
			$result = json_decode( trim( $match[1] ), true );
			if ( is_array( $result ) && isset( $result['message'] ) ) {
				return strtok( (string) $result['message'], "\n" ) . ' (' . basename( (string) ( $result['file'] ?? '' ) ) . ':' . (int) ( $result['line'] ?? 0 ) . ')';
			}
		}
		return $verified ? '' : null;
	}
}
