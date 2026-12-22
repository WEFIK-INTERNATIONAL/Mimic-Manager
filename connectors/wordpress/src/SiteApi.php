<?php
/**
 * REST routes of the Speed, SEO, UI Replicator and Settings screens.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

use Wefik\MimicManager\Replicator\Replicator;
use Wefik\MimicManager\Seo\Seo;
use Wefik\MimicManager\Speed\Speed;
use Wefik\MimicManager\Support\Problem;
use Wefik\MimicManager\Support\Rest;

defined( 'ABSPATH' ) || exit;

/**
 * Maps routes to the site-level modules.
 */
final class SiteApi {

	/**
	 * Registers the routes.
	 */
	public static function register(): void {
		$manage = [ Rest::class, 'can_manage' ];
		$str    = [ Rest::class, 'str' ];

		Rest::route( 'POST', '/settings', $manage, static fn( $r ) => Settings::update( array_diff_key( (array) $r->get_json_params(), array_flip( Speed::SWITCHES ) ) ) );
		Rest::route( 'GET', '/speed', $manage, static fn() => [ 'now' => Speed::measure() ] );
		Rest::route( 'POST', '/speed', $manage, static fn( $r ) => Speed::update( (array) $r->get_json_params() ) );
		Rest::route( 'GET', '/seo', $manage, static fn( $r ) => Seo::query( $str( $r, 'filter' ), $str( $r, 'search' ), max( 1, (int) $r['page'] ) ) );
		Rest::route( 'POST', '/seo/(?P<id>\d+)', $manage, static fn( $r ) => Seo::save( (int) $r['id'], $str( $r, 'title' ), $str( $r, 'description' ) ) );
		Rest::route(
			'POST',
			'/replicator',
			$manage,
			static function ( $r ) use ( $str ) {
				if ( '' !== $str( $r, 'url' ) && ! rest_sanitize_boolean( $r['permission'] ) ) {
					throw new Problem( esc_html__( 'Confirm that you own this page or have permission to reuse it.', 'mimic-manager' ) );
				}
				return Replicator::convert( trim( $str( $r, 'url' ) ), $str( $r, 'html' ), $str( $r, 'section' ) );
			}
		);
		Rest::route( 'POST', '/replicator/draft', $manage, static fn( $r ) => Replicator::draft( $str( $r, 'title' ), $str( $r, 'content' ) ) );
	}
}
