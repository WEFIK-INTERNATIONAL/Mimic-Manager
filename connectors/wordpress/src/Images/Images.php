<?php
/**
 * WebP conversion and delivery.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Images;

use Wefik\MimicManager\Files\Disk;
use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Stores photo.jpg.webp next to photo.jpg, for the full image and every thumbnail. Originals are never touched.
 */
final class Images {

	public const META  = '_mimic_manager_webp';
	public const TYPES = [ 'image/jpeg', 'image/png' ];

	/**
	 * Hooks into WordPress.
	 */
	public static function register(): void {
		add_filter( 'wp_generate_attachment_metadata', [ self::class, 'on_metadata' ], 20, 2 );
		add_action( 'delete_attachment', [ self::class, 'remove' ] );
		if ( Settings::get( 'webp_deliver' ) && ! is_admin() ) {
			add_filter( 'wp_content_img_tag', [ self::class, 'deliver' ], 20 );
			add_filter( 'wp_get_attachment_image', [ self::class, 'deliver' ], 20 );
		}
	}

	/**
	 * Whether the server can write WebP.
	 */
	public static function is_supported(): bool {
		return wp_image_editor_supports( [ 'mime_type' => 'image/webp' ] );
	}

	/**
	 * Converts new uploads and regenerated thumbnails.
	 *
	 * @param mixed $metadata Attachment metadata.
	 * @param int   $id       Attachment id.
	 */
	public static function on_metadata( mixed $metadata, int $id ): mixed {
		if ( is_array( $metadata ) && in_array( get_post_mime_type( $id ), self::TYPES, true ) ) {
			$had_webp = (bool) get_post_meta( $id, self::META, true );
			if ( ( $had_webp || Settings::get( 'webp_auto' ) ) && self::is_supported() ) {
				try {
					self::convert( $id, $metadata );
				} catch ( Problem $e ) {
					// The upload itself succeeded, so keep it. The image shows as not converted on the Images screen.
					return $metadata;
				}
			}
		}
		return $metadata;
	}

	/**
	 * Converts an image and its thumbnails.
	 *
	 * @param int                       $id       Attachment id.
	 * @param array<string, mixed>|null $metadata Metadata, when it is not saved yet.
	 * @return array{original: int, webp: int, files: int, quality: int}
	 * @throws Problem When nothing could be converted.
	 */
	public static function convert( int $id, ?array $metadata = null ): array {
		if ( ! in_array( get_post_mime_type( $id ), self::TYPES, true ) ) {
			throw new Problem( esc_html__( 'Only JPEG and PNG images can be converted.', 'mimic-manager' ) );
		}
		if ( ! self::is_supported() ) {
			throw new Problem( esc_html__( 'This server cannot create WebP images. Ask your host for GD or Imagick with WebP.', 'mimic-manager' ), 501 );
		}
		$quality = (int) Settings::get( 'webp_quality' );
		// The editor goes back to its default quality when the format changes; this filter also covers that.
		$set_quality = static fn(): int => $quality;
		$result      = [
			'original' => 0,
			'webp'     => 0,
			'files'    => 0,
			'quality'  => $quality,
		];
		$error       = __( 'The image file is missing.', 'mimic-manager' );
		foreach ( self::files( $id, $metadata ) as $file ) {
			if ( ! is_file( $file ) ) {
				continue;
			}
			$editor = wp_get_image_editor( $file );
			if ( ! is_wp_error( $editor ) ) {
				add_filter( 'wp_editor_set_quality', $set_quality, PHP_INT_MAX );
				$saved = $editor->save( "$file.webp", 'image/webp' );
				remove_filter( 'wp_editor_set_quality', $set_quality, PHP_INT_MAX );
				$error = is_wp_error( $saved ) ? $saved->get_error_message() : '';
			} else {
				$error = $editor->get_error_message();
			}
			if ( '' !== $error ) {
				continue;
			}
			clearstatcache( true, "$file.webp" );
			$original = (int) filesize( $file );
			$webp     = is_file( "$file.webp" ) ? (int) filesize( "$file.webp" ) : 0;
			if ( 0 === $webp || $webp >= $original ) {
				// Not smaller, so visitors keep getting the original.
				wp_delete_file( "$file.webp" );
				$webp = $original;
			} else {
				++$result['files'];
			}
			$result['original'] += $original;
			$result['webp']     += $webp;
		}
		if ( 0 === $result['original'] ) {
			throw new Problem( esc_html( $error ), 422 );
		}
		update_post_meta( $id, self::META, $result );
		return $result;
	}

	/**
	 * Deletes the WebP copies of an image.
	 *
	 * @param int $id Attachment id.
	 */
	public static function remove( int $id ): void {
		if ( ! get_post_meta( $id, self::META, true ) ) {
			return;
		}
		foreach ( self::files( $id ) as $file ) {
			if ( is_file( "$file.webp" ) ) {
				Disk::delete( "$file.webp" );
			}
		}
		delete_post_meta( $id, self::META );
	}

	/**
	 * Points an image tag at WebP copies that exist. Everything else in the tag stays the same.
	 *
	 * @param string $html Image tag.
	 */
	public static function deliver( string $html ): string {
		if ( is_feed() || ! str_contains( $html, '/' ) ) {
			return $html;
		}
		static $known       = [];
		static $uploads     = [];
		$blog               = get_current_blog_id();
		$uploads[ $blog ] ??= wp_get_upload_dir();
		$base               = (string) preg_replace( '#^https?:#', '', $uploads[ $blog ]['baseurl'] );
		$pattern            = '#((?:https?:)?' . preg_quote( $base, '#' ) . ')(/[^\s"\'<>?,]+\.(?:jpe?g|png))(?=[\s"\',]|$)#i';
		return (string) preg_replace_callback(
			$pattern,
			static function ( array $m ) use ( &$known, $uploads, $blog ): string {
				$file             = $uploads[ $blog ]['basedir'] . rawurldecode( $m[2] );
				$known[ $file ] ??= self::has_copy( $file );
				return $known[ $file ] ? $m[0] . '.webp' : $m[0];
			},
			$html
		);
	}

	/**
	 * Whether an image has a WebP copy of what it shows now. When an image was replaced, its copy is older.
	 *
	 * @param string $file Absolute path of the image.
	 */
	public static function has_copy( string $file ): bool {
		return is_file( $file ) && is_file( "$file.webp" ) && filemtime( "$file.webp" ) >= filemtime( $file );
	}

	/**
	 * Absolute paths of the full image and its thumbnails.
	 *
	 * @param int                       $id       Attachment id.
	 * @param array<string, mixed>|null $metadata Metadata, when it is not saved yet.
	 * @return string[]
	 */
	private static function files( int $id, ?array $metadata = null ): array {
		$main = get_attached_file( $id );
		if ( ! $main ) {
			return [];
		}
		$metadata ??= wp_get_attachment_metadata( $id );
		$files      = [ $main ];
		foreach ( $metadata['sizes'] ?? [] as $size ) {
			if ( in_array( $size['mime-type'] ?? '', self::TYPES, true ) ) {
				$files[] = dirname( $main ) . '/' . wp_basename( $size['file'] );
			}
		}
		return array_values( array_unique( $files ) );
	}
}
