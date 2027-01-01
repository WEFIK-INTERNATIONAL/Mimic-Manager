<?php
/**
 * The screen under Tools.
 *
 * @package WefikStorageCleaner
 */

declare( strict_types=1 );

namespace Wefik\StorageCleaner;

defined( 'ABSPATH' ) || exit;

/**
 * Prints the frame. assets/storage.js fills it.
 */
final class Screen {

	/**
	 * Adds the page.
	 */
	public static function register(): void {
		$page = add_management_page(
			__( 'Storage Cleaner', 'wefik-storage-cleaner' ),
			__( 'Storage Cleaner', 'wefik-storage-cleaner' ),
			Api::capability(),
			'wefik-storage-cleaner',
			[ self::class, 'render' ]
		);
		add_action(
			'admin_enqueue_scripts',
			static function ( string $current ) use ( $page ): void {
				if ( $page === $current ) {
					self::assets();
				}
			}
		);
		add_filter(
			'plugin_action_links_' . plugin_basename( FILE ),
			static function ( array $links ): array {
				return [ 'open' => '<a href="' . esc_url( admin_url( 'tools.php?page=wefik-storage-cleaner' ) ) . '">' . esc_html__( 'Open', 'wefik-storage-cleaner' ) . '</a>' ] + $links;
			}
		);
	}

	/**
	 * Prints the page.
	 */
	public static function render(): void {
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Storage Cleaner', 'wefik-storage-cleaner' ); ?></h1>
			<div id="wefik-storage-cleaner">
				<p class="hide-if-no-js"><?php esc_html_e( 'Loading…', 'wefik-storage-cleaner' ); ?></p>
				<p class="hide-if-js"><?php esc_html_e( 'This screen needs JavaScript.', 'wefik-storage-cleaner' ); ?></p>
			</div>
		</div>
		<?php
	}

	/**
	 * Loads script and styles.
	 */
	private static function assets(): void {
		wp_enqueue_style( 'wefik-storage-cleaner', plugins_url( 'assets/storage.css', FILE ), [ 'wp-components' ], VERSION );
		wp_enqueue_script( 'wefik-storage-cleaner', plugins_url( 'assets/storage.js', FILE ), [ 'wp-api-fetch', 'wp-components', 'wp-date', 'wp-element', 'wp-i18n' ], VERSION, true );
		wp_set_script_translations( 'wefik-storage-cleaner', 'wefik-storage-cleaner' );
	}
}
