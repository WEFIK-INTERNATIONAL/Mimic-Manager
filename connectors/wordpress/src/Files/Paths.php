<?php
/**
 * Path rules for the file manager.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Turns user-supplied relative paths into safe absolute ones, and says what may be done with them.
 */
final class Paths {

	/**
	 * Absolute, resolved root. Everything stays inside it.
	 */
	public static function root(): string {
		$root = realpath( WP_CONTENT_DIR );
		if ( false === $root ) {
			throw new Problem( esc_html__( 'The wp-content folder could not be found.', 'mimic-manager' ), 500 );
		}
		return $root;
	}

	/**
	 * Resolves a path relative to wp-content. The parent folder must exist; the item itself may not.
	 *
	 * @param string $relative   Path relative to wp-content.
	 * @param bool   $must_exist Whether the item has to exist.
	 * @return string Absolute path. For a link, the path of the link itself.
	 * @throws Problem When the path is not allowed.
	 */
	public static function resolve( string $relative, bool $must_exist = true ): string {
		$relative = trim( $relative, '/' );
		$root     = self::root();
		if ( '' === $relative ) {
			return $root;
		}
		if ( str_contains( $relative, "\0" ) || str_contains( $relative, '\\' ) || array_intersect( explode( '/', $relative ), [ '', '.', '..' ] ) ) {
			throw new Problem( esc_html__( 'That path is not valid.', 'mimic-manager' ) );
		}
		$parent = realpath( dirname( $root . '/' . $relative ) );
		if ( false === $parent || ! self::is_within( $parent, $root ) ) {
			throw new Problem( esc_html__( 'That folder does not exist, or it leads outside wp-content.', 'mimic-manager' ), 404 );
		}
		$path = $parent . '/' . basename( $relative );
		if ( is_link( $path ) ) {
			$target = realpath( $path );
			if ( false === $target || ! self::is_within( $target, $root ) ) {
				throw new Problem( esc_html__( 'This is a link to a place outside wp-content.', 'mimic-manager' ), 403 );
			}
			if ( self::is_within( $target, Storage::path() ) ) {
				throw new Problem( esc_html__( 'That item does not exist.', 'mimic-manager' ), 404 );
			}
		}
		if ( self::is_within( $path, Storage::path() ) || ( $must_exist && ! file_exists( $path ) ) ) {
			throw new Problem( esc_html__( 'That item does not exist.', 'mimic-manager' ), 404 );
		}
		return $path;
	}

	/**
	 * Resolves a path whose contents will be read, copied or changed.
	 *
	 * @param string $relative   Path relative to wp-content.
	 * @param bool   $must_exist Whether the item has to exist.
	 * @throws Problem When the item is protected.
	 */
	public static function resolve_open( string $relative, bool $must_exist = true ): string {
		$path   = self::resolve( $relative, $must_exist );
		$target = is_link( $path ) ? (string) realpath( $path ) : $path;
		if ( self::is_protected( self::relative( $path ) ) || self::is_protected( self::relative( $target ) ) ) {
			throw new Problem( esc_html__( 'This file is protected because it can hold passwords or server rules.', 'mimic-manager' ), 403, 'mimic_manager_protected' );
		}
		return $path;
	}

	/**
	 * Resolves an existing folder.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @throws Problem When it is not a folder.
	 */
	public static function resolve_dir( string $relative ): string {
		$path = self::resolve_open( $relative );
		if ( ! is_dir( $path ) ) {
			throw new Problem( esc_html__( 'That is not a folder.', 'mimic-manager' ) );
		}
		return (string) realpath( $path );
	}

	/**
	 * Path relative to wp-content.
	 *
	 * @param string $path Absolute path.
	 */
	public static function relative( string $path ): string {
		return ltrim( substr( $path, strlen( self::root() ) ), '/' );
	}

	/**
	 * Whether a path is a folder or something inside it.
	 *
	 * @param string $path   Absolute path.
	 * @param string $folder Absolute folder.
	 */
	public static function is_within( string $path, string $folder ): bool {
		return $path === $folder || str_starts_with( $path, rtrim( $folder, '/' ) . '/' );
	}

	/**
	 * Whether any part of a relative path names a secret or server-rule file.
	 *
	 * @param string $relative Relative path or bare name.
	 */
	public static function is_protected( string $relative ): bool {
		foreach ( explode( '/', strtolower( $relative ) ) as $part ) {
			if ( preg_match( '/^\.|^wp-config|^web\.config$|^php\.ini$|\.(sql|dump|sqlite3?|db|key|pem|p12|pfx)([^a-z0-9]|$)/', $part ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Checks a new file or folder name.
	 *
	 * @param string $name Proposed name.
	 * @return string The name, trimmed.
	 * @throws Problem When the name is not allowed.
	 */
	public static function check_name( string $name ): string {
		$name = trim( $name );
		if ( '' === $name || strlen( $name ) > 255 || preg_match( '#[/\\\\:*?"<>|\x00-\x1f\x7f]#', $name ) || str_ends_with( $name, '.' ) ) {
			throw new Problem( esc_html__( 'Names cannot be empty, end with a dot, or contain / \ : * ? " < > |', 'mimic-manager' ) );
		}
		if ( self::is_protected( $name ) ) {
			throw new Problem( esc_html__( 'That name is reserved for protected files, such as server rules, configuration and database dumps.', 'mimic-manager' ), 403, 'mimic_manager_protected' );
		}
		return $name;
	}

	/**
	 * Why an item cannot be moved, renamed or trashed. Empty when it can.
	 *
	 * @param string $path Absolute path.
	 */
	public static function lock_reason( string $path ): string {
		$relative = self::relative( $path );
		if ( in_array( $relative, [ '', 'plugins', 'themes', 'uploads', 'mu-plugins', 'languages' ], true ) ) {
			return __( 'WordPress needs this folder.', 'mimic-manager' );
		}
		$own = realpath( MIMIC_MANAGER_DIR );
		if ( $own && ( self::is_within( $path, $own ) || self::is_within( $own, $path ) ) ) {
			return __( 'This belongs to Mimic Manager itself.', 'mimic-manager' );
		}
		if ( self::is_within( Storage::path(), $path ) ) {
			return __( 'This folder holds the trash and backups.', 'mimic-manager' );
		}
		foreach ( self::active_plugins() as $plugin ) {
			if ( "plugins/$plugin" === $relative || 'plugins/' . strtok( $plugin, '/' ) === $relative ) {
				return __( 'This plugin is active. Deactivate it first.', 'mimic-manager' );
			}
		}
		if ( in_array( $relative, preg_filter( '/^/', 'themes/', self::active_themes() ), true ) ) {
			return __( 'This theme is active. Switch themes first.', 'mimic-manager' );
		}
		return '';
	}

	/**
	 * Active plugin files, relative to the plugins folder.
	 *
	 * @return string[]
	 */
	public static function active_plugins(): array {
		$plugins = array_keys( (array) get_site_option( 'active_sitewide_plugins', [] ) );
		return array_merge( $plugins, ...array_map( static fn( $value ) => (array) $value, self::site_options( 'active_plugins' ) ) );
	}

	/**
	 * Folders of active themes and their parents.
	 *
	 * @return string[]
	 */
	public static function active_themes(): array {
		return array_unique( array_merge( [ get_stylesheet(), get_template() ], self::site_options( 'stylesheet' ), self::site_options( 'template' ) ) );
	}

	/**
	 * Reads an option from every site that shares wp-content.
	 *
	 * @param string $name Option name.
	 * @return array<int, mixed>
	 */
	private static function site_options( string $name ): array {
		if ( ! is_multisite() ) {
			return [ get_option( $name, [] ) ];
		}
		// ponytail: visits every site once per request; store a network-wide index if networks with thousands of sites need it.
		static $cache    = [];
		$key             = $name . wp_cache_get_last_changed( 'sites' );
		$cache[ $key ] ??= array_map(
			static fn( $site ) => get_blog_option( (int) $site, $name, [] ),
			get_sites(
				[
					'fields' => 'ids',
					'number' => 0,
				]
			)
		);
		return $cache[ $key ];
	}

	/**
	 * Finds a free name in a folder by adding a number.
	 *
	 * @param string $folder Absolute folder.
	 * @param string $name   Wanted name.
	 */
	public static function free_name( string $folder, string $name ): string {
		$dot  = is_dir( "$folder/$name" ) ? false : strrpos( $name, '.' );
		$base = $dot ? substr( $name, 0, $dot ) : $name;
		$ext  = $dot ? substr( $name, $dot ) : '';
		$free = $name;
		$i    = 2;
		while ( file_exists( "$folder/$free" ) || is_link( "$folder/$free" ) ) {
			$free = "$base-$i$ext";
			++$i;
		}
		return $free;
	}
}
