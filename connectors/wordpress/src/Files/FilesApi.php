<?php
/**
 * REST routes of the file manager.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Log;
use Wefik\MimicManager\Support\Rest;

defined( 'ABSPATH' ) || exit;

/**
 * Maps routes to operations. Everything that changes files requires the unlock.
 */
final class FilesApi {

	/**
	 * Registers the routes.
	 */
	public static function register(): void {
		$read  = [ Access::class, 'can_read' ];
		$write = [ Access::class, 'can_write' ];
		$str   = [ Rest::class, 'str' ];
		$list  = [ Rest::class, 'strings' ];

		Rest::route( 'GET', '/files', $read, static fn( $r ) => FileManager::list( $str( $r, 'path' ) ) );
		Rest::route( 'GET', '/files/content', $read, static fn( $r ) => FileManager::read( $str( $r, 'path' ) ) );
		Rest::route( 'GET', '/files/details', $read, static fn( $r ) => FileManager::details( $str( $r, 'path' ) ) );
		Rest::route( 'GET', '/files/search', $read, static fn( $r ) => FileManager::search( $str( $r, 'path' ), $str( $r, 'query' ), rest_sanitize_boolean( $str( $r, 'contents' ) ) ) );
		Rest::route( 'GET', '/files/diff', $read, static fn( $r ) => FileManager::diff( $str( $r, 'path' ), $str( $r, 'backup' ) ) );
		Rest::route( 'GET', '/files/usage', $read, static fn() => Usage::report() );
		Rest::route( 'GET', '/files/trash', $read, static fn() => Trash::all() );
		Rest::route( 'GET', '/files/log', $read, static fn() => Log::all() );

		Rest::route( 'POST', '/files/unlock', $read, static fn( $r ) => [ 'seconds' => Access::unlock( $str( $r, 'password' ) ) ] );
		Rest::route(
			'POST',
			'/files/lock',
			$read,
			static function () {
				Access::lock();
				return [ 'seconds' => 0 ];
			}
		);

		Rest::route( 'POST', '/files/content', $write, static fn( $r ) => FileManager::save( $str( $r, 'path' ), $str( $r, 'content' ), $str( $r, 'hash' ) ) );
		Rest::route( 'POST', '/files/restore-backup', $write, static fn( $r ) => FileManager::restore_backup( $str( $r, 'path' ), $str( $r, 'backup' ) ) );
		Rest::route( 'POST', '/files/create', $write, static fn( $r ) => FileManager::create( $str( $r, 'path' ), $str( $r, 'name' ), rest_sanitize_boolean( $str( $r, 'dir' ) ) ) );
		Rest::route( 'POST', '/files/rename', $write, static fn( $r ) => FileManager::rename( $str( $r, 'path' ), $str( $r, 'name' ) ) );
		Rest::route( 'POST', '/files/move', $write, static fn( $r ) => FileManager::move( $list( $r, 'items' ), $str( $r, 'path' ) ) );
		Rest::route( 'POST', '/files/copy', $write, static fn( $r ) => FileManager::copy( $list( $r, 'items' ), $str( $r, 'path' ) ) );
		Rest::route( 'POST', '/files/trash', $write, static fn( $r ) => FileManager::trash( $list( $r, 'items' ) ) );
		Rest::route( 'POST', '/files/chmod', $write, static fn( $r ) => FileManager::chmod( $str( $r, 'path' ), $str( $r, 'mode' ) ) );
		Rest::route( 'POST', '/files/compress', $write, static fn( $r ) => Archive::compress( $list( $r, 'items' ), $str( $r, 'path' ), $str( $r, 'name' ) ) );
		Rest::route( 'POST', '/files/extract', $write, static fn( $r ) => Archive::extract( $str( $r, 'path' ) ) );
		Rest::route( 'POST', '/files/upload', $write, [ Uploads::class, 'receive' ] );
		Rest::route( 'POST', '/files/import', $write, static fn( $r ) => Uploads::import( $str( $r, 'url' ), $str( $r, 'path' ) ) );
		Rest::route(
			'POST',
			'/files/trash/restore',
			$write,
			static function ( $r ) use ( $list ) {
				$paths = array_map( [ Trash::class, 'restore' ], $list( $r, 'ids' ) );
				foreach ( $paths as $path ) {
					Log::add( 'restored', $path );
				}
				return [ 'paths' => $paths ];
			}
		);
		Rest::route(
			'POST',
			'/files/trash/delete',
			$write,
			static function ( $r ) use ( $list ) {
				foreach ( $list( $r, 'ids' ) as $id ) {
					Log::add( 'deleted', Trash::delete( $id ) );
				}
				return Trash::all();
			}
		);
	}
}
