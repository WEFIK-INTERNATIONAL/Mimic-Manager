<?php
/**
 * Automatic backups of overwritten files.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Keeps the last versions of each file, one folder per path.
 */
final class Backups {

	/**
	 * Saves a copy of a file before it changes.
	 *
	 * @param string $path Absolute path.
	 * @return string Backup id.
	 * @throws Problem When the copy fails, so the caller stops before changing anything.
	 */
	public static function create( string $path ): string {
		$folder = self::folder( $path, true );
		$last   = (int) ( self::ids( $folder )[0] ?? 0 );
		$id     = (string) max( (int) ( microtime( true ) * 1000 ), $last + 1 );
		Disk::copy( $path, "$folder/$id" );
		foreach ( array_slice( self::ids( $folder ), (int) Settings::get( 'backups_per_file' ) ) as $old ) {
			Disk::delete( "$folder/$old" );
		}
		return $id;
	}

	/**
	 * Versions of a file, newest first.
	 *
	 * @param string $path Absolute path.
	 * @return array<int, array{id: string, time: int, size: int}>
	 */
	public static function all( string $path ): array {
		$folder = self::folder( $path );
		return array_map(
			static fn( string $id ): array => [
				'id'   => $id,
				'time' => intdiv( (int) $id, 1000 ),
				'size' => (int) filesize( "$folder/$id" ),
			],
			self::ids( $folder )
		);
	}

	/**
	 * Absolute path of one version.
	 *
	 * @param string $path Absolute path of the original.
	 * @param string $id   Backup id.
	 * @throws Problem When there is no such version.
	 */
	public static function locate( string $path, string $id ): string {
		$file = self::folder( $path ) . '/' . $id;
		if ( ! ctype_digit( $id ) || ! is_file( $file ) ) {
			throw new Problem( esc_html__( 'That backup no longer exists.', 'mimic-manager' ), 404 );
		}
		return $file;
	}

	/**
	 * Keeps the history attached to a file, or to every file in a folder, that has moved.
	 *
	 * @param string $from Old absolute path.
	 * @param string $to   New absolute path, where it is now.
	 */
	public static function follow( string $from, string $to ): void {
		foreach ( self::below( $to, $from ) as $file => $history ) {
			$new = self::folder( $file );
			if ( ! file_exists( $new ) ) {
				Disk::move( $history, $new );
			}
		}
	}

	/**
	 * Deletes the history of a file, or of every file in a folder, that is about to be deleted for good.
	 *
	 * @param string $path Absolute path.
	 */
	public static function forget( string $path ): void {
		foreach ( self::below( $path, $path ) as $history ) {
			Disk::delete( $history );
		}
	}

	/**
	 * Histories of the files at or below a path.
	 *
	 * @param string $path Absolute path where the files are now.
	 * @param string $old  Absolute path that their histories were kept under.
	 * @return iterable<string, string> Absolute folder of the history by absolute path of the file.
	 */
	private static function below( string $path, string $old ): iterable {
		$known = array_flip( Disk::children( Storage::path() . '/backups' ) );
		foreach ( $known ? Disk::files( $path ) : [] as $file ) {
			$history = self::folder( $old . substr( $file, strlen( $path ) ) );
			if ( isset( $known[ basename( $history ) ] ) ) {
				yield $file => $history;
			}
		}
	}

	/**
	 * Folder that holds the versions of a file.
	 *
	 * @param string $path   Absolute path.
	 * @param bool   $create Whether to create it.
	 */
	private static function folder( string $path, bool $create = false ): string {
		$name = 'backups/' . sha1( Paths::relative( $path ) );
		return $create ? Storage::folder( $name ) : Storage::path() . '/' . $name;
	}

	/**
	 * Backup ids in a folder, newest first.
	 *
	 * @param string $folder Absolute folder.
	 * @return string[]
	 */
	private static function ids( string $folder ): array {
		$ids = is_dir( $folder ) ? array_filter( Disk::children( $folder ), 'ctype_digit' ) : [];
		rsort( $ids, SORT_NUMERIC );
		return $ids;
	}
}
