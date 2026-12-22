<?php
/**
 * Admin pages.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Admin;

use Wefik\MimicManager\Brand;
use Wefik\MimicManager\Files\Access;
use Wefik\MimicManager\Files\Download;
use Wefik\MimicManager\Files\Uploads;
use Wefik\MimicManager\Images\Images;
use Wefik\MimicManager\Settings;

defined( 'ABSPATH' ) || exit;

/**
 * Menu, assets and the small touches elsewhere in wp-admin.
 */
final class Admin {

	/**
	 * Screen of each page hook.
	 *
	 * @var array<string, string>
	 */
	private static array $screens = [];

	/**
	 * Links between our screens.
	 *
	 * @var array<int, array{id: string, label: string, url: string}>
	 */
	private static array $links = [];

	/**
	 * Hooks into wp-admin.
	 */
	public static function register(): void {
		add_action( 'admin_menu', [ self::class, 'menu' ] );
		add_action( 'admin_enqueue_scripts', [ self::class, 'assets' ] );
		add_action( 'admin_init', [ self::class, 'privacy' ] );
		add_filter( 'admin_body_class', [ self::class, 'body_class' ] );
		add_filter( 'plugin_action_links_' . plugin_basename( MIMIC_MANAGER_FILE ), [ self::class, 'action_links' ] );
		add_filter( 'manage_media_columns', [ self::class, 'media_columns' ] );
		add_action( 'manage_media_custom_column', [ self::class, 'media_column' ], 10, 2 );
	}

	/**
	 * Adds the menu. The first screen the user may open becomes the parent page.
	 */
	public static function menu(): void {
		$pages = [
			'files'      => [ __( 'File Manager', 'mimic-manager' ), Access::capability() ],
			'images'     => [ __( 'Images', 'mimic-manager' ), 'manage_options' ],
			'speed'      => [ __( 'Speed', 'mimic-manager' ), 'manage_options' ],
			'seo'        => [ __( 'SEO', 'mimic-manager' ), 'manage_options' ],
			'replicator' => [ __( 'UI Replicator', 'mimic-manager' ), 'manage_options' ],
			'settings'   => [ __( 'Settings', 'mimic-manager' ), 'manage_options' ],
		];
		$pages = array_filter( $pages, static fn( array $page ): bool => current_user_can( $page[1] ) );
		if ( ! $pages ) {
			return;
		}
		$icon = 'data:image/svg+xml;base64,' . base64_encode( (string) file_get_contents( MIMIC_MANAGER_DIR . '/assets/icon-20.svg' ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode, WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Menu icon data URI from a bundled file.
		add_menu_page( Brand::NAME, Brand::NAME, reset( $pages )[1], Brand::SLUG, [ self::class, 'render' ], $icon, 58 );
		$first = array_key_first( $pages );
		foreach ( $pages as $screen => [ $title, $capability ] ) {
			$slug = $first === $screen ? Brand::SLUG : Brand::SLUG . "-$screen";
			$hook = add_submenu_page( Brand::SLUG, $title . ' ‹ ' . Brand::NAME, $title, $capability, $slug, [ self::class, 'render' ] );

			self::$screens[ (string) $hook ] = $screen;
			self::$links[]                   = [
				'id'    => $screen,
				'label' => $title,
				'url'   => admin_url( "admin.php?page=$slug" ),
			];
		}
	}

	/**
	 * Prints the mount point.
	 */
	public static function render(): void {
		echo '<div class="wrap"><hr class="wp-header-end"><div id="mimic-manager"><p>' . esc_html__( 'Loading…', 'mimic-manager' ) . '</p><noscript>' . esc_html__( 'Mimic Manager needs JavaScript.', 'mimic-manager' ) . '</noscript></div></div>';
	}

	/**
	 * Loads assets on our pages only.
	 *
	 * @param string $hook Page hook.
	 */
	public static function assets( string $hook ): void {
		$screen = self::$screens[ $hook ] ?? '';
		if ( '' === $screen ) {
			return;
		}
		$version = Brand::VERSION;
		$url     = plugins_url( 'assets', MIMIC_MANAGER_FILE );
		$deps    = [ 'wp-element', 'wp-components', 'wp-api-fetch', 'wp-i18n', 'wp-html-entities' ];
		wp_enqueue_style( 'mimic-manager', "$url/css/admin.css", [ 'wp-components' ], $version );
		wp_register_script( 'mimic-manager-icons', "$url/js/icons.js", [], $version, true );
		wp_register_script( 'mimic-manager-common', "$url/js/common.js", [ 'mimic-manager-icons', ...$deps ], $version, true );
		wp_enqueue_script( 'mimic-manager', "$url/js/$screen.js", [ 'mimic-manager-common' ], $version, true );
		wp_set_script_translations( 'mimic-manager-common', 'mimic-manager' );
		wp_set_script_translations( 'mimic-manager', 'mimic-manager' );

		$data = [
			'api'      => Brand::REST_NAMESPACE,
			'settings' => Settings::all(),
			'version'  => $version,
			'screen'   => $screen,
			'links'    => self::$links,
			'home'     => home_url( '/' ),
			'site'     => get_bloginfo( 'name' ),
			'webp'     => Images::is_supported(),
			'files'    => Access::can_read(),
		];
		if ( 'files' === $screen ) {
			$data += [
				'unlocked'      => Access::seconds_left(),
				'disabled'      => Access::is_disabled_by_server(),
				'chunk'         => Uploads::chunk_bytes(),
				'editor'        => wp_enqueue_code_editor( [ 'type' => 'text/plain' ] ),
				'download'      => admin_url( 'admin-post.php' ),
				'downloadAct'   => Download::ACTION,
				'downloadNonce' => wp_create_nonce( Download::ACTION ),
				'zip'           => class_exists( \ZipArchive::class ),
			];
		}
		wp_add_inline_script( 'mimic-manager-common', 'window.mimicManager = ' . wp_json_encode( $data, JSON_HEX_TAG ) . ';', 'before' );
	}

	/**
	 * Marks our pages, so our styles reach dialogs and menus there and nothing elsewhere.
	 *
	 * @param string $classes Body classes.
	 */
	public static function body_class( string $classes ): string {
		$screen = get_current_screen();
		return $screen && isset( self::$screens[ $screen->id ] ) ? "$classes mm-admin" : $classes;
	}

	/**
	 * Adds a link on the Plugins screen.
	 *
	 * @param string[] $links Links.
	 * @return string[]
	 */
	public static function action_links( array $links ): array {
		$link = '<a href="' . esc_url( admin_url( 'admin.php?page=' . Brand::SLUG . '-settings' ) ) . '">' . esc_html__( 'Settings', 'mimic-manager' ) . '</a>';
		return array_merge( [ 'settings' => $link ], $links );
	}

	/**
	 * Adds a column to the media library.
	 *
	 * @param string[] $columns Columns.
	 * @return string[]
	 */
	public static function media_columns( array $columns ): array {
		return $columns + [ 'mimic_manager_webp' => __( 'WebP', 'mimic-manager' ) ];
	}

	/**
	 * Shows how much smaller the WebP copies are.
	 *
	 * @param string $column Column name.
	 * @param int    $id     Attachment id.
	 */
	public static function media_column( string $column, int $id ): void {
		if ( 'mimic_manager_webp' !== $column ) {
			return;
		}
		$webp = get_post_meta( $id, Images::META, true );
		if ( is_array( $webp ) && $webp['original'] > 0 ) {
			/* translators: %d: percentage. */
			echo esc_html( sprintf( __( '%d%% smaller', 'mimic-manager' ), round( 100 - 100 * $webp['webp'] / $webp['original'] ) ) );
		} else {
			echo '<span aria-hidden="true">—</span>';
		}
	}

	/**
	 * Suggests text for the site's privacy policy.
	 */
	public static function privacy(): void {
		wp_add_privacy_policy_content(
			Brand::NAME,
			'<p>' . esc_html__( 'Mimic Manager does not collect data from visitors and sends nothing to its authors. It keeps a log of file changes with the username of the administrator who made them, limited to the last 200 entries.', 'mimic-manager' ) . '</p>'
		);
	}
}
