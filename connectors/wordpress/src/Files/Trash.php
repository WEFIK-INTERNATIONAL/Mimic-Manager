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
		return $id;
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
			if ( is_array( $data ) ) {
				$items[] = [ 'id' => basename( $file, '.json' ) ] + $data;
			}
		}
		usort( $items, static fn( array $a, array $b ): int => $b['time'] <=> $a['time'] );
		return $items;
	}

	/**
	 * Puts an item back, under a new name when its old one is taken.
	 *
	 * @param string $id Trash id.
	 * @return string Relative path it was restored to.
	 */
	public static function restore( string $id ): string {
		[ $file, $data ] = self::find( $id );
		$folder          = dirname( $data['path'] );
		$folder          = '.' === $folder ? '' : $folder;
		$made            = Paths::root();
		foreach ( '' === $folder ? [] : explode( '/', $folder ) as $part ) {
			$made = Paths::resolve( ltrim( Paths::relative( $made ) . '/' . $part, '/' ), false );
			if ( ! file_exists( $made ) ) {
				Disk::mkdir( $made );
			}
			$made = (string) realpath( $made );
		}
		$target = $made . '/' . Paths::free_name( $made, basename( $data['path'] ) );
		CrashGuard::run( [ $target ], static fn() => Disk::move( $file, $target ), static fn() => Disk::move( $target, $file ) );
		Disk::delete( "$file.json" );
		return Paths::relative( $target );
	}

	/**
	 * Deletes one item for good.
	 *
	 * @param string $id Trash id.
	 * @return string The path it once had.
	 * @throws Problem When part of it could not be deleted.
	 */
	public static function delete( string $id ): string {
		[ $file, $data ] = self::find( $id );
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
				self::delete( $item['id'] );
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
