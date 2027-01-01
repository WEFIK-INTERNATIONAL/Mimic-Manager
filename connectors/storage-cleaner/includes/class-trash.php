<?php
/**
 * Keeps removed files until they are restored, deleted or too old.
 *
 * @package WefikStorageCleaner
 */

declare( strict_types=1 );

namespace Wefik\StorageCleaner;

defined( 'ABSPATH' ) || exit;

/**
 * A folder in uploads with a random name. Each file gets a number in front of its name, and a note in the database says where it came from.
 *
 * Moving a file needs no space, and the notes are not files. So this also works when the hosting is full. Without the notes, for example
 * after somebody has restored an old database, the files are still here and go back to the uploads folder.
 */
final class Trash {

	private const OPTION = 'wefik_storage_cleaner_folder';
	private const NOTE   = 'wefik_storage_cleaner_file_';

	/**
	 * Days until a file is deleted for good, as for everything else in WordPress.
	 */
	public static function days(): int {
		return EMPTY_TRASH_DAYS > 0 ? (int) EMPTY_TRASH_DAYS : 30;
	}

	/**
	 * Uploads folder of the main site, as WordPress writes it.
	 */
	public static function uploads(): string {
		static $folder = '';
		if ( '' === $folder && is_multisite() ) {
			switch_to_blog( get_main_site_id() );
			$folder = wp_upload_dir( null, false )['basedir'];
			restore_current_blog();
		} elseif ( '' === $folder ) {
			$folder = wp_upload_dir( null, false )['basedir'];
		}
		return $folder;
	}

	/**
	 * Full path of the trash.
	 *
	 * @param bool $create Whether to make the folder if it is not there yet.
	 */
	public static function folder( bool $create = false ): string {
		$name = get_site_option( self::OPTION );
		if ( ! is_string( $name ) || ! preg_match( '/^wefik-storage-cleaner-[a-f0-9]{32}$/D', $name ) ) {
			$old  = (array) preg_grep( '/^wefik-storage-cleaner-[a-f0-9]{32}$/D', array_map( 'wp_basename', (array) glob( self::uploads() . '/wefik-storage-cleaner-*', GLOB_ONLYDIR ) ) );
			$name = $old ? reset( $old ) : 'wefik-storage-cleaner-' . bin2hex( random_bytes( 16 ) );
			update_site_option( self::OPTION, $name );
		}
		$folder = Scanner::real( self::uploads() ) . "/$name";
		if ( $create && ! is_dir( $folder ) && wp_mkdir_p( $folder ) ) {
			// Nobody can guess the name. These files also keep visitors out where the server reads them.
			self::disk()->put_contents( "$folder/index.php", "<?php\n// Silence is golden.\n", 0644 );
			self::disk()->put_contents( "$folder/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n", 0644 );
			self::disk()->put_contents( "$folder/web.config", "<?xml version=\"1.0\"?>\n<configuration><system.webServer><authorization><deny users=\"*\" /></authorization></system.webServer></configuration>\n", 0644 );
		}
		return $folder;
	}

	/**
	 * Everything in the trash, newest first.
	 *
	 * @return array<int, array<string, mixed>>
	 */
	public static function all(): array {
		$items = [];
		foreach ( self::files() as $id => $name ) {
			$items[] = self::item( (string) $id, $name );
		}
		usort(
			$items,
			static function ( array $a, array $b ): int {
				return $b['time'] <=> $a['time'];
			}
		);
		return $items;
	}

	/**
	 * Moves a leftover to the trash.
	 *
	 * @param string $path Path relative to wp-content.
	 * @return array<string, mixed>|\WP_Error
	 */
	public static function put( string $path ) {
		$file = Scanner::leftover( $path );
		if ( is_wp_error( $file ) ) {
			return $file;
		}
		$id   = bin2hex( random_bytes( 8 ) );
		$name = $id . '-' . substr( wp_basename( $path ), -200 );
		$goal = self::folder( true ) . "/$name";
		$note = [
			'path' => $path,
			'time' => time(),
			'user' => wp_get_current_user()->user_login,
		];
		// The note comes first. Should the server stop in between, there is no file without one.
		if ( ! add_site_option( self::NOTE . $id, $note ) || ! self::move( $file, $goal ) ) {
			delete_site_option( self::NOTE . $id );
			return new \WP_Error( 'wefik_storage_cleaner_failed', __( 'The server could not move this file, so nothing was changed. Check the permissions of the uploads folder and the free space.', 'wefik-storage-cleaner' ), [ 'status' => 500 ] );
		}
		return self::item( $id, $name );
	}

	/**
	 * Puts a file back. It gets another name if the old one is taken.
	 *
	 * @param string $id Number of the file.
	 * @return array{path: string}|\WP_Error
	 */
	public static function restore( string $id ) {
		$source = self::files()[ $id ] ?? '';
		if ( '' === $source ) {
			return self::gone();
		}
		$item = self::item( $id, $source );
		$file = Scanner::absolute( $item['path'] );
		// The same names as on the way in, so this can never create code.
		$allowed = '' !== $file && '' !== Scanner::type( $item['path'] );
		$parent  = dirname( $file );
		$there   = $parent;
		while ( $allowed && ! file_exists( $there ) ) {
			$there = dirname( $there );
		}
		if ( ! $allowed || Scanner::real( $there ) !== $there ) {
			return new \WP_Error( 'wefik_storage_cleaner_refused', __( 'This file cannot go back to its old place.', 'wefik-storage-cleaner' ), [ 'status' => 403 ] );
		}
		wp_mkdir_p( $parent );
		$name = wp_basename( $file );
		if ( file_exists( $file ) ) {
			$name = wp_unique_filename( $parent, $name );
		}
		if ( ! self::move( self::folder() . "/$source", "$parent/$name" ) ) {
			return new \WP_Error( 'wefik_storage_cleaner_failed', __( 'The server could not put this file back. It is still in the trash. Check the permissions of its old folder and the free space.', 'wefik-storage-cleaner' ), [ 'status' => 500 ] );
		}
		delete_site_option( self::NOTE . $id );
		$folder = dirname( $item['path'] );
		return [ 'path' => '.' === $folder ? $name : "$folder/$name" ];
	}

	/**
	 * Deletes a file for good.
	 *
	 * @param string $id Number of the file.
	 * @return array{deleted: bool}|\WP_Error
	 */
	public static function delete( string $id ) {
		$name = self::files()[ $id ] ?? '';
		if ( '' === $name ) {
			return self::gone();
		}
		if ( ! self::disk()->delete( self::folder() . "/$name" ) ) {
			return new \WP_Error( 'wefik_storage_cleaner_failed', __( 'The server could not delete this file. Check the permissions of the uploads folder.', 'wefik-storage-cleaner' ), [ 'status' => 500 ] );
		}
		delete_site_option( self::NOTE . $id );
		return [ 'deleted' => true ];
	}

	/**
	 * Deletes what has been in the trash for too long. Runs once a day.
	 */
	public static function expire(): void {
		foreach ( self::all() as $item ) {
			if ( $item['time'] < time() - self::days() * DAY_IN_SECONDS ) {
				self::delete( $item['id'] );
			}
		}
	}

	/**
	 * Removes all data of this plugin.
	 */
	public static function remove(): void {
		global $wpdb;
		wp_clear_scheduled_hook( CRON );
		if ( is_dir( self::folder() ) ) {
			self::disk()->delete( self::folder(), true );
		}
		delete_site_option( self::OPTION );
		// Also the notes of files that somebody has deleted by hand.
		$where = is_multisite() ? [ $wpdb->sitemeta, 'meta_key' ] : [ $wpdb->options, 'option_name' ];
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- Runs once, on uninstall. WordPress has no function to delete options by the start of their name.
		$wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE %i LIKE %s', $where[0], $where[1], $wpdb->esc_like( self::NOTE ) . '%' ) );
	}

	/**
	 * Names of all files in the trash, by their number.
	 *
	 * @return array<string, string>
	 */
	private static function files(): array {
		$names = is_dir( self::folder() ) ? scandir( self::folder() ) : false;
		$files = [];
		foreach ( false === $names ? [] : $names as $name ) {
			if ( preg_match( '/^([a-f0-9]{16})-./s', $name, $part ) ) {
				$files[ $part[1] ] = $name;
			}
		}
		return $files;
	}

	/**
	 * Describes a file in the trash.
	 *
	 * @param string $id   Number of the file.
	 * @param string $name Its name in the trash.
	 * @return array{id: string, path: string, size: int, time: int, user: string}
	 */
	private static function item( string $id, string $name ): array {
		$file = self::folder() . "/$name";
		$note = get_site_option( self::NOTE . $id );
		if ( ! is_array( $note ) || ! is_string( $note['path'] ?? null ) ) {
			$note = [
				'path' => Scanner::uploads() . '/' . substr( $name, 17 ),
				'time' => filectime( $file ),
			];
		}
		return [
			'id'   => $id,
			'path' => $note['path'],
			'size' => (int) filesize( $file ),
			'time' => (int) ( $note['time'] ?? 0 ),
			'user' => (string) ( $note['user'] ?? '' ),
		];
	}

	/**
	 * Moves a file, also to another disk. If that fails, the file is where it was.
	 *
	 * @param string $from Full path.
	 * @param string $to   Full path. Nothing may be there.
	 */
	private static function move( string $from, string $to ): bool {
		$time = is_file( $from ) ? (int) filemtime( $from ) : 0;
		// phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- Between disks, WordPress copies, and PHP warns when there is no space. The answer on the screen says so.
		$moved = @self::disk()->move( $from, $to );
		clearstatcache();
		if ( $moved && ! is_file( $from ) ) {
			// A copy gets the date of today, and then an old backup would look like the newest one.
			self::disk()->touch( $to, $time );
			return true;
		}
		// On another disk, WordPress copies and then deletes. Either of these may have failed.
		if ( is_file( $from ) && is_file( $to ) ) {
			self::disk()->delete( $to );
		}
		return false;
	}

	/**
	 * Direct access to files. The FTP methods would ask for a password with every request.
	 */
	private static function disk(): \WP_Filesystem_Direct {
		static $disk = null;
		if ( ! $disk ) {
			require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-base.php';
			require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-direct.php';
			$disk = new \WP_Filesystem_Direct( null );
		}
		return $disk;
	}

	/**
	 * The answer for a file that is no longer in the trash.
	 */
	private static function gone(): \WP_Error {
		return new \WP_Error( 'wefik_storage_cleaner_gone', __( 'This file is no longer in the trash.', 'wefik-storage-cleaner' ), [ 'status' => 404 ] );
	}
}
