<?php
/**
 * File manager operations.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Log;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Everything the file manager can do to files. Callers check permissions; this class checks paths.
 */
final class FileManager {

	private const MAX_EDIT_BYTES = 2 * MB_IN_BYTES;

	/**
	 * Lists a folder.
	 *
	 * @param string $relative Folder relative to wp-content.
	 * @return array<string, mixed>
	 */
	public static function list( string $relative ): array {
		$folder = Paths::resolve_dir( $relative );
		if ( ! is_readable( $folder ) ) {
			throw new Problem( esc_html__( 'The server does not have permission to read this folder.', 'mimic-manager' ), 403 );
		}
		$items = [];
		foreach ( Disk::children( $folder ) as $name ) {
			if ( Storage::path() !== "$folder/$name" ) {
				$items[] = self::describe( "$folder/$name" );
			}
		}
		return [
			'path'     => Paths::relative( $folder ),
			'items'    => $items,
			'writable' => wp_is_writable( $folder ),
		];
	}

	/**
	 * Describes one item.
	 *
	 * @param string $path Absolute path.
	 * @return array<string, mixed>
	 */
	public static function describe( string $path ): array {
		$link     = is_link( $path );
		$real     = $link ? realpath( $path ) : $path;
		$outside  = false === $real || ! Paths::is_within( $real, Paths::root() );
		$relative = Paths::relative( $path );
		$dir      = ! $outside && is_dir( $path );
		return [
			'name'      => basename( $path ),
			'path'      => $relative,
			'dir'       => $dir,
			'link'      => $link,
			'outside'   => $outside,
			'size'      => $dir || $outside ? 0 : (int) filesize( $path ),
			'modified'  => $outside ? 0 : (int) filemtime( $path ),
			'mode'      => $outside ? '' : sprintf( '%03o', fileperms( $path ) & 0777 ),
			'protected' => Paths::is_protected( $relative ),
			'locked'    => Paths::lock_reason( $path ),
			'url'       => $outside ? '' : content_url( implode( '/', array_map( 'rawurlencode', explode( '/', $relative ) ) ) ),
		];
	}

	/**
	 * Reads a text file for the editor.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @return array<string, mixed>
	 * @throws Problem When it cannot be edited.
	 */
	public static function read( string $relative ): array {
		$path = self::text_file( $relative );
		return [
			'path'    => Paths::relative( $path ),
			'content' => (string) Disk::read( $path ),
			'hash'    => (string) md5_file( $path ),
			'backups' => Backups::all( $path ),
		];
	}

	/**
	 * Saves a text file: conflict check, syntax check, backup, write, crash check.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @param string $content  New content.
	 * @param string $hash     Hash of the version the editor started from.
	 * @return array<string, mixed>
	 * @throws Problem When nothing was saved.
	 */
	public static function save( string $relative, string $content, string $hash ): array {
		$path = self::text_file( $relative );
		self::refuse_own_files( $path );
		if ( md5_file( $path ) !== $hash ) {
			throw new Problem( esc_html__( 'This file changed on the server after you opened it. Nothing was saved.', 'mimic-manager' ), 409, 'mimic_manager_conflict' );
		}
		self::check_syntax( $path, $content );
		$guard = 'not_needed';
		if ( md5( $content ) !== $hash ) {
			$guard = self::overwrite( $path, static fn() => Disk::write( $path, $content ) );
			Log::add( 'saved', Paths::relative( $path ) );
		}
		return [
			'hash'    => (string) md5_file( $path ),
			'guard'   => $guard,
			'backups' => Backups::all( $path ),
		];
	}

	/**
	 * Shows what restoring a backup would change.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @param string $id       Backup id.
	 * @return array{html: string}
	 */
	public static function diff( string $relative, string $id ): array {
		$path   = self::text_file( $relative );
		$backup = (string) Disk::read( Backups::locate( $path, $id ) );
		$html   = wp_text_diff(
			(string) Disk::read( $path ),
			$backup,
			[
				'title_left'  => __( 'Current file', 'mimic-manager' ),
				'title_right' => __( 'After restoring', 'mimic-manager' ),
			]
		);
		return [ 'html' => $html ];
	}

	/**
	 * Restores a backup. The current version is backed up first.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @param string $id       Backup id.
	 * @return array<string, mixed>
	 */
	public static function restore_backup( string $relative, string $id ): array {
		$path = Paths::resolve_open( $relative );
		self::refuse_own_files( $path );
		$content = (string) Disk::read( Backups::locate( $path, $id ) );
		$guard   = self::overwrite( $path, static fn() => Disk::write( $path, $content ) );
		Log::add( 'backup_restored', Paths::relative( $path ) );
		return [ 'guard' => $guard ] + self::read( $relative );
	}

	/**
	 * Creates an empty file or a folder.
	 *
	 * @param string $folder Folder relative to wp-content.
	 * @param string $name   New name.
	 * @param bool   $dir    Whether to create a folder.
	 * @return array<string, mixed>
	 * @throws Problem When the name is taken.
	 */
	public static function create( string $folder, string $name, bool $dir ): array {
		$target = Paths::resolve_dir( $folder ) . '/' . Paths::check_name( $name );
		self::refuse_own_files( $target );
		if ( file_exists( $target ) || is_link( $target ) ) {
			throw new Problem( esc_html__( 'Something with that name already exists there.', 'mimic-manager' ), 409, 'mimic_manager_exists' );
		}
		if ( $dir ) {
			Disk::mkdir( $target );
		} else {
			Disk::write( $target, '' );
		}
		Log::add( 'created', Paths::relative( $target ) );
		return self::describe( $target );
	}

	/**
	 * Renames an item.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @param string $name     New name.
	 * @return array<string, mixed>
	 */
	public static function rename( string $relative, string $name ): array {
		$path   = self::movable( $relative );
		$target = dirname( $path ) . '/' . Paths::check_name( $name );
		self::relocate( $path, $target );
		Log::add( 'renamed', Paths::relative( $path ) . ' → ' . basename( $target ) );
		return self::describe( $target );
	}

	/**
	 * Moves items into a folder.
	 *
	 * @param string[] $items  Paths relative to wp-content.
	 * @param string   $folder Target folder.
	 * @return array{done: int}
	 * @throws Problem When a folder would move into itself.
	 */
	public static function move( array $items, string $folder ): array {
		$target = Paths::resolve_dir( $folder );
		self::refuse_own_files( $target );
		$paths = array_map( [ self::class, 'movable' ], $items );
		foreach ( $paths as $path ) {
			self::refuse_nesting( $path, $target );
			$new = $target . '/' . basename( $path );
			if ( file_exists( $new ) || is_link( $new ) ) {
				/* translators: %s: file name. */
				throw new Problem( sprintf( esc_html__( '"%s" already exists in that folder. Nothing was moved.', 'mimic-manager' ), esc_html( basename( $path ) ) ), 409, 'mimic_manager_exists' );
			}
		}
		foreach ( $paths as $path ) {
			self::relocate( $path, $target . '/' . basename( $path ) );
			Log::add( 'moved', Paths::relative( $path ) . ' → ' . Paths::relative( $target ) . '/' );
		}
		return [ 'done' => count( $paths ) ];
	}

	/**
	 * Copies items into a folder, numbering the copy when the name is taken.
	 *
	 * @param string[] $items  Paths relative to wp-content.
	 * @param string   $folder Target folder.
	 * @return array{done: int, skipped: int}
	 */
	public static function copy( array $items, string $folder ): array {
		$target = Paths::resolve_dir( $folder );
		self::refuse_own_files( $target );
		$skipped = 0;
		$paths   = array_map( [ Paths::class, 'resolve_open' ], $items );
		foreach ( $paths as $path ) {
			self::refuse_nesting( $path, $target );
			if ( Paths::is_within( Storage::path(), $path ) ) {
				throw new Problem( esc_html__( 'This folder holds the trash and backups, so it cannot be copied whole.', 'mimic-manager' ) );
			}
		}
		foreach ( $paths as $path ) {
			$new = $target . '/' . Paths::free_name( $target, basename( $path ) );
			try {
				CrashGuard::run(
					[ $new ],
					static function () use ( $path, $new, &$skipped ): void {
						$skipped += Disk::copy( $path, $new );
					},
					static fn() => Disk::delete( $new )
				);
			} catch ( Problem $e ) {
				Disk::delete( $new );
				throw $e;
			}
			Log::add( 'copied', Paths::relative( $path ) . ' → ' . Paths::relative( $new ) );
		}
		return [
			'done'    => count( $paths ),
			'skipped' => $skipped,
		];
	}

	/**
	 * Moves items to the trash.
	 *
	 * @param string[] $items Paths relative to wp-content.
	 * @return array{ids: string[]}
	 */
	public static function trash( array $items ): array {
		$paths = [];
		foreach ( $items as $item ) {
			$path = Paths::resolve( $item );
			self::refuse_locked( $path );
			$paths[] = $path;
		}
		$ids = [];
		foreach ( $paths as $path ) {
			$relative = Paths::relative( $path );
			$id       = '';
			CrashGuard::run(
				[ $path ],
				static function () use ( $path, &$id ): void {
					$id = Trash::put( $path );
				},
				static function () use ( &$id ): void {
					Trash::restore( $id );
				}
			);
			$ids[] = $id;
			Log::add( 'trashed', $relative );
		}
		return [ 'ids' => $ids ];
	}

	/**
	 * Changes permissions.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @param string $mode     Three octal digits.
	 * @return array<string, mixed>
	 * @throws Problem When the mode is unsafe.
	 */
	public static function chmod( string $relative, string $mode ): array {
		$path = Paths::resolve_open( $relative );
		self::refuse_own_files( $path );
		$bits = preg_match( '/^0?[0-7]{3}$/', $mode ) ? (int) octdec( $mode ) : 0;
		if ( $bits & 0002 ) {
			throw new Problem( esc_html__( 'Permissions that let everyone on the server write to a file are not allowed.', 'mimic-manager' ) );
		}
		$needed = is_dir( $path ) ? 0700 : 0600;
		if ( ( $bits & $needed ) !== $needed ) {
			throw new Problem( esc_html__( 'The owner must keep read and write access, or WordPress would lose the file.', 'mimic-manager' ) );
		}
		if ( is_link( $path ) || ! Disk::fs()->chmod( $path, $bits ) ) {
			throw new Problem( esc_html__( 'The server refused to change these permissions. The file probably belongs to another user.', 'mimic-manager' ), 500 );
		}
		clearstatcache();
		Log::add( 'chmod', Paths::relative( $path ) . ' ' . sprintf( '%03o', $bits ) );
		return self::describe( $path );
	}

	/**
	 * Size and checksum of an item.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @return array<string, mixed>
	 */
	public static function details( string $relative ): array {
		$path = Paths::resolve_open( $relative );
		if ( ! is_dir( $path ) ) {
			return [
				'size'   => (int) filesize( $path ),
				'sha256' => (string) hash_file( 'sha256', $path ),
			];
		}
		$details = [
			'size'    => 0,
			'files'   => 0,
			'folders' => 0,
			'partial' => false,
		];
		$stop    = microtime( true ) + 10;
		foreach ( Disk::walk( (string) realpath( $path ) ) as $child => $left_out ) {
			if ( microtime( true ) > $stop ) {
				$details['partial'] = true;
				break;
			}
			if ( is_link( $child ) ) {
				continue;
			}
			if ( is_dir( $child ) ) {
				++$details['folders'];
			} else {
				++$details['files'];
				$details['size'] += (int) filesize( $child );
			}
		}
		return $details;
	}

	/**
	 * Searches names, or the contents of text files.
	 *
	 * @param string $relative Folder to search.
	 * @param string $query    Text to find, ignoring case.
	 * @param bool   $contents Whether to look inside files.
	 * @return array{results: array<int, array<string, mixed>>, partial: bool}
	 * @throws Problem When the query is too short.
	 */
	public static function search( string $relative, string $query, bool $contents ): array {
		if ( strlen( $query ) < 2 ) {
			throw new Problem( esc_html__( 'Type at least 2 characters to search.', 'mimic-manager' ) );
		}
		$results = [];
		$stop    = microtime( true ) + 10;
		foreach ( Disk::walk( Paths::resolve_dir( $relative ) ) as $path => $left_out ) {
			if ( count( $results ) >= 200 || microtime( true ) > $stop ) {
				return [
					'results' => $results,
					'partial' => true,
				];
			}
			if ( $left_out ) {
				continue;
			}
			if ( ! $contents ) {
				if ( false !== stripos( basename( $path ), $query ) ) {
					$results[] = self::describe( $path );
				}
				continue;
			}
			if ( ! is_file( $path ) || filesize( $path ) > MB_IN_BYTES ) {
				continue;
			}
			$text = (string) Disk::read( $path );
			$at   = str_contains( substr( $text, 0, 1024 ), "\0" ) ? false : stripos( $text, $query );
			if ( false !== $at ) {
				$start     = (int) strrpos( substr( $text, 0, $at ), "\n" );
				$results[] = self::describe( $path ) + [
					'line'    => substr_count( $text, "\n", 0, $at ) + 1,
					'excerpt' => wp_check_invalid_utf8( trim( substr( $text, max( $start, $at - 60 ), 160 ) ), true ),
				];
			}
		}
		return [
			'results' => $results,
			'partial' => false,
		];
	}

	/**
	 * Puts a finished temporary file in place, for uploads and imports.
	 *
	 * @param string $temp    Absolute temporary file.
	 * @param string $folder  Absolute target folder.
	 * @param string $name    Checked file name.
	 * @param bool   $replace Whether to replace a file with the same name; otherwise the new one gets a number.
	 * @return array<string, mixed>
	 */
	public static function place( string $temp, string $folder, string $name, bool $replace ): array {
		self::refuse_own_files( $folder );
		Disk::fs()->chmod( $temp, 0644 );
		$target = "$folder/$name";
		if ( $replace && is_file( $target ) && ! is_link( $target ) ) {
			self::refuse_locked( $target );
			self::overwrite( $target, static fn() => Disk::copy( $temp, $target ) );
			Disk::delete( $temp );
		} else {
			$target = $folder . '/' . Paths::free_name( $folder, $name );
			CrashGuard::run( [ $target ], static fn() => Disk::move( $temp, $target ), static fn() => Disk::move( $target, $temp ) );
		}
		Disk::refresh( $target );
		Log::add( 'uploaded', Paths::relative( $target ) );
		return self::describe( $target );
	}

	/**
	 * Refuses changes to this plugin's own files, which would switch the safety checks off.
	 *
	 * @param string $path Absolute path.
	 * @throws Problem When the path belongs to this plugin.
	 */
	public static function refuse_own_files( string $path ): void {
		$real = realpath( $path );
		if ( Paths::is_within( false === $real ? $path : $real, (string) realpath( MIMIC_MANAGER_DIR ) ) ) {
			throw new Problem( esc_html__( 'Mimic Manager cannot change its own files.', 'mimic-manager' ), 403 );
		}
	}

	/**
	 * Replaces a file's content with a backup and the crash guard around it.
	 *
	 * @param string   $path  Absolute path.
	 * @param callable $write Writes the new content.
	 * @return string Crash guard result.
	 */
	private static function overwrite( string $path, callable $write ): string {
		$backup = Backups::locate( $path, Backups::create( $path ) );
		$undo   = static fn() => Disk::write( $path, (string) Disk::read( $backup ) );
		return CrashGuard::run(
			[ $path ],
			static function () use ( $write, $undo ): void {
				try {
					$write();
				} catch ( Problem $e ) {
					$undo();
					throw $e;
				}
			},
			$undo
		);
	}

	/**
	 * Moves an item under the crash guard and keeps its backups attached.
	 *
	 * @param string $from Absolute source.
	 * @param string $to   Absolute target.
	 */
	private static function relocate( string $from, string $to ): void {
		CrashGuard::run( [ $from, $to ], static fn() => Disk::move( $from, $to ), static fn() => Disk::move( $to, $from ) );
		Backups::follow( $from, $to );
	}

	/**
	 * Resolves an item that is about to be moved or renamed.
	 *
	 * @param string $relative Path relative to wp-content.
	 */
	private static function movable( string $relative ): string {
		$path = Paths::resolve_open( $relative );
		self::refuse_locked( $path );
		return $path;
	}

	/**
	 * Refuses locked items.
	 *
	 * @param string $path Absolute path.
	 * @throws Problem When the item is locked.
	 */
	private static function refuse_locked( string $path ): void {
		$reason = Paths::lock_reason( $path );
		if ( '' !== $reason ) {
			throw new Problem( esc_html( basename( $path ) . ': ' . $reason ), 403, 'mimic_manager_in_use' );
		}
	}

	/**
	 * Refuses to put a folder inside itself.
	 *
	 * @param string $path   Absolute item.
	 * @param string $target Absolute target folder.
	 * @throws Problem When the target is inside the item.
	 */
	private static function refuse_nesting( string $path, string $target ): void {
		if ( is_dir( $path ) && Paths::is_within( $target, $path ) ) {
			throw new Problem( esc_html__( 'A folder cannot be placed inside itself.', 'mimic-manager' ) );
		}
	}

	/**
	 * Resolves a file that can be shown in the editor.
	 *
	 * @param string $relative Path relative to wp-content.
	 * @throws Problem When it is not an editable text file.
	 */
	private static function text_file( string $relative ): string {
		$path = Paths::resolve_open( $relative );
		if ( ! is_file( $path ) || ! is_readable( $path ) ) {
			throw new Problem( esc_html__( 'The server cannot read this file.', 'mimic-manager' ), 404 );
		}
		if ( filesize( $path ) > self::MAX_EDIT_BYTES ) {
			throw new Problem( esc_html__( 'This file is larger than 2 MB. Download it to edit it.', 'mimic-manager' ), 413, 'mimic_manager_too_large' );
		}
		$text = (string) Disk::read( $path );
		if ( str_contains( $text, "\0" ) || 1 !== preg_match( '//u', $text ) ) {
			throw new Problem( esc_html__( 'This is not a UTF-8 text file. Editing it here would damage it.', 'mimic-manager' ), 415, 'mimic_manager_binary' );
		}
		return (string) realpath( $path );
	}

	/**
	 * Parses PHP before it is saved.
	 *
	 * @param string $path    Absolute path.
	 * @param string $content New content.
	 * @throws Problem When PHP cannot parse it.
	 */
	private static function check_syntax( string $path, string $content ): void {
		if ( ! preg_match( '/\.(php|inc|phtml)$/i', $path ) ) {
			return;
		}
		try {
			token_get_all( $content, TOKEN_PARSE );
		} catch ( \ParseError $e ) {
			throw new Problem(
				sprintf(
					/* translators: 1: line number, 2: PHP error message. */
					esc_html__( 'PHP syntax error on line %1$d: %2$s. Nothing was saved.', 'mimic-manager' ),
					(int) $e->getLine(),
					esc_html( $e->getMessage() )
				),
				422,
				'mimic_manager_syntax'
			);
		}
	}
}
