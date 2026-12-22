<?php
/**
 * What takes up space in wp-content.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

defined( 'ABSPATH' ) || exit;

/**
 * Measures folders and points out large and leftover files.
 */
final class Usage {

	private const SECONDS = 15;
	private const LARGEST = 25;

	/**
	 * Measures wp-content.
	 *
	 * @return array<string, mixed>
	 */
	public static function report(): array {
		$root    = Paths::root();
		$report  = [
			'total'   => 0,
			'files'   => 0,
			'partial' => false,
		];
		$areas   = [];
		$folders = [];
		$large   = [];
		$review  = [];
		$stop    = microtime( true ) + self::SECONDS;
		foreach ( Disk::walk( $root ) as $path => $left_out ) {
			if ( microtime( true ) > $stop ) {
				$report['partial'] = true;
				break;
			}
			if ( is_link( $path ) || ! is_file( $path ) ) {
				continue;
			}
			$size  = (int) filesize( $path );
			$parts = explode( '/', Paths::relative( $path ) );
			$area  = count( $parts ) > 1 ? $parts[0] : '';

			$report['total'] += $size;
			++$report['files'];
			$areas[ $area ] = ( $areas[ $area ] ?? 0 ) + $size;
			if ( count( $parts ) > 2 ) {
				$folder             = "$parts[0]/$parts[1]";
				$folders[ $folder ] = ( $folders[ $folder ] ?? 0 ) + $size;
			}
			$large[ $path ] = $size;
			if ( count( $large ) > 500 ) {
				$large = self::top( $large, self::LARGEST );
			}
			$reason = self::reason( basename( $path ), $size );
			if ( '' !== $reason && count( $review ) < 50 ) {
				$review[] = [ 'reason' => $reason ] + FileManager::describe( $path );
			}
		}
		$private = 0;
		foreach ( Disk::walk( Storage::path() ) as $path => $left_out ) {
			$private += is_file( $path ) && ! is_link( $path ) ? (int) filesize( $path ) : 0;
		}
		usort( $review, static fn( array $a, array $b ): int => $b['size'] <=> $a['size'] );
		return $report + [
			'private' => $private,
			'areas'   => self::rows( $areas, 12 ),
			'folders' => self::rows( $folders, 12 ),
			'largest' => array_map( [ FileManager::class, 'describe' ], array_keys( self::top( $large, self::LARGEST ) ) ),
			'review'  => $review,
		];
	}

	/**
	 * Why a file deserves a look. Empty when it does not.
	 *
	 * @param string $name File name.
	 * @param int    $size Size in bytes.
	 */
	private static function reason( string $name, int $size ): string {
		$name = strtolower( $name );
		if ( preg_match( '/\.(sql|dump)([^a-z0-9]|$)/', $name ) ) {
			return 'database';
		}
		if ( 'debug.log' === $name || 'error_log' === $name || ( str_ends_with( $name, '.log' ) && $size > MB_IN_BYTES ) ) {
			return 'log';
		}
		if ( $size > MB_IN_BYTES && preg_match( '/\.(zip|tar|gz|tgz|bz2|rar|7z|wpress|bak)$/', $name ) ) {
			return 'archive';
		}
		return '';
	}

	/**
	 * Largest entries of a size map.
	 *
	 * @param array<string, int> $sizes Sizes by path.
	 * @param int                $count How many to keep.
	 * @return array<string, int>
	 */
	private static function top( array $sizes, int $count ): array {
		arsort( $sizes );
		return array_slice( $sizes, 0, $count, true );
	}

	/**
	 * Turns a size map into rows, largest first.
	 *
	 * @param array<string, int> $sizes Sizes by relative folder.
	 * @param int                $count How many rows.
	 * @return array<int, array{path: string, size: int}>
	 */
	private static function rows( array $sizes, int $count ): array {
		$rows = [];
		foreach ( self::top( $sizes, $count ) as $path => $size ) {
			$rows[] = [
				'path' => (string) $path,
				'size' => $size,
			];
		}
		return $rows;
	}
}
