<?php
/**
 * Plugin settings.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

use Wefik\MimicManager\Files\Access;

defined( 'ABSPATH' ) || exit;

/**
 * One option holding every setting, always merged over defaults.
 */
final class Settings {

	public const OPTION = 'mimic_manager_settings';

	public const DEFAULTS = [
		'trash_days'          => 30,
		'backups_per_file'    => 20,
		'crash_guard'         => true,
		'update_check'        => true,
		'webp_auto'           => true,
		'webp_quality'        => 82,
		'webp_deliver'        => true,
		'defer_scripts'       => false,
		'defer_exclude'       => 'jquery-core, jquery-migrate',
		'preconnect'          => '',
		'font_swap'           => false,
		'disable_emojis'      => false,
		'disable_migrate'     => false,
		'disable_embed'       => false,
		'seo_output'          => true,
		'delete_on_uninstall' => false,
	];

	/**
	 * Kept once for the whole network, because all sites share the same files.
	 */
	private const SHARED = [ 'trash_days', 'backups_per_file', 'crash_guard', 'update_check' ];

	public const SHARED_OPTION = 'mimic_manager_files';

	private const RANGES = [
		'trash_days'       => [ 0, 365 ],
		'backups_per_file' => [ 1, 100 ],
		'webp_quality'     => [ 40, 100 ],
	];

	/**
	 * All settings.
	 *
	 * @return array<string, mixed>
	 */
	public static function all(): array {
		$shared = array_flip( self::SHARED );
		$own    = array_diff_key( (array) get_option( self::OPTION, [] ), $shared );
		$common = array_intersect_key( (array) get_site_option( self::SHARED_OPTION, [] ), $shared );
		return array_merge( self::DEFAULTS, array_intersect_key( $own + $common, self::DEFAULTS ) );
	}

	/**
	 * One setting.
	 *
	 * @param string $key Setting name.
	 */
	public static function get( string $key ): mixed {
		return self::all()[ $key ];
	}

	/**
	 * Saves the given settings and leaves the rest alone. Unknown keys are ignored.
	 *
	 * @param array<string, mixed> $changes New values.
	 * @return array<string, mixed> All settings after saving.
	 */
	public static function update( array $changes ): array {
		$settings = self::all();
		$asked    = $settings['update_check'];
		$shared   = array_flip( self::SHARED );
		if ( ! current_user_can( Access::capability() ) ) {
			$changes = array_diff_key( $changes, $shared );
		}
		foreach ( array_intersect_key( $changes, self::DEFAULTS ) as $key => $value ) {
			$settings[ $key ] = self::sanitize( $key, $value );
		}
		update_option( self::OPTION, array_diff_key( $settings, $shared ) );
		if ( array_intersect_key( $changes, $shared ) ) {
			update_site_option( self::SHARED_OPTION, array_intersect_key( $settings, $shared ) );
		}
		if ( $asked !== $settings['update_check'] ) {
			// WordPress asks again, so an offer appears or disappears at once.
			delete_site_transient( 'update_plugins' );
		}
		return $settings;
	}

	/**
	 * Casts a value to the type of its default.
	 *
	 * @param string $key   Setting name.
	 * @param mixed  $value Raw value.
	 */
	private static function sanitize( string $key, mixed $value ): bool|int|string {
		$default = self::DEFAULTS[ $key ];
		if ( is_bool( $default ) ) {
			return is_scalar( $value ) && rest_sanitize_boolean( $value );
		}
		if ( is_int( $default ) ) {
			[ $min, $max ] = self::RANGES[ $key ];
			return min( $max, max( $min, is_numeric( $value ) ? (int) $value : $default ) );
		}
		$value = sanitize_textarea_field( is_scalar( $value ) ? (string) $value : '' );
		if ( 'preconnect' !== $key ) {
			return $value;
		}
		$origins = [];
		foreach ( preg_split( '/\s+/', $value, -1, PREG_SPLIT_NO_EMPTY ) as $url ) {
			$parts = wp_parse_url( $url );
			if ( is_array( $parts ) && in_array( $parts['scheme'] ?? '', [ 'http', 'https' ], true ) && ! empty( $parts['host'] ) ) {
				$origins[] = $parts['scheme'] . '://' . $parts['host'] . ( isset( $parts['port'] ) ? ':' . $parts['port'] : '' );
			}
		}
		return implode( "\n", array_unique( $origins ) );
	}
}
