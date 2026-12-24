<?php
/**
 * Search titles and descriptions.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Seo;

use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Finds pages without a search title or description and saves them where the active SEO plugin keeps them.
 */
final class Seo {

	private const PER_PAGE = 25;

	private const PROVIDERS = [
		'yoast'     => [ 'Yoast SEO', '_yoast_wpseo_title', '_yoast_wpseo_metadesc' ],
		'rank_math' => [ 'Rank Math', 'rank_math_title', 'rank_math_description' ],
		'seopress'  => [ 'SEOPress', '_seopress_titles_title', '_seopress_titles_desc' ],
		'native'    => [ 'Mimic Manager', '_mimic_manager_seo_title', '_mimic_manager_seo_desc' ],
	];

	/**
	 * Hooks the front-end output, used only when no SEO plugin is active.
	 */
	public static function register(): void {
		if ( is_admin() ) {
			return;
		}
		add_filter( 'pre_get_document_title', [ self::class, 'document_title' ], 5 );
		add_action( 'wp_head', [ self::class, 'print_description' ], 1 );
	}

	/**
	 * Active SEO plugin: a key of PROVIDERS, or 'other' for one we cannot write to.
	 */
	public static function provider(): string {
		if ( defined( 'WPSEO_VERSION' ) ) {
			return 'yoast';
		}
		if ( defined( 'RANK_MATH_VERSION' ) ) {
			return 'rank_math';
		}
		if ( defined( 'SEOPRESS_VERSION' ) ) {
			return 'seopress';
		}
		return defined( 'AIOSEO_VERSION' ) || defined( 'THE_SEO_FRAMEWORK_VERSION' ) || defined( 'SLIM_SEO_VER' ) || defined( 'SQ_VERSION' ) ? 'other' : 'native';
	}

	/**
	 * One page of content with its search title and description.
	 *
	 * @param string $filter 'missing' or empty.
	 * @param string $search Search text.
	 * @param int    $page   Page number.
	 * @return array<string, mixed>
	 */
	public static function query( string $filter, string $search, int $page ): array {
		$provider = self::provider();
		$args     = [
			'post_type'      => array_values( array_diff( get_post_types( [ 'public' => true ] ), [ 'attachment' ] ) ),
			'post_status'    => 'publish',
			'posts_per_page' => self::PER_PAGE,
			'paged'          => $page,
			's'              => sanitize_text_field( $search ),
			'orderby'        => 'modified',
		];
		if ( 'missing' === $filter && 'other' !== $provider ) {
			$key                = self::PROVIDERS[ $provider ][2];
			$args['meta_query'] = [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Admin-only listing.
				'relation' => 'OR',
				[
					'key'     => $key,
					'compare' => 'NOT EXISTS',
				],
				[
					'key'   => $key,
					'value' => '',
				],
			];
		}
		$query = new \WP_Query( $args );
		return [
			'provider' => $provider,
			'label'    => self::PROVIDERS[ $provider ][0] ?? '',
			'items'    => 'other' === $provider ? [] : array_map( [ self::class, 'describe' ], $query->posts ),
			'total'    => $query->found_posts,
			'pages'    => $query->max_num_pages,
		];
	}

	/**
	 * Saves a search title and description.
	 *
	 * @param int    $id          Post id.
	 * @param string $title       Search title.
	 * @param string $description Search description.
	 * @return array<string, mixed>
	 * @throws Problem When the post cannot be edited.
	 */
	public static function save( int $id, string $title, string $description ): array {
		$post     = get_post( $id );
		$provider = self::provider();
		if ( ! $post || ! is_post_type_viewable( $post->post_type ) || ! current_user_can( 'edit_post', $id ) || 'other' === $provider ) {
			throw new Problem( esc_html__( 'That page cannot be edited.', 'mimic-manager' ), 403 );
		}
		foreach ( [
			1 => $title,
			2 => $description,
		] as $index => $value ) {
			$key   = self::PROVIDERS[ $provider ][ $index ];
			$value = sanitize_text_field( $value );
			if ( '' === $value ) {
				delete_post_meta( $id, $key );
			} else {
				update_post_meta( $id, $key, wp_slash( $value ) );
			}
		}
		return self::describe( $post );
	}

	/**
	 * Uses the saved title when no SEO plugin is active.
	 *
	 * @param string $title Title so far.
	 */
	public static function document_title( string $title ): string {
		$own = self::own_value( 1 );
		return '' === $own ? $title : esc_html( $own );
	}

	/**
	 * Prints the saved description when no SEO plugin is active.
	 */
	public static function print_description(): void {
		$own = self::own_value( 2 );
		if ( '' !== $own ) {
			echo '<meta name="description" content="' . esc_attr( $own ) . '" />' . "\n";
		}
	}

	/**
	 * Reads our own meta for the page being shown.
	 *
	 * @param int $index 1 for title, 2 for description.
	 */
	private static function own_value( int $index ): string {
		if ( ! is_singular() || 'native' !== self::provider() || ! Settings::get( 'seo_output' ) || post_password_required( get_queried_object_id() ) ) {
			return '';
		}
		return (string) get_post_meta( get_queried_object_id(), self::PROVIDERS['native'][ $index ], true );
	}

	/**
	 * Describes one post.
	 *
	 * @param \WP_Post $post Post.
	 * @return array<string, mixed>
	 */
	private static function describe( \WP_Post $post ): array {
		[ , $title, $description ] = self::PROVIDERS[ self::provider() ];
		return [
			'id'          => $post->ID,
			'name'        => get_the_title( $post ),
			'type'        => get_post_type_object( $post->post_type )->labels->singular_name,
			'url'         => (string) get_permalink( $post ),
			'edit'        => (string) get_edit_post_link( $post, 'raw' ),
			'title'       => (string) get_post_meta( $post->ID, $title, true ),
			'description' => (string) get_post_meta( $post->ID, $description, true ),
			'suggestion'  => self::suggest( $post ),
		];
	}

	/**
	 * Drafts a description from the excerpt or the opening text.
	 *
	 * @param \WP_Post $post Post.
	 */
	private static function suggest( \WP_Post $post ): string {
		$text = '' !== trim( $post->post_excerpt ) ? $post->post_excerpt : excerpt_remove_blocks( strip_shortcodes( $post->post_content ) );
		$text = trim( (string) preg_replace( '/\s+/u', ' ', html_entity_decode( wp_strip_all_tags( str_replace( '<', ' <', $text ) ), ENT_QUOTES, 'UTF-8' ) ) );
		if ( mb_strlen( $text ) <= 155 ) {
			return $text;
		}
		$text = mb_substr( $text, 0, 155 );
		$cut  = mb_strrpos( $text, ' ' );
		return rtrim( $cut ? mb_substr( $text, 0, $cut ) : $text, ' ,;:.-' ) . '…';
	}
}
