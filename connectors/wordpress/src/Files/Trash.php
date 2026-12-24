<?php
/**
 * Trash.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Holds deleted items until they are restored or expire.
 */
final class Trash {

	/**
	 * Moves an item to the trash.
	 *
	 * @param string $path Absolute path.
	 * @return string Trash id.
	 */
	public static function put( string $path ): string {
		$folder = Storage::folder( 'trash' );
		$id     = bin2hex( random_bytes( 8 ) );
		Disk::write(
			"$folder/$id.json",
			(string) wp_json_encode(
				[
					'path' => Paths::relative( $path ),
					'time' => time(),
					'user' => wp_get_current_user()->user_login,
					'dir'  => is_dir( $path ) && ! is_link( $path ),
					'size' => is_file( $path ) ? (int) filesize( $path ) : 0,
				]
			)
		);
		try {
			Disk::move( $path, "$folder/$id" );
		} catch ( Problem $e ) {
			Disk::delete( "$folder/$id.json" );
			throw $e;
		}
		Backups::follow( $path, "$folder/$id" );
		return $id;
	}

	/**
	 * Takes back put(), while the old place is still free.
	 *
	 * @param string $id   Trash id.
	 * @param string $path Absolute path the item came from.
	 */
	public static function take_back( string $id, string $path ): void {
		$file = Storage::path() . '/trash/' . $id;
		Disk::move( $file, $path );
		Backups::follow( $file, $path );
		Disk::delete( "$file.json" );
	}

	/**
	 * Everything in the trash, newest first.
	 *
	 * @return array<int, array<string, mixed>>
	 */
	public static function all(): array {
		$items = [];
		foreach ( glob( Storage::path() . '/trash/*.json' ) ?: [] as $file ) {
			$data = json_decode( (string) Disk::read( $file ), true );
			$item = substr( $file, 0, -5 );
			// The note is written before the item is moved, so after an interrupted request it can be alone.
			if ( is_array( $data ) && ( file_exists( $item ) || is_link( $item ) ) ) {
				$items[] = [ 'id' => basename( $item ) ] + $data;
			}
		}
		usort( $items, static fn( array $a, array $b ): int => $b['time'] <=> $a['time'] );
		return $items;
	}

	/**
	 * Puts items back, all of them or none. An item gets a number when its old name is taken.
	 *
	 * @param string[] $ids Trash ids.
	 * @return array{paths: string[], guard: string} Relative paths they were restored to.
	 */
	public static function restore( array $ids ): array {
		$old     = [];
		$steps   = [];
		$targets = [];
		foreach ( array_map( [ self::class, 'find' ], array_unique( $ids ) ) as [ $file, $data ] ) {
			$old[]   = Paths::root() . '/' . $data['path'];
			$steps[] = [
				static function () use ( $file, $data, &$targets ): void {
					$folder           = self::parent_folder( $data['path'] );
					$targets[ $file ] = $folder . '/' . Paths::free_name( $folder, basename( $data['path'] ) );
					Disk::move( $file, $targets[ $file ] );
				},
				static function () use ( $file, &$targets ): void {
					Disk::move( $targets[ $file ], $file );
				},
			];
		}
		$guard = CrashGuard::run_all( $old, $steps );
		foreach ( $targets as $file => $target ) {
			Backups::follow( $file, $target );
			Disk::delete( "$file.json" );
		}
		return [
			'paths' => array_map( [ Paths::class, 'relative' ], array_values( $targets ) ),
			'guard' => $guard,
		];
	}

	/**
	 * Absolute folder that an item goes back to, created when it is gone.
	 *
	 * @param string $relative Old path of the item, relative to wp-content.
	 */
	private static function parent_folder( string $relative ): string {
		$folder = Paths::root();
		foreach ( array_slice( explode( '/', $relative ), 0, -1 ) as $part ) {
			$folder = Paths::resolve( ltrim( Paths::relative( $folder ) . '/' . $part, '/' ), false );
			if ( ! file_exists( $folder ) ) {
				Disk::mkdir( $folder );
			}
			$folder = (string) realpath( $folder );
		}
		return $folder;
	}

	/**
	 * Deletes one item for good, together with its backups.
	 *
	 * @param string $id Trash id.
	 * @return string The path it once had.
	 * @throws Problem When part of it could not be deleted.
	 */
	public static function delete( string $id ): string {
		[ $file, $data ] = self::find( $id );
		Backups::forget( $file );
		if ( ! Disk::delete( $file ) ) {
			throw new Problem( esc_html__( 'Some files could not be deleted. Check their permissions on the server.', 'mimic-manager' ), 500 );
		}
		Disk::delete( "$file.json" );
		return $data['path'];
	}

	/**
	 * Deletes items older than the configured number of days. 0 keeps them forever.
	 */
	public static function expire(): void {
		$days = (int) Settings::get( 'trash_days' );
		foreach ( $days > 0 ? self::all() : [] as $item ) {
			if ( $item['time'] < time() - $days * DAY_IN_SECONDS ) {
				try {
					self::delete( $item['id'] );
				} catch ( Problem $e ) {
					// Tried again tomorrow. Deleting it by hand in the Trash view says what is wrong.
					continue;
				}
			}
		}
	}

	/**
	 * Looks up an item.
	 *
	 * @param string $id Trash id.
	 * @return array{0: string, 1: array<string, mixed>}
	 * @throws Problem When it is gone.
	 */
	private static function find( string $id ): array {
		$file = Storage::path() . '/trash/' . $id;
		$data = preg_match( '/^[a-f0-9]{16}$/', $id ) ? json_decode( (string) Disk::read( "$file.json" ), true ) : null;
		if ( ! is_array( $data ) || ( ! file_exists( $file ) && ! is_link( $file ) ) ) {
			throw new Problem( esc_html__( 'That item is no longer in the trash.', 'mimic-manager' ), 404 );
		}
		return [ $file, $data ];
	}
}
