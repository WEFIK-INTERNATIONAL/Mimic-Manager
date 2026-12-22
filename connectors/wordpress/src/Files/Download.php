<?php
/**
 * File downloads.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Streams files through admin-post.php, so PHP is downloaded instead of run.
 */
final class Download {

	public const ACTION = 'mimic_manager_download';

	/**
	 * Hooks the handler.
	 */
	public static function register(): void {
		add_action( 'admin_post_' . self::ACTION, [ self::class, 'handle' ] );
	}

	/**
	 * Sends one file as it is, or several items as a ZIP.
	 */
	public static function handle(): void {
		check_admin_referer( self::ACTION );
		if ( ! Access::can_read() ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'mimic-manager' ), '', [ 'response' => 403 ] );
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- File names must stay exact; Paths::resolve_open() validates them.
		$items = isset( $_POST['paths'] ) && is_array( $_POST['paths'] ) ? array_values( array_filter( wp_unslash( $_POST['paths'] ), 'is_string' ) ) : [];
		$temp  = '';
		try {
			$file = 1 === count( $items ) ? Paths::resolve_open( $items[0] ) : '';
			$name = '' === $file ? 'files.zip' : basename( $file );
			if ( '' === $file || is_dir( $file ) ) {
				$temp = Archive::build( $items )['file'];
				$file = $temp;
				$name = str_ends_with( $name, '.zip' ) ? $name : "$name.zip";
			}
			if ( ! is_readable( $file ) ) {
				throw new Problem( esc_html__( 'The server cannot read this file.', 'mimic-manager' ), 403 );
			}
		} catch ( Problem $e ) {
			wp_die( esc_html( $e->getMessage() ), '', [ 'response' => (int) $e->status, 'back_link' => true ] ); // phpcs:ignore WordPress.Arrays.ArrayDeclarationSpacing.AssociativeArrayFound
		}
		if ( function_exists( 'set_time_limit' ) ) {
			set_time_limit( 0 ); // phpcs:ignore Squiz.PHP.DiscouragedFunctions.Discouraged -- Large downloads outlast the default limit.
		}
		while ( ob_get_level() ) {
			ob_end_clean();
		}
		nocache_headers();
		header( 'Content-Type: application/octet-stream' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Content-Length: ' . filesize( $file ) );
		header( 'Content-Disposition: attachment; filename="' . preg_replace( '/[^A-Za-z0-9._ -]/', '_', $name ) . "\"; filename*=UTF-8''" . rawurlencode( $name ) );
		readfile( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_readfile -- Streams without loading the file into memory.
		if ( '' !== $temp ) {
			Disk::delete( $temp );
		}
		exit;
	}
}
