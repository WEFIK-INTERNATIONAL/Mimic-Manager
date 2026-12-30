<?php
/**
 * Plugin Name: Mimic Manager
 * Plugin URI: https://mimicmanager.wefik.world
 * Update URI: https://mimicmanager.wefik.world
 * Description: A file manager built to keep your site safe: password-locked editing, trash, automatic backups and PHP saves that undo themselves if they break the site. Also converts images to WebP, trims front-end bloat and fills SEO gaps.
 * Version: 1.3.0
 * Requires at least: 6.4
 * Requires PHP: 8.0
 * Author: Wefik
 * Author URI: https://www.wefik.in
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: mimic-manager
 * Domain Path: /languages
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

defined( 'ABSPATH' ) || exit;

define( 'MIMIC_MANAGER_FILE', __FILE__ );
define( 'MIMIC_MANAGER_DIR', __DIR__ );

require_once __DIR__ . '/includes/Brand.php';

spl_autoload_register(
	static function ( string $class_name ): void {
		if ( str_starts_with( $class_name, __NAMESPACE__ . '\\' ) ) {
			$file = __DIR__ . '/src/' . str_replace( '\\', '/', substr( $class_name, strlen( __NAMESPACE__ ) + 1 ) ) . '.php';
			if ( is_file( $file ) ) {
				require_once $file;
			}
		}
	}
);

register_activation_hook( __FILE__, [ Installer::class, 'activate' ] );
register_deactivation_hook( __FILE__, [ Installer::class, 'deactivate' ] );
add_action( 'plugins_loaded', [ Plugin::class, 'boot' ] );
