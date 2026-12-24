<?php
/**
 * Low-level file operations.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Thin layer over WP_Filesystem_Direct that reports failures and never follows links.
 * Callers must have checked their paths with Paths first.
 */
final class Disk {

	/**
	 * Direct filesystem access. The FTP methods would need credentials on every request.
	 */
	public static function fs(): \WP_Filesystem_Direct {
		static $fs = null;
		if ( null === $fs ) {
			require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-base.php';
			require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-direct.php';
			$fs = new \WP_Filesystem_Direct( null );
		}
		return $fs;
	}

	/**
	 * Writes a file, keeping its permissions.
	 *
	 * @param string $path    Absolute path.
	 * @param string $content New content.
	 * @throws Problem When writing fails.
	 */
	public static function write( string $path, string $content ): void {
		clearstatcache( true, $path );
		$mode = file_exists( $path ) ? fileperms( $path ) & 0777 : 0644;
		if ( ! self::fs()->put_contents( $path, $content, $mode ) && self::read( $path ) !== $content ) {
			throw new Problem( esc_html__( 'The server could not write this file. Check its permissions and the free disk space.', 'mimic-manager' ), 500 );
		}
		self::refresh( $path );
	}

	/**
	 * Makes PHP notice that a file changed.
	 *
	 * @param string $path Absolute path.
	 */
	public static function refresh( string $path ): void {
		clearstatcache();
		if ( function_exists( 'opcache_invalidate' ) ) {
			// phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- Warns where the host restricts it. wp_opcache_invalidate() skips .inc files.
			@opcache_invalidate( $path, true );
		}
	}

	/**
	 * Reads a file, or returns null when it cannot be read.
	 *
	 * @param string $path Absolute path.
	 */
	public static function read( string $path ): ?string {
		$content = is_readable( $path ) ? self::fs()->get_contents( $path ) : false;
		return false === $content ? null : $content;
	}

	/**
	 * Creates a folder.
	 *
	 * @param string $path Absolute path.
	 * @throws Problem When it cannot be created.
	 */
	public static function mkdir( string $path ): void {
		if ( ! self::fs()->mkdir( $path, 0755 ) && ! is_dir( $path ) ) {
			throw new Problem( esc_html__( 'The server could not create the folder. Check the permissions of the parent folder.', 'mimic-manager' ), 500 );
		}
	}

	/**
	 * Moves a file or folder, also between disks. Fails when the target exists.
	 *
	 * @param string $from Absolute source.
	 * @param string $to   Absolute target.
	 * @throws Problem When moving fails.
	 */
	public static function move( string $from, string $to ): void {
		if ( file_exists( $to ) || is_link( $to ) ) {
			throw new Problem( esc_html__( 'Something with that name already exists there.', 'mimic-manager' ), 409, 'mimic_manager_exists' );
		}
		// phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- WP_Filesystem cannot move folders between disks; the fallback below can.
		if ( ! @rename( $from, $to ) ) {
			try {
				self::copy( $from, $to, true );
			} catch ( Problem $e ) {
				self::delete( $to );
				throw $e;
			}
			self::delete( $from );
		}
		self::refresh( $from );
	}

	/**
	 * Copies a file or folder. Links inside folders are skipped unless they are asked for.
	 *
	 * @param string $from  Absolute source.
	 * @param string $to    Absolute target, which must not exist.
	 * @param bool   $links Whether to recreate links as links, for moves.
	 * @return int Number of links skipped.
	 * @throws Problem When copying fails.
	 */
	public static function copy( string $from, string $to, bool $links = false ): int {
		if ( $links && is_link( $from ) ) {
			// phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- The failure is reported below.
			if ( ! @symlink( (string) readlink( $from ), $to ) ) {
				throw new Problem( esc_html__( 'The server could not move a link, so nothing was moved.', 'mimic-manager' ), 500 );
			}
			return 0;
		}
		if ( ! is_dir( $from ) ) {
			if ( ! self::fs()->copy( $from, $to, true, fileperms( $from ) & 0777 ) && ( ! is_file( $to ) || md5_file( $to ) !== md5_file( $from ) ) ) {
				throw new Problem( esc_html__( 'The server could not copy everything. Check permissions and free disk space.', 'mimic-manager' ), 500 );
			}
			self::refresh( $to );
			return 0;
		}
		self::mkdir( $to );
		$skipped = 0;
		foreach ( self::children( $from ) as $child ) {
			if ( ! $links && is_link( "$from/$child" ) ) {
				++$skipped;
				continue;
			}
			$skipped += self::copy( "$from/$child", "$to/$child", $links );
		}
		return $skipped;
	}

	/**
	 * Deletes a file, link or folder for good. A link is removed, never its target.
	 *
	 * @param string $path Absolute path.
	 * @return bool Whether nothing is left.
	 */
	public static function delete( string $path ): bool {
		if ( is_link( $path ) || is_file( $path ) ) {
			return self::fs()->delete( $path, false, 'f' );
		}
		if ( ! is_dir( $path ) ) {
			return true;
		}
		foreach ( self::children( $path ) as $child ) {
			self::delete( "$path/$child" );
		}
		return self::fs()->rmdir( $path );
	}

	/**
	 * Names inside a folder.
	 *
	 * @param string $path Absolute folder.
	 * @return string[]
	 */
	public static function children( string $path ): array {
		$names = is_readable( $path ) ? scandir( $path ) : false;
		return false === $names ? [] : array_values( array_diff( $names, [ '.', '..' ] ) );
	}

	/**
	 * Every file at or below a path, one at a time because a folder can hold very many.
	 *
	 * @param string $path Absolute path.
	 * @return iterable<string>
	 */
	public static function files( string $path ): iterable {
		return is_dir( $path ) && is_readable( $path )
			? new \RecursiveIteratorIterator( new \RecursiveDirectoryIterator( $path, \FilesystemIterator::SKIP_DOTS | \FilesystemIterator::CURRENT_AS_PATHNAME ), \RecursiveIteratorIterator::LEAVES_ONLY, \RecursiveIteratorIterator::CATCH_GET_CHILD )
			: [ $path ];
	}

	/**
	 * Walks a folder depth-first without entering links, protected items or the storage folder.
	 *
	 * @param string $path Absolute folder.
	 * @return \Generator<string, bool> Absolute path => whether it was left out.
	 */
	public static function walk( string $path ): \Generator {
		foreach ( self::children( $path ) as $child ) {
			$full = "$path/$child";
			if ( Storage::path() === $full ) {
				continue;
			}
			if ( is_link( $full ) || Paths::is_protected( $child ) ) {
				yield $full => true;
				continue;
			}
			yield $full => false;
			if ( is_dir( $full ) ) {
				yield from self::walk( $full );
			}
		}
	}
}
