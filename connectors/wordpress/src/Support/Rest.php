<?php
/**
 * REST helpers.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Support;

use Wefik\MimicManager\Brand;

defined( 'ABSPATH' ) || exit;

/**
 * Registers routes that turn a Problem into a proper REST error.
 */
final class Rest {

	/**
	 * Registers a route.
	 *
	 * @param string   $method     HTTP method.
	 * @param string   $path       Route path.
	 * @param callable $permission Returns true or a WP_Error.
	 * @param callable $callback   Receives the request, returns data.
	 */
	public static function route( string $method, string $path, callable $permission, callable $callback ): void {
		register_rest_route(
			Brand::REST_NAMESPACE,
			$path,
			[
				'methods'             => $method,
				'permission_callback' => $permission,
				'callback'            => static function ( \WP_REST_Request $request ) use ( $callback ) {
					try {
						return rest_ensure_response( $callback( $request ) );
					} catch ( Problem $e ) {
						return new \WP_Error( $e->slug, $e->getMessage(), [ 'status' => $e->status ] );
					} catch ( \Throwable $e ) {
						// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Unexpected failures must reach the server log.
						error_log( 'Mimic Manager: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine() );
						return new \WP_Error( 'mimic_manager_unexpected', __( 'Something went wrong. The details are in the PHP error log.', 'mimic-manager' ), [ 'status' => 500 ] );
					}
				},
			]
		);
	}

	/**
	 * Permission check for site-level screens.
	 */
	public static function can_manage(): bool {
		return current_user_can( 'manage_options' );
	}

	/**
	 * Reads a string parameter.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @param string           $key     Parameter name.
	 */
	public static function str( \WP_REST_Request $request, string $key ): string {
		$value = $request->get_param( $key );
		return is_scalar( $value ) ? (string) $value : '';
	}

	/**
	 * Reads a list of strings.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @param string           $key     Parameter name.
	 * @return string[]
	 */
	public static function strings( \WP_REST_Request $request, string $key ): array {
		$value = $request->get_param( $key );
		return is_array( $value ) ? array_values( array_filter( $value, 'is_string' ) ) : [];
	}
}
