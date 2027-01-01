<?php
/**
 * Measures wp-content and finds leftovers.
 *
 * @package WefikStorageCleaner
 */

declare( strict_types=1 );

namespace Wefik\StorageCleaner;

defined( 'ABSPATH' ) || exit;

/**
 * Only reads. Paths are relative to wp-content wherever they leave this class.
 */
final class Scanner {

	/**
	 * Folders in which backup plugins keep their backups, as regular expressions.
	 */
	private const MAKERS = [
		'updraft'                                         => 'UpdraftPlus',
		'ai1wm-backups'                                   => 'All-in-One WP Migration',
		'duplicator-backups'                              => 'Duplicator',
		'uploads/backwpup(-[a-z0-9]+-backups|/[a-z0-9]+/backups)' => 'BackWPup',
		'wpvividbackups'                                  => 'WPvivid',
		'backup-migration'                                => 'Backup Migration',
		'uploads/wp-staging/backups'                      => 'WP STAGING',
		'ebwp-backups'                                    => 'Everest Backup',
		'boldgrid_backup[a-z0-9_]*'                       => 'Total Upkeep',
		'backuply'                                        => 'Backuply',
		'uploads/wp-migrate-db'                           => 'WP Migrate',
		'(uploads/)?backupwordpress-[a-f0-9]{10}-backups' => 'BackUpWordPress',
	];

	/**
	 * Folders in uploads with products for sale, files from visitors, or records of orders.
	 */
	private const NEEDED = 'woocommerce_uploads|wc-logs|edd|dlm_uploads|gravity_forms|wpforms';

	/**
	 * What kind of leftover a file can be, going by its name. Never code, so these are the only files that the trash takes and gives back.
	 *
	 * @param string $path Path or name.
	 * @return string "log", "database", "backup" or "".
	 */
	public static function type( string $path ): string {
		$name = strtolower( wp_basename( $path ) );
		if ( 'error_log' === $name || '.log' === substr( $name, -4 ) ) {
			return 'log';
		}
		if ( preg_match( '/\.(sql|dump)(\.(gz|zip|bz2|xz))?$/D', $name ) ) {
			return 'database';
		}
		// Large backups are often split, and the parts have a number at the end.
		return preg_match( '/\.(zip|tar|gz|tgz|bz2|xz|rar|7z|bak|wpress|daf|wpstg|ebwp)(\.\d{1,3})?$/D', $name ) ? 'backup' : '';
	}

	/**
	 * The same, going by name, place and size. Empty for everything that a site may still need, and such files cannot be moved.
	 *
	 * @param string $path Path relative to wp-content.
	 * @param int    $size Size in bytes.
	 */
	public static function kind( string $path, int $size ): string {
		$type = self::type( $path );
		if ( '' === $type || in_array( strtolower( wp_basename( $path ) ), [ 'debug.log', 'error_log' ], true ) ) {
			return $type;
		}
		$path = self::plain( $path );
		// Old networks keep the media files of their sites in blogs.dir.
		if ( ( 'database' !== $type && $size < MB_IN_BYTES ) || preg_match( '#^(code|blogs\.dir|uploads/(' . self::NEEDED . '))/#', $path ) ) {
			return '';
		}
		if ( 'backup' !== $type || 0 !== strpos( $path, 'uploads/' ) || '' !== self::maker( $path ) ) {
			return $type;
		}
		// In uploads, an archive can also be a product or something a visitor has sent. It counts only if it is called a backup,
		// and only in the folders for months or in a folder that is called a backup itself. All others belong to some plugin.
		$word = '[^/]*(?<![a-z])(backups?|bak|dump|old|snapshot|staging|migration)(?![a-z])[^/]*';
		return preg_match( "#^uploads/((\d{4}/(\d\d/)?)?$word$|$word/)#D", $path ) ? 'backup' : '';
	}

	/**
	 * Measures wp-content.
	 *
	 * @return array<string, mixed>
	 */
	public static function report(): array {
		$root    = self::root();
		$limit   = (int) ini_get( 'max_execution_time' );
		$stop    = microtime( true ) + ( $limit > 0 ? min( 15, $limit / 2 ) : 15 );
		$total   = 0;
		$count   = 0;
		$partial = false;
		$areas   = [];
		$folders = [];
		$found   = [];
		$large   = [];
		foreach ( self::walk( $root, wp_basename( Trash::folder() ) ) as $file => $size ) {
			if ( microtime( true ) > $stop ) {
				$partial = true;
				break;
			}
			$path   = substr( $file, strlen( $root ) + 1 );
			$parts  = explode( '/', $path );
			$area   = isset( $parts[1] ) ? $parts[0] : '';
			$total += $size;
			++$count;

			$areas[ $area ] = ( $areas[ $area ] ?? 0 ) + $size;
			$folder         = isset( $parts[2] ) ? "$parts[0]/$parts[1]" : $area;

			$folders[ $folder ] = ( $folders[ $folder ] ?? 0 ) + $size;

			$kind = self::kind( $path, $size );
			if ( '' !== $kind && ! self::is_in_the_making( $file, $kind ) ) {
				$found[ $path ] = $size;
			} elseif ( $size >= MB_IN_BYTES ) {
				$large[ $path ] = $size;
			}
			// Keeps the largest, so that a site with very many files does not fill the memory.
			if ( count( $large ) > 1000 ) {
				$large = self::largest( $large, 25 );
			}
			if ( count( $found ) > 1000 ) {
				$found = self::largest( $found, 500 );
			}
		}
		$large = self::largest( $large, 25 );
		$media = self::media( array_keys( $found + $large ) );
		$large = self::rows( self::largest( $large + array_intersect_key( $found, $media ), 25 ) );
		$found = self::rows( self::largest( array_diff_key( $found, $media ), 200 ) );
		foreach ( $large as $i => $row ) {
			$large[ $i ]['media'] = $media[ $row['path'] ] ?? '';
		}
		// The space is free only when the trash is empty.
		$trash = Trash::all();
		if ( $trash ) {
			$areas[':trash'] = (int) array_sum( array_column( $trash, 'size' ) );
			$total          += $areas[':trash'];
			$count          += count( $trash );
		}
		// These two would only count the files that lie directly in them, and the areas show them in full.
		unset( $folders[''], $folders[ self::uploads() ] );
		$folders = array_filter(
			$folders,
			static function ( int $size ): bool {
				return $size >= MB_IN_BYTES;
			}
		);

		$newest = [];
		foreach ( $found as $row ) {
			$newest[ $row['maker'] ] = max( $newest[ $row['maker'] ] ?? 0, $row['time'] );
		}
		foreach ( $found as $i => $row ) {
			// One backup can be several files, made one after the other.
			$found[ $i ]['newest'] = '' !== $row['maker'] && $row['time'] > $newest[ $row['maker'] ] - DAY_IN_SECONDS;
		}
		return [
			'total'     => $total,
			'files'     => $count,
			'partial'   => $partial,
			'areas'     => self::rows( self::largest( $areas, count( $areas ) ) ),
			'folders'   => self::rows( self::largest( $folders, 10 ) ),
			'leftovers' => $found,
			'largest'   => $large,
			'days'      => Trash::days(),
		];
	}

	/**
	 * The full path of a leftover. Whatever else is asked for is refused.
	 *
	 * @param string $path Path relative to wp-content, as in the report.
	 * @return string|\WP_Error
	 */
	public static function leftover( string $path ) {
		$file = self::absolute( $path );
		// Equal only if the path has no "..", no link and no second way to write it.
		if ( '' === $file || ! is_file( $file ) || self::real( $file ) !== $file ) {
			return new \WP_Error( 'wefik_storage_cleaner_gone', __( 'This file does not exist any more.', 'wefik-storage-cleaner' ), [ 'status' => 404 ] );
		}
		$kind = self::kind( $path, (int) filesize( $file ) );
		if ( '' === $kind ) {
			return new \WP_Error( 'wefik_storage_cleaner_refused', __( 'This is not a backup, a database copy or a log file, so it stays where it is.', 'wefik-storage-cleaner' ), [ 'status' => 403 ] );
		}
		if ( self::media( [ $path ] ) ) {
			return new \WP_Error( 'wefik_storage_cleaner_media', __( 'This file belongs to your Media Library. Remove it there if you do not need it.', 'wefik-storage-cleaner' ), [ 'status' => 403 ] );
		}
		if ( self::is_in_the_making( $file, $kind ) ) {
			return new \WP_Error( 'wefik_storage_cleaner_busy', __( 'This file was changed less than an hour ago, so the backup may still be running. Try again later.', 'wefik-storage-cleaner' ), [ 'status' => 409 ] );
		}
		return $file;
	}

	/**
	 * The full path for a relative one. The file may not exist. Empty when the path is not written the way we write it.
	 *
	 * @param string $path Path relative to wp-content.
	 */
	public static function absolute( string $path ): string {
		if ( preg_match( '#[\\\\\x00]#', $path ) || array_intersect( explode( '/', $path ), [ '', '.', '..' ] ) ) {
			return '';
		}
		$uploads = self::uploads();
		if ( 0 !== strpos( $path, "$uploads/" ) ) {
			return self::root() . "/$path";
		}
		// Some hosts keep the uploads folder elsewhere and put a link in its place.
		$folder = self::real( self::root() . "/$uploads" );
		return '' === $folder ? '' : $folder . substr( $path, strlen( $uploads ) );
	}

	/**
	 * Path without links, with slashes only. Empty when there is nothing.
	 *
	 * @param string $file Full path.
	 */
	public static function real( string $file ): string {
		return wp_normalize_path( (string) realpath( $file ) );
	}

	/**
	 * Full path of wp-content.
	 */
	private static function root(): string {
		return self::real( WP_CONTENT_DIR );
	}

	/**
	 * Uploads folder of the main site, relative to wp-content.
	 */
	public static function uploads(): string {
		static $uploads = '';
		$uploads        = '' === $uploads ? self::relative( Trash::uploads(), 'uploads' ) : $uploads;
		return $uploads;
	}

	/**
	 * A folder relative to wp-content.
	 *
	 * @param string $folder Full path.
	 * @param string $other  Answer for a folder outside of wp-content.
	 */
	private static function relative( string $folder, string $other ): string {
		$content = wp_normalize_path( WP_CONTENT_DIR ) . '/';
		$folder  = wp_normalize_path( $folder );
		return 0 === strpos( $folder, $content ) ? substr( $folder, strlen( $content ) ) : $other;
	}

	/**
	 * A path as the rules write it: lower case, "code" for all folders with code, "uploads" for the uploads folder of any site.
	 *
	 * @param string $path Path relative to wp-content.
	 */
	private static function plain( string $path ): string {
		static $rules = [];
		if ( ! $rules ) {
			foreach ( [ WP_PLUGIN_DIR, WPMU_PLUGIN_DIR, get_theme_root(), WP_LANG_DIR ] as $folder ) {
				$rules[ '#^' . preg_quote( self::relative( $folder, '//' ), '#' ) . '/#i' ] = 'code/';
			}
			$rules[ '#^' . preg_quote( self::uploads(), '#' ) . '/(sites/\d+/)?#i' ] = 'uploads/';
		}
		return strtolower( (string) preg_replace( array_keys( $rules ), $rules, $path, 1 ) );
	}

	/**
	 * Name of the plugin that keeps its backups in a folder, if we know it.
	 *
	 * @param string $path Path as plain() returns it.
	 */
	private static function maker( string $path ): string {
		foreach ( self::MAKERS as $folder => $name ) {
			if ( preg_match( "#^$folder/#", $path ) ) {
				return $name;
			}
		}
		return '';
	}

	/**
	 * Whether a backup may not be finished yet.
	 *
	 * @param string $file Full path.
	 * @param string $kind Kind of leftover. Logs grow all the time, so they do not count.
	 */
	private static function is_in_the_making( string $file, string $kind ): bool {
		return 'log' !== $kind && filemtime( $file ) > time() - HOUR_IN_SECONDS;
	}

	/**
	 * Every file below a folder. Links are left out, except for a linked uploads folder.
	 *
	 * @param string $folder Full path.
	 * @param string $skip   Name of our trash.
	 * @return \Generator<string, int> Full path => size.
	 */
	private static function walk( string $folder, string $skip ): \Generator {
		$names = is_readable( $folder ) ? scandir( $folder ) : false;
		foreach ( false === $names ? [] : $names as $name ) {
			$file = "$folder/$name";
			if ( in_array( $name, [ '.', '..', $skip ], true ) || ( is_link( $file ) && self::root() . '/' . self::uploads() !== $file ) ) {
				continue;
			}
			if ( is_dir( $file ) ) {
				yield from self::walk( $file, $skip );
			} elseif ( is_file( $file ) ) {
				yield $file => (int) filesize( $file );
			}
		}
	}

	/**
	 * The files that belong to a media library, with the address where they can be edited.
	 *
	 * @param string[] $paths Paths relative to wp-content.
	 * @return array<string, string>
	 */
	private static function media( array $paths ): array {
		$uploads = self::uploads() . '/';
		$sites   = [];
		foreach ( $paths as $path ) {
			$path = (string) $path; // PHP turns a name like "123" into a number when it is a key.
			if ( 0 !== strpos( $path, $uploads ) ) {
				continue;
			}
			$name = substr( $path, strlen( $uploads ) );
			$site = get_main_site_id();
			if ( is_multisite() && preg_match( '#^sites/(\d+)/(.+)$#', $name, $part ) ) {
				[ , $site, $name ] = $part;
			}
			$sites[ (int) $site ][ $path ] = $name;
		}
		$media = [];
		foreach ( $sites as $site => $names ) {
			if ( is_multisite() && ! get_site( $site ) ) {
				continue;
			}
			if ( is_multisite() ) {
				switch_to_blog( $site );
			}
			$ids = get_posts(
				[
					'post_type'      => 'attachment',
					'post_status'    => array_keys( get_post_stati() ),
					'posts_per_page' => -1,
					'fields'         => 'ids',
					'meta_query'     => [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- One query per scan. Without it, a file in use could be taken for a leftover.
						[
							'key'     => '_wp_attached_file',
							'value'   => array_values( $names ),
							'compare' => 'IN',
						],
					],
				]
			);
			foreach ( $ids as $id ) {
				$path = array_search( get_post_meta( $id, '_wp_attached_file', true ), $names, true );
				if ( false !== $path ) {
					$media[ $path ] = (string) get_edit_post_link( $id, 'raw' );
				}
			}
			if ( is_multisite() ) {
				restore_current_blog();
			}
		}
		return $media;
	}

	/**
	 * The largest entries, in order.
	 *
	 * @param array<string, int> $sizes Size by path.
	 * @param int                $count How many to keep.
	 * @return array<string, int>
	 */
	private static function largest( array $sizes, int $count ): array {
		arsort( $sizes );
		return array_slice( $sizes, 0, $count, true );
	}

	/**
	 * Describes files and folders for the screen.
	 *
	 * @param array<string, int> $sizes Size by path.
	 * @return array<int, array<string, mixed>>
	 */
	private static function rows( array $sizes ): array {
		$rows = [];
		foreach ( $sizes as $path => $size ) {
			$path   = (string) $path;
			$file   = self::absolute( $path );
			$rows[] = [
				'path'  => $path,
				'size'  => $size,
				'time'  => is_file( $file ) ? (int) filemtime( $file ) : 0,
				'kind'  => self::kind( $path, $size ),
				'maker' => self::maker( self::plain( "$path/" ) ),
			];
		}
		return $rows;
	}
}
