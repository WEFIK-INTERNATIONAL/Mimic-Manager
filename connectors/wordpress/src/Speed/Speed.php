<?php
/**
 * Front-end speed switches.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Speed;

use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Applies the switches through WordPress's own script, style and hint APIs. Nothing rewrites the page HTML.
 */
final class Speed {

	public const SWITCHES = [ 'defer_scripts', 'defer_exclude', 'preconnect', 'font_swap', 'disable_emojis', 'disable_migrate', 'disable_embed' ];

	/**
	 * Hooks the switches that are on.
	 */
	public static function register(): void {
		if ( is_admin() ) {
			return;
		}
		$on = Settings::all();
		if ( $on['disable_emojis'] ) {
			remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
			remove_action( 'wp_print_styles', 'print_emoji_styles' );
			remove_action( 'wp_enqueue_scripts', 'wp_enqueue_emoji_styles' );
			add_filter( 'emoji_svg_url', '__return_false' );
		}
		if ( $on['disable_embed'] ) {
			remove_action( 'wp_head', 'wp_oembed_add_host_js' );
			add_action( 'wp_enqueue_scripts', static fn() => wp_deregister_script( 'wp-embed' ), PHP_INT_MAX );
		}
		if ( $on['disable_migrate'] ) {
			add_action( 'wp_default_scripts', [ self::class, 'drop_migrate' ], PHP_INT_MAX );
		}
		if ( $on['defer_scripts'] ) {
			add_action( 'wp_print_scripts', [ self::class, 'defer' ], PHP_INT_MAX );
			add_action( 'wp_print_footer_scripts', [ self::class, 'defer' ], 1 );
		}
		if ( $on['font_swap'] ) {
			add_filter( 'style_loader_src', [ self::class, 'swap_fonts' ] );
		}
		if ( '' !== $on['preconnect'] ) {
			add_filter( 'wp_resource_hints', [ self::class, 'preconnect' ], 10, 2 );
		}
	}

	/**
	 * Removes jQuery Migrate from jQuery's dependencies.
	 *
	 * @param \WP_Scripts $scripts Script registry.
	 */
	public static function drop_migrate( \WP_Scripts $scripts ): void {
		if ( isset( $scripts->registered['jquery'] ) ) {
			$scripts->registered['jquery']->deps = array_diff( $scripts->registered['jquery']->deps, [ 'jquery-migrate' ] );
		}
	}

	/**
	 * Marks queued scripts as deferrable. WordPress keeps any script blocking when something it cannot defer needs it.
	 */
	public static function defer(): void {
		$scripts = wp_scripts();
		$exclude = preg_split( '/[\s,]+/', Settings::get( 'defer_exclude' ), -1, PREG_SPLIT_NO_EMPTY );
		$queue   = $scripts->queue;
		$seen    = [];
		while ( $queue ) {
			$handle = array_pop( $queue );
			$script = $scripts->registered[ $handle ] ?? null;
			if ( ! $script || isset( $seen[ $handle ] ) ) {
				continue;
			}
			$seen[ $handle ] = true;
			array_push( $queue, ...$script->deps );
			if ( $script->src && ! in_array( $handle, $exclude, true ) && ! $scripts->get_data( $handle, 'strategy' ) ) {
				$scripts->add_data( $handle, 'strategy', 'defer' );
			}
		}
	}

	/**
	 * Lets text show before Google Fonts arrive.
	 *
	 * @param mixed $src Stylesheet URL.
	 */
	public static function swap_fonts( mixed $src ): mixed {
		if ( is_string( $src ) && 'fonts.googleapis.com' === wp_parse_url( $src, PHP_URL_HOST ) && ! str_contains( $src, 'display=' ) ) {
			return $src . ( str_contains( $src, '?' ) ? '&' : '?' ) . 'display=swap';
		}
		return $src;
	}

	/**
	 * Adds preconnect hints.
	 *
	 * @param array<int, mixed> $urls Hints.
	 * @param string            $type Relation type.
	 * @return array<int, mixed>
	 */
	public static function preconnect( array $urls, string $type ): array {
		return 'preconnect' === $type ? array_merge( $urls, explode( "\n", Settings::get( 'preconnect' ) ) ) : $urls;
	}

	/**
	 * Changes switches, and puts them back when the home page stops loading.
	 *
	 * @param array<string, mixed> $changes New values.
	 * @return array{settings: array<string, mixed>, before: array<string, int>|null, after: array<string, int>|null}
	 * @throws Problem When the change was undone.
	 */
	public static function update( array $changes ): array {
		$changes = array_intersect_key( $changes, array_flip( self::SWITCHES ) );
		$old     = Settings::all();
		$before  = self::measure();
		$new     = Settings::update( $changes );
		$after   = self::measure();
		if ( $before && 200 === $before['status'] && $after && $after['status'] >= 500 ) {
			Settings::update( $old );
			/* translators: %d: HTTP status code. */
			throw new Problem( sprintf( esc_html__( 'Your home page answered with an error (HTTP %d) after this change, so the change was undone.', 'mimic-manager' ), (int) $after['status'] ), 422 );
		}
		return [
			'settings' => $new,
			'before'   => $before,
			'after'    => $after,
		];
	}

	/**
	 * Loads the home page as a visitor and counts what it asks for.
	 *
	 * @return array<string, int>|null Null when the server cannot reach itself.
	 */
	public static function measure(): ?array {
		$response = wp_remote_get(
			add_query_arg( 'mimic_manager_measure', wp_rand(), home_url( '/' ) ),
			[
				'timeout'   => 15,
				// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- Core filter for loopback requests.
				'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
			]
		);
		if ( is_wp_error( $response ) ) {
			return null;
		}
		$html   = wp_remote_retrieve_body( $response );
		$counts = [
			'status'   => (int) wp_remote_retrieve_response_code( $response ),
			'bytes'    => strlen( $html ),
			'scripts'  => 0,
			'blocking' => 0,
			'styles'   => 0,
			'images'   => 0,
		];
		$tags   = new \WP_HTML_Tag_Processor( $html );
		while ( $tags->next_tag() ) {
			$tag = $tags->get_tag();
			if ( 'SCRIPT' === $tag && $tags->get_attribute( 'src' ) ) {
				++$counts['scripts'];
				if ( null === $tags->get_attribute( 'defer' ) && null === $tags->get_attribute( 'async' ) && 'module' !== $tags->get_attribute( 'type' ) ) {
					++$counts['blocking'];
				}
			} elseif ( 'LINK' === $tag && 'stylesheet' === $tags->get_attribute( 'rel' ) ) {
				++$counts['styles'];
			} elseif ( 'IMG' === $tag ) {
				++$counts['images'];
			}
		}
		return $counts;
	}
}
