<?php
/**
 * Removes the plugin's data when it is deleted, if the administrator asked for that in Settings.
 *
 * @package MimicManager
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/mimic-manager.php';

( static function (): void {
	$sites  = is_multisite() ? get_sites(
		[
			'fields' => 'ids',
			'number' => 0,
		]
	) : [ get_current_blog_id() ];
	$shared = false;
	foreach ( $sites as $site ) {
		if ( is_multisite() ) {
			switch_to_blog( (int) $site );
		}
		if ( \Wefik\MimicManager\Settings::get( 'delete_on_uninstall' ) ) {
			\Wefik\MimicManager\Installer::purge_site();
			$shared = $shared || is_main_site();
		}
		if ( is_multisite() ) {
			restore_current_blog();
		}
	}
	if ( $shared ) {
		\Wefik\MimicManager\Installer::purge_shared();
	}
} )();
