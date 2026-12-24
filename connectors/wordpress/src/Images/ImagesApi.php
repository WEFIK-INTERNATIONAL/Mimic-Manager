<?php
/**
 * REST routes of the Images screen.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Images;

use Wefik\MimicManager\Support\Problem;
use Wefik\MimicManager\Support\Rest;

defined( 'ABSPATH' ) || exit;

/**
 * Lists images, converts them one at a time and edits alt text.
 */
final class ImagesApi {

	private const PER_PAGE = 40;

	/**
	 * Registers the routes.
	 */
	public static function register(): void {
		$manage = [ Rest::class, 'can_manage' ];
		Rest::route( 'GET', '/images', $manage, static fn( $r ) => self::query( Rest::str( $r, 'filter' ), Rest::str( $r, 'search' ), max( 1, (int) $r['page'] ) ) );
		Rest::route( 'GET', '/images/pending', $manage, static fn() => self::pending() );
		Rest::route(
			'POST',
			'/images/(?P<id>\d+)/convert',
			$manage,
			static function ( $r ) {
				$id = self::attachment( $r );
				Images::convert( $id );
				return self::describe( $id );
			}
		);
		Rest::route(
			'POST',
			'/images/(?P<id>\d+)/remove',
			$manage,
			static function ( $r ) {
				$id = self::attachment( $r );
				Images::remove( $id );
				return self::describe( $id );
			}
		);
		Rest::route(
			'POST',
			'/images/(?P<id>\d+)/alt',
			$manage,
			static function ( $r ) {
				$id = self::attachment( $r );
				update_post_meta( $id, '_wp_attachment_image_alt', wp_slash( sanitize_text_field( Rest::str( $r, 'alt' ) ) ) );
				return self::describe( $id );
			}
		);
	}

	/**
	 * One page of images.
	 *
	 * @param string $filter 'pending', 'converted', 'no_alt' or empty.
	 * @param string $search Search text.
	 * @param int    $page   Page number.
	 * @return array<string, mixed>
	 */
	private static function query( string $filter, string $search, int $page ): array {
		$query = new \WP_Query(
			self::args( $filter ) + [
				'posts_per_page' => self::PER_PAGE,
				'paged'          => $page,
				's'              => sanitize_text_field( $search ),
			]
		);
		return [
			'items'     => array_map( [ self::class, 'describe' ], $query->posts ),
			'total'     => $query->found_posts,
			'pages'     => $query->max_num_pages,
			'supported' => Images::is_supported(),
		];
	}

	/**
	 * Ids still to convert, and what conversion has saved so far.
	 *
	 * @return array{ids: int[], original: int, webp: int, converted: int}
	 */
	private static function pending(): array {
		$ids    = get_posts( self::args( 'pending' ) + [ 'posts_per_page' => -1 ] );
		$totals = [
			'ids'       => $ids,
			'original'  => 0,
			'webp'      => 0,
			'converted' => 0,
		];
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- One read of our own meta; loading every attachment would be far slower.
		foreach ( $wpdb->get_col( $wpdb->prepare( "SELECT meta_value FROM $wpdb->postmeta WHERE meta_key = %s", Images::META ) ) as $row ) {
			$meta = maybe_unserialize( $row );
			if ( is_array( $meta ) ) {
				$totals['original'] += (int) $meta['original'];
				$totals['webp']     += (int) $meta['webp'];
				++$totals['converted'];
			}
		}
		return $totals;
	}

	/**
	 * Query arguments for a filter.
	 *
	 * @param string $filter Filter name.
	 * @return array<string, mixed>
	 */
	private static function args( string $filter ): array {
		$args = [
			'post_type'      => 'attachment',
			'post_status'    => 'inherit',
			'fields'         => 'ids',
			'post_mime_type' => 'no_alt' === $filter ? 'image' : Images::TYPES,
		];
		if ( 'no_alt' === $filter ) {
			$args['meta_query'] = [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Admin-only listing.
				'relation' => 'OR',
				[
					'key'     => '_wp_attachment_image_alt',
					'compare' => 'NOT EXISTS',
				],
				[
					'key'   => '_wp_attachment_image_alt',
					'value' => '',
				],
			];
		} elseif ( 'pending' === $filter || 'converted' === $filter ) {
			$args['meta_query'] = [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Admin-only listing.
				[
					'key'     => Images::META,
					'compare' => 'pending' === $filter ? 'NOT EXISTS' : 'EXISTS',
				],
			];
		}
		return $args;
	}

	/**
	 * Describes an image.
	 *
	 * @param int $id Attachment id.
	 * @return array<string, mixed>
	 */
	private static function describe( int $id ): array {
		$file = (string) get_attached_file( $id );
		$webp = get_post_meta( $id, Images::META, true );
		return [
			'id'          => $id,
			'name'        => wp_basename( $file ),
			'missing'     => ! is_file( $file ),
			'size'        => is_file( $file ) ? (int) filesize( $file ) : 0,
			'thumb'       => (string) wp_get_attachment_image_url( $id, 'thumbnail' ),
			'alt'         => (string) get_post_meta( $id, '_wp_attachment_image_alt', true ),
			'convertible' => in_array( get_post_mime_type( $id ), Images::TYPES, true ),
			// An outdated copy counts as none, so that the image can be converted again.
			'webp'        => is_array( $webp ) && ( ! is_file( "$file.webp" ) || Images::has_copy( $file ) ) ? $webp : null,
			'edit'        => (string) get_edit_post_link( $id, 'raw' ),
		];
	}

	/**
	 * Reads and checks the attachment id.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @throws Problem When it is not an image the user may edit.
	 */
	private static function attachment( \WP_REST_Request $request ): int {
		$id = (int) $request['id'];
		if ( ! wp_attachment_is_image( $id ) || ! current_user_can( 'edit_post', $id ) ) {
			throw new Problem( esc_html__( 'That image no longer exists.', 'mimic-manager' ), 404 );
		}
		return $id;
	}
}
