<?php
/**
 * The screen under Tools.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicStorage;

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
			__( 'Mimic Manager', 'mimic-manager' ),
			__( 'Mimic Manager', 'mimic-manager' ),
			Api::capability(),
			'mimic-manager',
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
				return [ 'open' => '<a href="' . esc_url( admin_url( 'tools.php?page=mimic-manager' ) ) . '">' . esc_html__( 'Open', 'mimic-manager' ) . '</a>' ] + $links;
			}
		);
	}

	/**
	 * Prints the page.
	 */
	public static function render(): void {
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Mimic Manager', 'mimic-manager' ); ?></h1>
			<div id="mimic-storage">
				<p class="hide-if-no-js"><?php esc_html_e( 'Loading…', 'mimic-manager' ); ?></p>
				<p class="hide-if-js"><?php esc_html_e( 'This screen needs JavaScript.', 'mimic-manager' ); ?></p>
			</div>
		</div>
		<?php
	}

	/**
	 * Loads script and styles.
	 */
	private static function assets(): void {
		wp_enqueue_style( 'mimic-storage', plugins_url( 'assets/storage.css', FILE ), [ 'wp-components' ], VERSION );
		wp_enqueue_script( 'mimic-storage', plugins_url( 'assets/storage.js', FILE ), [ 'wp-api-fetch', 'wp-components', 'wp-date', 'wp-element', 'wp-i18n' ], VERSION, true );
		wp_set_script_translations( 'mimic-storage', 'mimic-manager' );
	}
}
