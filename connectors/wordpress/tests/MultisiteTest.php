<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Files\Paths;
use Wefik\MimicManager\Settings;

/** Runs only with MULTISITE=1 scripts/plugin/test.sh php. */
final class MultisiteTest extends TestCase {

	/** Audit A-28, security review 5 and 6. */
	public function test_site_admins_cannot_touch_shared_files(): void {
		if ( ! is_multisite() ) {
			$this->assertTrue( true );
			return;
		}
		$user = get_user_by( 'login', 'mm_siteadmin' )->ID ?? wp_insert_user( [ 'user_login' => 'mm_siteadmin', 'user_pass' => 'x' ] );
		$site = get_sites( [ 'path' => '/two/', 'fields' => 'ids' ] )[0] ?? wp_insert_site( [ 'domain' => get_network()->domain, 'path' => '/two/', 'user_id' => $user ] );
		update_blog_option( $site, 'active_plugins', [ 'mm-other/mm-other.php' ] );
		$this->ok( 'POST', '/settings', [ 'trash_days' => 0 ] );

		switch_to_blog( $site );
		add_user_to_blog( $site, $user, 'administrator' );
		wp_set_current_user( $user );
		$this->assertTrue( current_user_can( 'manage_options' ) );
		$this->assertSame( 403, $this->call( 'GET', '/files' )->get_status() );
		$this->assertSame( 403, $this->call( 'POST', '/files/unlock', [ 'password' => 'x' ] )->get_status() );
		$saved = $this->ok( 'POST', '/settings', [ 'trash_days' => 1, 'crash_guard' => false, 'update_check' => false, 'webp_quality' => 50 ] );
		$this->assertSame( [ 0, true, true, 50 ], [ $saved['trash_days'], $saved['crash_guard'], $saved['update_check'], $saved['webp_quality'] ] );
		restore_current_blog();

		$this->assertSame( [ 0, 82 ], [ Settings::get( 'trash_days' ), Settings::get( 'webp_quality' ) ] );
		$this->put( 'plugins/mm-other/mm-other.php' );
		$this->assertNotSame( '', Paths::lock_reason( WP_CONTENT_DIR . '/plugins/mm-other' ), 'active on another site' );
		\Wefik\MimicManager\Files\Disk::delete( WP_CONTENT_DIR . '/plugins/mm-other' );
	}
}
