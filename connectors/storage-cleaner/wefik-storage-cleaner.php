<?php
/**
 * Plugin Name: Wefik Storage Cleaner
 * Description: Shows what fills up your hosting. Finds old backups, database copies and log files, and moves them to a trash, so you can undo it.
 * Version: 1.0.0
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Author: Wefik
 * Author URI: https://www.wefik.in
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: wefik-storage-cleaner
 *
 * @package WefikStorageCleaner
 */

declare( strict_types=1 );

namespace Wefik\StorageCleaner;

defined( 'ABSPATH' ) || exit;

const VERSION = '1.0.0';
const FILE    = __FILE__;
const CRON    = 'wefik_storage_cleaner_daily';

require_once __DIR__ . '/includes/class-scanner.php';
require_once __DIR__ . '/includes/class-trash.php';
require_once __DIR__ . '/includes/class-api.php';
require_once __DIR__ . '/includes/class-screen.php';

add_action( 'rest_api_init', [ Api::class, 'register' ] );
add_action( 'admin_menu', [ Screen::class, 'register' ] );
add_action( CRON, [ Trash::class, 'expire' ] );

register_activation_hook(
	__FILE__,
	static function (): void {
		Trash::folder( true );
		if ( ! wp_next_scheduled( CRON ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', CRON );
		}
	}
);
register_deactivation_hook(
	__FILE__,
	static function (): void {
		wp_clear_scheduled_hook( CRON );
	}
);
