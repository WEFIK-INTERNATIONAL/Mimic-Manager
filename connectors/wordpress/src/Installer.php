<?php
/**
 * Activation, upgrades, daily cleanup and uninstall.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

use Wefik\MimicManager\Files\Disk;
use Wefik\MimicManager\Files\Storage;
use Wefik\MimicManager\Files\Trash;
use Wefik\MimicManager\Files\Uploads;
use Wefik\MimicManager\Support\Log;

defined( 'ABSPATH' ) || exit;

/**
 * Keeps stored data in step with the plugin version.
 */
final class Installer {

	private const VERSION_OPTION = 'mimic_manager_version';
	private const CRON           = 'mimic_manager_daily';

	/**
	 * Options written by 1.0.0-rc.1 that nothing uses any more.
	 */
	private const LEGACY_OPTIONS = [ 'mode', 'consent', 'delete_on_uninstall', 'api_connected', 'api_secret', 'api_url', 'safe_fixes', 'site_id', 'backend_url', 'last_paired', 'file_write_mode', 'db_version', 'options_backup', 'telemetry_optin', 'whats_new_pending', 'update_consent', 'browser_service_url' ];

	/**
	 * Hooks upgrades and cleanup.
	 */
	public static function register(): void {
		add_action( 'admin_init', [ self::class, 'upgrade' ] );
		add_action( self::CRON, [ self::class, 'clean' ] );
	}

	/**
	 * Activation.
	 */
	public static function activate(): void {
		self::upgrade();
	}

	/**
	 * Deactivation. Data stays until the plugin is deleted.
	 */
	public static function deactivate(): void {
		wp_clear_scheduled_hook( self::CRON );
	}

	/**
	 * Runs once per version and site.
	 */
	public static function upgrade(): void {
		if ( ! wp_next_scheduled( self::CRON ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::CRON );
		}
		if ( Brand::VERSION === get_option( self::VERSION_OPTION ) ) {
			return;
		}
		if ( get_option( 'mimic_manager_delete_on_uninstall' ) ) {
			Settings::update( [ 'delete_on_uninstall' => true ] );
		}
		foreach ( self::LEGACY_OPTIONS as $name ) {
			delete_option( "mimic_manager_$name" );
		}
		foreach ( [ '_mimic_manager_status', '_mimic_manager_savings_pct', '_mimic_manager_savings_bytes' ] as $key ) {
			delete_post_meta_by_key( $key );
		}
		self::adopt_legacy_files();
		update_option( self::VERSION_OPTION, Brand::VERSION );
	}

	/**
	 * Daily cleanup.
	 */
	public static function clean(): void {
		Trash::expire();
		Uploads::clean();
	}

	/**
	 * Removes this site's data. Called by uninstall.php for every site.
	 */
	public static function purge_site(): void {
		self::deactivate();
		foreach ( get_posts(
			[
				'post_type'      => 'attachment',
				'post_status'    => 'any',
				'fields'         => 'ids',
				'posts_per_page' => -1,
				'meta_key'       => Images\Images::META, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Runs once, on uninstall.
			]
		) as $id ) {
			Images\Images::remove( $id );
		}
		delete_post_meta_by_key( '_mimic_manager_seo_title' );
		delete_post_meta_by_key( '_mimic_manager_seo_desc' );
		delete_option( Settings::OPTION );
		delete_option( self::VERSION_OPTION );
	}

	/**
	 * Removes data shared by the whole install.
	 */
	public static function purge_shared(): void {
		Disk::delete( Storage::path() );
		delete_site_option( Storage::OPTION );
		delete_site_option( Log::OPTION );
		delete_site_option( Settings::SHARED_OPTION );
	}

	/**
	 * Moves the public trash and backup folders of 1.0.0-rc.1 into protected storage. Nothing is deleted.
	 */
	private static function adopt_legacy_files(): void {
		foreach ( [ '.mimic-trash', '.mimic-backups' ] as $name ) {
			$old = WP_CONTENT_DIR . '/' . $name;
			if ( is_dir( $old ) && ! is_link( $old ) ) {
				try {
					Disk::move( $old, Storage::folder( 'legacy' ) . '/' . ltrim( $name, '.' ) . '-' . time() );
				} catch ( Support\Problem $e ) {
					Log::add( 'legacy_move_failed', $name );
				}
			}
		}
	}
}
