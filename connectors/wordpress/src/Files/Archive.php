<?php
/**
 * ZIP archives.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Log;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Creates and extracts ZIP files.
 */
final class Archive {

	private const MAX_ENTRIES = 50000;

	/**
	 * Zips items into a temporary file.
	 *
	 * @param string[] $items Paths relative to wp-content.
	 * @return array{file: string, skipped: int}
	 * @throws Problem When the archive cannot be written.
	 */
	public static function build( array $items ): array {
		self::require_zip();
		if ( ! $items ) {
			throw new Problem( esc_html__( 'Select at least one item.', 'mimic-manager' ) );
		}
		$paths   = array_map( [ Paths::class, 'resolve_open' ], $items );
		$file    = Storage::temp();
		$zip     = new \ZipArchive();
		$skipped = 0;
		$opened  = $zip->open( $file, \ZipArchive::CREATE | \ZipArchive::OVERWRITE );
		foreach ( true === $opened ? $paths : [] as $path ) {
			$base = basename( $path );
			if ( ! is_dir( $path ) ) {
				$zip->addFile( $path, $base );
				continue;
			}
			$zip->addEmptyDir( $base );
			$real = (string) realpath( $path );
			foreach ( Disk::walk( $real ) as $child => $left_out ) {
				$name = $base . substr( $child, strlen( $real ) );
				if ( $left_out || ! is_readable( $child ) ) {
					++$skipped;
				} elseif ( is_dir( $child ) ) {
					$zip->addEmptyDir( $name );
				} else {
					$zip->addFile( $child, $name );
				}
			}
		}
		if ( true !== $opened || ! $zip->close() ) {
			Disk::delete( $file );
			throw new Problem( esc_html__( 'The archive could not be created. Check the free disk space.', 'mimic-manager' ), 500 );
		}
		return [
			'file'    => $file,
			'skipped' => $skipped,
		];
	}

	/**
	 * Zips items into a folder.
	 *
	 * @param string[] $items  Paths relative to wp-content.
	 * @param string   $folder Target folder.
	 * @param string   $name   Archive name.
	 * @return array<string, mixed>
	 */
	public static function compress( array $items, string $folder, string $name ): array {
		$target = Paths::resolve_dir( $folder );
		FileManager::refuse_own_files( $target );
		$name  = Paths::check_name( preg_match( '/\.zip$/i', $name ) ? $name : "$name.zip" );
		$built = self::build( $items );
		$name  = Paths::free_name( $target, $name );
		Disk::move( $built['file'], "$target/$name" );
		Disk::fs()->chmod( "$target/$name", 0644 );
		Log::add( 'compressed', Paths::relative( "$target/$name" ) );
		return [ 'skipped' => $built['skipped'] ] + FileManager::describe( "$target/$name" );
	}

	/**
	 * Extracts an archive into a new folder next to it.
	 *
	 * @param string $relative Archive relative to wp-content.
	 * @return array<string, mixed>
	 * @throws Problem When the archive is unsafe or unreadable. Nothing is left behind.
	 */
	public static function extract( string $relative ): array {
		self::require_zip();
		$path   = Paths::resolve_open( $relative );
		$parent = dirname( $path );
		FileManager::refuse_own_files( $parent );
		$zip = new \ZipArchive();
		if ( ! is_file( $path ) || true !== $zip->open( $path, \ZipArchive::RDONLY ) ) {
			throw new Problem( esc_html__( 'This is not a ZIP file the server can open.', 'mimic-manager' ) );
		}
		$entries = $zip->count();
		if ( $entries > self::MAX_ENTRIES ) {
			throw new Problem( esc_html__( 'This archive holds too many files to extract here.', 'mimic-manager' ) );
		}
		$free = function_exists( 'disk_free_space' ) ? disk_free_space( $parent ) : false;
		$left = min( 2 * GB_IN_BYTES, false === $free ? PHP_INT_MAX : (int) ( $free * 0.9 ) );
		$temp = Storage::temp();
		Disk::mkdir( $temp );
		$skipped = 0;
		$count   = 0;
		try {
			for ( $i = 0; $i < $entries; $i++ ) {
				$entry = (string) $zip->getNameIndex( $i );
				$name  = rtrim( $entry, '/' );
				if ( str_contains( $name, '\\' ) || str_contains( $name, "\0" ) || array_intersect( explode( '/', $name ), [ '', '.', '..' ] ) ) {
					throw new Problem( esc_html__( 'This archive contains unsafe paths, so it was not extracted.', 'mimic-manager' ), 422, 'mimic_manager_unsafe_archive' );
				}
				if ( Paths::is_protected( $name ) ) {
					++$skipped;
					continue;
				}
				if ( str_ends_with( $entry, '/' ) ) {
					wp_mkdir_p( "$temp/$name" );
					continue;
				}
				wp_mkdir_p( dirname( "$temp/$name" ) );
				$left -= self::extract_entry( $zip, $i, "$temp/$name", $left );
				++$count;
			}
			$target = $parent . '/' . Paths::free_name( $parent, pathinfo( $path, PATHINFO_FILENAME ) );
			$guard  = CrashGuard::run( [ $target ], static fn() => Disk::move( $temp, $target ), static fn() => Disk::move( $target, $temp ) );
		} catch ( \Throwable $e ) {
			Disk::delete( $temp );
			throw $e;
		} finally {
			$zip->close();
		}
		Log::add( 'extracted', Paths::relative( $path ) );
		return [
			'count'   => $count,
			'skipped' => $skipped,
			'guard'   => $guard,
		] + FileManager::describe( $target );
	}

	/**
	 * Writes one entry, counting the bytes that really come out instead of trusting the archive header.
	 *
	 * @param \ZipArchive $zip   Open archive.
	 * @param int         $index Entry index.
	 * @param string      $file  Absolute target.
	 * @param int         $limit Bytes allowed.
	 * @return int Bytes written.
	 * @throws Problem When the limit is reached or writing fails.
	 */
	private static function extract_entry( \ZipArchive $zip, int $index, string $file, int $limit ): int {
		$in = $zip->getStream( (string) $zip->getNameIndex( $index ) );
		// phpcs:disable WordPress.WP.AlternativeFunctions -- WP_Filesystem has no streams; loading whole entries would exhaust memory.
		$out = $in ? fopen( $file, 'xb' ) : false;
		if ( ! $in || ! $out ) {
			throw new Problem( esc_html__( 'Part of this archive is damaged or encrypted, so it was not extracted.', 'mimic-manager' ), 422 );
		}
		$written = stream_copy_to_stream( $in, $out, max( 0, $limit ) + 1 );
		fclose( $in );
		fclose( $out );
		// phpcs:enable
		$stat = $zip->statIndex( $index );
		if ( false === $written || $written > $limit ) {
			throw new Problem( esc_html__( 'There is not enough free space to extract this archive.', 'mimic-manager' ), 507 );
		}
		if ( $written !== $stat['size'] ) {
			throw new Problem( esc_html__( 'Part of this archive is damaged or encrypted, so it was not extracted.', 'mimic-manager' ), 422 );
		}
		return $written;
	}

	/**
	 * Checks for the PHP zip extension.
	 *
	 * @throws Problem When it is missing.
	 */
	private static function require_zip(): void {
		if ( ! class_exists( \ZipArchive::class ) ) {
			throw new Problem( esc_html__( 'This server has no PHP zip extension. Ask your host to turn it on.', 'mimic-manager' ), 501 );
		}
	}
}
