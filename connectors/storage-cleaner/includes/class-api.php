<?php
/**
 * REST routes for the screen.
 *
 * @package WefikStorageCleaner
 */

declare( strict_types=1 );

namespace Wefik\StorageCleaner;

defined( 'ABSPATH' ) || exit;

/**
 * Every route needs an administrator. On a network, wp-content belongs to all sites, so it needs a network administrator.
 */
final class Api {

	/**
	 * Adds the routes.
	 */
	public static function register(): void {
		self::route( 'GET', '/report', [ Scanner::class, 'report' ] );
		self::route( 'GET', '/trash', [ Trash::class, 'all' ] );
		self::route(
			'POST',
			'/trash',
			static function ( \WP_REST_Request $request ) {
				return Trash::put( $request['path'] );
			},
			[
				'path' => [
					'type'              => 'string',
					'required'          => true,
					// Checked instead of cleaned: a changed name would be another file. Trash::put() checks the file itself.
					'validate_callback' => static function ( $path ): bool {
						return is_string( $path ) && '' !== Scanner::absolute( $path );
					},
				],
			]
		);
		self::route(
			'POST',
			'/trash/(?P<id>[a-f0-9]{16})',
			static function ( \WP_REST_Request $request ) {
				return Trash::restore( $request['id'] );
			}
		);
		self::route(
			'DELETE',
			'/trash/(?P<id>[a-f0-9]{16})',
			static function ( \WP_REST_Request $request ) {
				return Trash::delete( $request['id'] );
			}
		);
	}

	/**
	 * What it takes to use this plugin.
	 */
	public static function capability(): string {
		return is_multisite() ? 'manage_network_options' : 'manage_options';
	}

	/**
	 * Adds one route.
	 *
	 * @param string               $method HTTP method.
	 * @param string               $path   Path of the route.
	 * @param callable             $answer Receives the request.
	 * @param array<string, mixed> $args   Parameters.
	 */
	private static function route( string $method, string $path, callable $answer, array $args = [] ): void {
		register_rest_route(
			'wefik-storage-cleaner/v1',
			$path,
			[
				'methods'             => $method,
				'args'                => $args,
				'callback'            => static function ( \WP_REST_Request $request ) use ( $answer ) {
					return $answer( $request );
				},
				'permission_callback' => static function (): bool {
					return current_user_can( self::capability() );
				},
			]
		);
	}
}
