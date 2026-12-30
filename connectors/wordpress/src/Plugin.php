<?php
/**
 * Wires the modules to WordPress.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

defined( 'ABSPATH' ) || exit;

/**
 * Plugin bootstrap.
 */
final class Plugin {

	/**
	 * Registers every module.
	 */
	public static function boot(): void {
		Installer::register();
		Updates::register();
		Admin\Admin::register();
		Files\Download::register();
		Images\Images::register();
		Speed\Speed::register();
		Seo\Seo::register();
		add_action(
			'rest_api_init',
			static function (): void {
				Files\FilesApi::register();
				Images\ImagesApi::register();
				SiteApi::register();
			}
		);
	}
}
