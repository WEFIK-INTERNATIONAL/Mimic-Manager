<?php
/**
 * Uploads and imports.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Problem;
use Wefik\MimicManager\Support\SafeHttp;

defined( 'ABSPATH' ) || exit;

/**
 * Receives files in pieces, so the PHP upload limit does not cap the file size.
 */
final class Uploads {

	/**
	 * Largest piece the browser should send.
	 */
	public static function chunk_bytes(): int {
		return (int) max( 64 * KB_IN_BYTES, min( 8 * MB_IN_BYTES, wp_max_upload_size() * 0.8 ) );
	}

	/**
	 * Stores one piece, and puts the file in place after the last.
	 *
	 * @param \WP_REST_Request $request Request with the piece and its position.
	 * @return array<string, mixed>
	 * @throws Problem When the piece does not fit.
	 */
	public static function receive( \WP_REST_Request $request ): array {
		$id     = (string) $request->get_param( 'id' );
		$offset = (int) $request->get_param( 'offset' );
		$size   = (int) $request->get_param( 'size' );
		$name   = Paths::check_name( (string) $request->get_param( 'name' ) );
		$folder = Paths::resolve_dir( (string) $request->get_param( 'path' ) );
		$piece  = $request->get_file_params()['piece'] ?? null;
		FileManager::refuse_own_files( $folder );
		if ( ! preg_match( '/^[a-f0-9]{32}$/', $id ) || $offset < 0 || $size < 0 ) {
			throw new Problem( esc_html__( 'The upload request was not valid.', 'mimic-manager' ) );
		}
		if ( ! is_array( $piece ) || UPLOAD_ERR_OK !== $piece['error'] || ! is_uploaded_file( $piece['tmp_name'] ) ) {
			throw new Problem( esc_html__( 'The server did not accept this part of the file. Its upload limit may be too low.', 'mimic-manager' ), 413 );
		}
		$temp = Storage::folder( 'tmp' ) . '/' . get_current_user_id() . '-' . $id;
		if ( 0 === $offset ) {
			Disk::write( $temp, '' );
		}
		clearstatcache( true, $temp );
		if ( ! is_file( $temp ) || filesize( $temp ) !== $offset ) {
			throw new Problem( esc_html__( 'Part of the file went missing on the way. Upload it again.', 'mimic-manager' ), 409 );
		}
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- WP_Filesystem cannot append.
		$written = file_put_contents( $temp, (string) Disk::read( $piece['tmp_name'] ), FILE_APPEND | LOCK_EX );
		$have    = $offset + (int) $written;
		if ( $written !== $piece['size'] || $have > $size ) {
			Disk::delete( $temp );
			throw new Problem( esc_html__( 'The file could not be stored. Check the free disk space.', 'mimic-manager' ), 507 );
		}
		if ( $have < $size ) {
			return [ 'received' => $have ];
		}
		try {
			return [
				'received' => $have,
				'item'     => FileManager::place( $temp, $folder, $name, rest_sanitize_boolean( $request->get_param( 'replace' ) ) ),
			];
		} catch ( Problem $e ) {
			Disk::delete( $temp );
			throw $e;
		}
	}

	/**
	 * Downloads a file from a public URL. Only types the media library accepts, so remote code cannot come in this way.
	 *
	 * @param string $url    Public URL.
	 * @param string $folder Target folder relative to wp-content.
	 * @return array<string, mixed>
	 * @throws Problem When the file is refused.
	 */
	public static function import( string $url, string $folder ): array {
		$target = Paths::resolve_dir( $folder );
		$name   = sanitize_file_name( rawurldecode( basename( (string) wp_parse_url( $url, PHP_URL_PATH ) ) ) );
		if ( '' === $name ) {
			throw new Problem( esc_html__( 'The address must lead to a file, such as https://example.com/photo.jpg.', 'mimic-manager' ) );
		}
		$name = Paths::check_name( $name );
		if ( ! wp_check_filetype( $name )['ext'] ) {
			throw new Problem( esc_html__( 'Only file types allowed in the media library can be imported from a URL.', 'mimic-manager' ), 415 );
		}
		$temp = Storage::temp();
		try {
			SafeHttp::get( $url, 200 * MB_IN_BYTES, $temp );
			$checked = wp_check_filetype_and_ext( $temp, $name );
			if ( ! $checked['ext'] ) {
				throw new Problem( esc_html__( 'The downloaded file is not the type its name says, so it was discarded.', 'mimic-manager' ), 415 );
			}
			return FileManager::place( $temp, $target, $checked['proper_filename'] ?: $name, false );
		} finally {
			Disk::delete( $temp );
		}
	}

	/**
	 * Removes temporary files left by interrupted uploads.
	 */
	public static function clean(): void {
		$folder = Storage::path() . '/tmp';
		foreach ( is_dir( $folder ) ? Disk::children( $folder ) : [] as $name ) {
			if ( filemtime( "$folder/$name" ) < time() - DAY_IN_SECONDS ) {
				Disk::delete( "$folder/$name" );
			}
		}
	}
}
