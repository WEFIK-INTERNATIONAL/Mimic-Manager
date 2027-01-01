<?php

use Wefik\MimicStorage\Scanner;
use Wefik\MimicStorage\Trash;

final class StorageTest extends \PHPUnit\Framework\TestCase {

	private const MB = 1048576;

	/** Files and folders to remove again. */
	private array $made = [];

	/** Attachments to remove again. */
	private array $attached = [];

	protected function setUp(): void {
		wp_set_current_user( 1 );
		if ( is_multisite() ) {
			grant_super_admin( 1 );
		}
	}

	protected function tearDown(): void {
		wp_set_current_user( 1 );
		foreach ( $this->attached as $id ) {
			wp_delete_attachment( $id, true );
		}
		foreach ( Trash::all() as $item ) {
			Trash::delete( $item['id'] );
		}
		foreach ( array_reverse( $this->made ) as $path ) {
			is_dir( $path ) && ! is_link( $path ) ? @rmdir( $path ) : @unlink( $path );
		}
	}

	/** Creates a file below wp-content. */
	private function put( string $path, int $bytes = 10, string $age = '-400 days' ): string {
		$file = WP_CONTENT_DIR . "/$path";
		for ( $folder = dirname( $file ), $new = []; ! is_dir( $folder ); $folder = dirname( $folder ) ) {
			array_unshift( $new, $folder );
		}
		wp_mkdir_p( dirname( $file ) );
		$this->made = array_merge( $this->made, $new, [ $file ] );
		file_put_contents( $file, str_repeat( 'x', $bytes ) );
		touch( $file, strtotime( $age ) );
		return $file;
	}

	/** Names of all notes in the database, also of files that are gone. */
	private function notes(): array {
		global $wpdb;
		return $wpdb->get_col( is_multisite() ? "SELECT meta_key FROM $wpdb->sitemeta WHERE meta_key LIKE 'mimic_storage_file_%'" : "SELECT option_name FROM $wpdb->options WHERE option_name LIKE 'mimic_storage_file_%'" );
	}

	/** Calls a route through the REST server, permission checks included. */
	private function call( string $method, string $route, array $data = [] ): \WP_REST_Response {
		$request = new \WP_REST_Request( $method, '/mimic-storage/v1' . $route );
		$request->set_body_params( $data );
		return rest_do_request( $request );
	}

	private function ok( string $method, string $route, array $data = [] ) {
		$response = $this->call( $method, $route, $data );
		$this->assertSame( 200, $response->get_status(), "$method $route: " . wp_json_encode( $response->get_data() ) );
		return $response->get_data();
	}

	/** @dataProvider names */
	public function test_what_counts_as_a_leftover( string $expected, string $path, int $size = 5 * self::MB ): void {
		$this->assertSame( $expected, Scanner::kind( $path, $size ), $path );
	}

	public function names(): array {
		return [
			[ 'database', 'uploads/site.sql', 10 ],
			[ 'database', 'old/Site.SQL.gz', 10 ],
			[ 'database', 'uploads/db.sql.zip', 10 ],
			[ 'log', 'debug.log', 10 ],
			[ 'log', 'plugins/shop/error_log', 10 ],
			[ 'log', 'uploads/import.log' ],
			[ '', 'uploads/import.log', 1000 ],
			[ 'backup', 'updraft/backup_2025-03-03-uploads.zip' ],
			[ 'backup', 'ai1wm-backups/site.wpress' ],
			[ 'backup', 'ebwp-backups/site.ebwp' ],
			[ 'backup', 'uploads/wp-staging/backups/site.wpstg' ],
			[ 'backup', 'uploads/wp-staging/backups/site.wpstg.2' ],
			[ 'backup', 'uploads/sites/3/backwpup/a1b2c3/backups/site.tar.gz' ],
			[ 'backup', 'site-copy.zip' ],
			[ 'backup', 'uploads/old-site.tar.gz' ],
			[ 'backup', 'uploads/2019/05/shop_backup.zip' ],
			[ 'backup', 'uploads/Backups/monday.zip' ],
			[ 'backup', 'uploads/sites/3/2019/05/site_old.zip' ],
			[ '', 'uploads/old-site.tar.gz', 1000 ],
			// In uploads, an archive can be a product or something a visitor has sent.
			[ '', 'uploads/2026/01/brochure.zip' ],
			[ '', 'uploads/2026/01/gold-member.zip' ],
			[ '', 'uploads/some-form-plugin/42/old-site-backup.zip' ],
			[ '', 'uploads/sites/3/some-shop/2026/backup-theme.zip' ],
			[ '', 'uploads/woocommerce_uploads/2026/01/backup-theme.zip' ],
			[ '', 'uploads/sites/3/woocommerce_uploads/2026/01/backup-theme.zip' ],
			[ '', 'uploads/edd/2026/01/old-theme.zip' ],
			[ '', 'uploads/gravity_forms/1-a1b2/2026/01/old-site.zip' ],
			[ '', 'uploads/wc-logs/payments-2026-01-01.log' ],
			// Code and what belongs to it is never offered.
			[ '', 'plugins/shop/install.sql' ],
			[ '', 'plugins/shop/data.zip' ],
			[ '', 'themes/shop/demo.zip' ],
			[ '', 'mu-plugins/data.tar.gz' ],
			[ '', 'languages/de_DE.zip' ],
			// Old networks keep the media files of their sites here.
			[ '', 'blogs.dir/2/files/2012/01/old-site.zip' ],
			[ '', 'uploads/photo.jpg' ],
			[ '', 'uploads/evil.php' ],
			[ '', 'uploads/evil.zip.php' ],
			[ '', 'uploads/site.sql.php' ],
			[ '', 'db.php' ],
			[ '', 'uploads/.htaccess' ],
			[ '', 'uploads/mysql-guide.pdf' ],
			[ '', 'uploads/catalog' ],
		];
	}

	public function test_the_makers_of_backups_are_known_by_their_folders(): void {
		$makers = [
			'updraft/backup_a-db.gz'                                 => 'UpdraftPlus',
			'ai1wm-backups/a.wpress'                                 => 'All-in-One WP Migration',
			'duplicator-backups/a_archive.zip'                       => 'Duplicator',
			'uploads/backwpup/a1b2c3/backups/a.zip'                  => 'BackWPup',
			'uploads/backwpup-a1b2c3-backups/a.zip'                  => 'BackWPup',
			'wpvividbackups/a.zip'                                   => 'WPvivid',
			'backup-migration/backups/a.zip'                         => 'Backup Migration',
			'uploads/wp-staging/backups/a.wpstg'                     => 'WP STAGING',
			'ebwp-backups/a.ebwp'                                    => 'Everest Backup',
			'boldgrid_backup_x1y2/a.zip'                             => 'Total Upkeep',
			'backuply/a.tar.gz'                                      => 'Backuply',
			'uploads/wp-migrate-db/a.sql'                            => 'WP Migrate',
			'backupwordpress-0123456789-backups/a.zip'               => 'BackUpWordPress',
			'updraft-copy/a.zip'                                     => '',
			'uploads/updraft-old/a.zip'                              => '',
		];
		foreach ( array_keys( $makers ) as $path ) {
			$this->put( $path, 2 * self::MB );
		}
		$found = array_column( $this->ok( 'GET', '/report' )['leftovers'], 'maker', 'path' );
		foreach ( $makers as $path => $maker ) {
			$this->assertSame( $maker, $found[ $path ] ?? '(not found)', $path );
		}
	}

	public function test_the_report_measures_and_finds(): void {
		$before = $this->ok( 'GET', '/report' );
		$this->put( 'uploads/2001/old-site.zip', 3 * self::MB );
		$this->put( 'uploads/2001/site.sql', 2000 );
		$this->put( 'uploads/2001/film.mp4', 4 * self::MB );
		$this->put( 'plugins/mms-test/install.sql', 500 );
		$after = $this->ok( 'GET', '/report' );

		$this->assertSame( 7 * self::MB + 2500, $after['total'] - $before['total'] );
		$this->assertSame( 4, $after['files'] - $before['files'] );
		$this->assertFalse( $after['partial'] );

		$found = array_column( $after['leftovers'], null, 'path' );
		$this->assertSame( 'backup', $found['uploads/2001/old-site.zip']['kind'] );
		$this->assertSame( 3 * self::MB, $found['uploads/2001/old-site.zip']['size'] );
		$this->assertEqualsWithDelta( strtotime( '-400 days' ), $found['uploads/2001/old-site.zip']['time'], 5 );
		$this->assertSame( 'database', $found['uploads/2001/site.sql']['kind'] );
		$this->assertArrayNotHasKey( 'plugins/mms-test/install.sql', $found );
		$this->assertSame( $found, array_column( $after['leftovers'], null, 'path' ) );

		$large = array_column( $after['largest'], 'size', 'path' );
		$this->assertSame( 4 * self::MB, $large['uploads/2001/film.mp4'] );
		$this->assertArrayNotHasKey( 'uploads/2001/old-site.zip', $large, 'listed once, not twice' );

		$areas = array_column( $after['areas'], 'size', 'path' );
		$this->assertSame( $after['total'], array_sum( $areas ), 'the areas add up to the total' );
		$this->assertSame( 7 * self::MB + 2000, array_column( $after['folders'], 'size', 'path' )['uploads/2001'] );

		$this->put( 'updraft/backup_a.zip', 2 * self::MB );
		$this->put( 'uploads/mms-small/note.txt', 5000 );
		$after = $this->ok( 'GET', '/report' );
		$this->assertSame( 2 * self::MB, array_column( $after['folders'], 'size', 'path' )['updraft'], 'files directly in a folder count' );
		$this->assertGreaterThanOrEqual( self::MB, min( array_column( array_merge( $after['folders'], $after['largest'] ), 'size' ) ), 'small things only distract' );
	}

	public function test_the_largest_leftovers_come_first_and_none_is_forgotten(): void {
		for ( $i = 1; $i <= 60; $i++ ) {
			$this->put( "uploads/2001/a-$i.sql", $i );
		}
		$this->put( 'uploads/2001/z-backup.zip', 2 * self::MB );
		$sizes = array_column( $this->ok( 'GET', '/report' )['leftovers'], 'size' );
		$this->assertSame( 2 * self::MB, max( $sizes ) );
		$sorted = $sizes;
		rsort( $sorted );
		$this->assertSame( $sorted, $sizes );
	}

	public function test_links_are_not_followed(): void {
		$this->put( 'uploads/2001/real.txt', 100 );
		$this->made[] = $link = WP_CONTENT_DIR . '/uploads/2001/old.zip';
		symlink( '/etc', $link );
		$before = $this->ok( 'GET', '/report' );
		unlink( $link );
		$this->assertSame( $before['files'], $this->ok( 'GET', '/report' )['files'] );
	}

	public function test_moving_to_the_trash_and_back_changes_nothing(): void {
		$file   = $this->put( 'uploads/2001/site.sql', 3000 );
		$hash   = md5_file( $file );
		$time   = filemtime( $file );
		$before = $this->ok( 'GET', '/report' );
		$item = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/site.sql' ] );
		$this->assertFileDoesNotExist( $file );

		[ $listed ] = $this->ok( 'GET', '/trash' );
		$this->assertSame( $item['id'], $listed['id'] );
		$this->assertSame( [ 'uploads/2001/site.sql', 3000 ], [ $listed['path'], $listed['size'] ] );
		$moved = $this->ok( 'GET', '/report' );
		$this->assertSame( [ $before['total'], $before['files'] ], [ $moved['total'], $moved['files'] ], 'the space is not free yet' );
		$this->assertSame( 3000, array_column( $moved['areas'], 'size', 'path' )[':trash'] );
		$this->assertNotContains( 'uploads/2001/site.sql', array_column( $this->ok( 'GET', '/report' )['leftovers'], 'path' ) );

		$this->assertSame( 'uploads/2001/site.sql', $this->ok( 'POST', "/trash/$item[id]" )['path'] );
		$this->assertSame( [ $hash, $time ], [ md5_file( $file ), filemtime( $file ) ] );
		$this->assertSame( [], $this->ok( 'GET', '/trash' ) );
	}

	public function test_restoring_never_overwrites_and_makes_the_folder_again(): void {
		$file = $this->put( 'uploads/2001/site.sql', 30 );
		$id   = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/site.sql' ] )['id'];
		$this->put( 'uploads/2001/site.sql', 7 );
		$back = $this->ok( 'POST', "/trash/$id" )['path'];
		$this->assertNotSame( 'uploads/2001/site.sql', $back );
		$this->made[] = WP_CONTENT_DIR . "/$back";
		$this->assertSame( [ 7, 30 ], [ filesize( $file ), filesize( WP_CONTENT_DIR . "/$back" ) ] );

		$this->put( 'uploads/2001/deep/er/old.sql', 9 );
		$id = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/deep/er/old.sql' ] )['id'];
		rmdir( WP_CONTENT_DIR . '/uploads/2001/deep/er' );
		rmdir( WP_CONTENT_DIR . '/uploads/2001/deep' );
		$this->ok( 'POST', "/trash/$id" );
		$this->assertFileExists( WP_CONTENT_DIR . '/uploads/2001/deep/er/old.sql' );
	}

	public function test_nothing_else_can_be_moved(): void {
		$this->put( 'uploads/2001/photo.jpg', 2 * self::MB );
		$this->put( 'uploads/2001/code.php' );
		$this->put( 'uploads/2001/old-folder.zip/inside.txt' );
		$this->put( 'plugins/mms-test/install.sql' );
		$this->put( 'uploads/2001/old-small.zip', 1000 );
		$outside      = ABSPATH . 'mms-outside.sql';
		$this->made[] = $outside;
		file_put_contents( $outside, 'secret' );
		$this->made[] = $link = WP_CONTENT_DIR . '/uploads/2001/link.sql';
		symlink( $outside, $link );
		$this->made[] = $door = WP_CONTENT_DIR . '/uploads/2001/door';
		symlink( ABSPATH, $door );
		foreach ( [
			'', '/', '.', '..', 'uploads', 'plugins', 'index.php', 'nothing.sql',
			'uploads/2001/photo.jpg', 'uploads/2001/code.php', 'uploads/2001/old-folder.zip', 'uploads/2001/old-small.zip', 'plugins/mms-test/install.sql', 'plugins/mimic-manager/mimic-manager.php',
			'../mms-outside.sql', 'uploads/../../mms-outside.sql', $outside, 'uploads/2001/link.sql', 'uploads/2001/door/mms-outside.sql', "uploads/2001/code.php\0.sql", 'uploads\\2001\\old.sql', 'file://' . $outside, 'php://filter/resource=x.sql',
		] as $path ) {
			$response = $this->call( 'POST', '/trash', [ 'path' => $path ] );
			$this->assertContains( $response->get_status(), [ 400, 403, 404 ], $path . ' → ' . wp_json_encode( $response->get_data() ) );
		}
		$this->assertSame( [], $this->ok( 'GET', '/trash' ) );
		$this->assertStringEqualsFile( $outside, 'secret' );
		$this->assertTrue( is_link( $link ) );
	}

	public function test_files_of_the_media_library_are_left_alone(): void {
		$file = $this->put( 'uploads/2001/old-product.zip', 2 * self::MB );
		$this->attached[] = $id = wp_insert_attachment( [ 'post_title' => 'Product', 'post_mime_type' => 'application/zip' ], $file );
		$report = $this->ok( 'GET', '/report' );
		$this->assertNotContains( 'uploads/2001/old-product.zip', array_column( $report['leftovers'], 'path' ) );
		$this->assertStringContainsString( (string) $id, array_column( $report['largest'], 'media', 'path' )['uploads/2001/old-product.zip'] );
		$this->assertSame( 403, $this->call( 'POST', '/trash', [ 'path' => 'uploads/2001/old-product.zip' ] )->get_status() );
		$this->assertFileExists( $file );
	}

	public function test_a_backup_in_the_making_is_left_alone(): void {
		$this->put( 'updraft/backup_new-uploads.zip', 2 * self::MB, '-5 minutes' );
		$this->put( 'uploads/2001/new.sql', 100, '-5 minutes' );
		$this->put( 'uploads/2001/error_log', 100, 'now' );
		$found = array_column( $this->ok( 'GET', '/report' )['leftovers'], 'path' );
		$this->assertNotContains( 'updraft/backup_new-uploads.zip', $found );
		$this->assertNotContains( 'uploads/2001/new.sql', $found );
		$this->assertContains( 'uploads/2001/error_log', $found, 'a log is always new' );
		$this->assertSame( 409, $this->call( 'POST', '/trash', [ 'path' => 'updraft/backup_new-uploads.zip' ] )->get_status() );
		$this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/error_log' ] );
	}

	public function test_the_newest_backup_of_a_plugin_is_marked(): void {
		foreach ( [ 'a-uploads' => '-300 days', 'b-uploads' => '-20 days', 'b-plugins' => '-20 days' ] as $name => $age ) {
			$this->put( "updraft/backup_$name.zip", 2 * self::MB, $age );
		}
		$this->put( 'site-copy.zip', 2 * self::MB, '-10 days' );
		$found = array_column( $this->ok( 'GET', '/report' )['leftovers'], null, 'path' );
		$this->assertSame( [ false, true, true, false ], array_map(
			static function ( $path ) use ( $found ) {
				return $found[ $path ]['newest'];
			},
			[ 'updraft/backup_a-uploads.zip', 'updraft/backup_b-uploads.zip', 'updraft/backup_b-plugins.zip', 'site-copy.zip' ]
		) );
		$this->assertSame( [ 'UpdraftPlus', '' ], [ $found['updraft/backup_a-uploads.zip']['maker'], $found['site-copy.zip']['maker'] ] );
	}

	public function test_only_administrators_may_look_or_change(): void {
		$this->put( 'uploads/2001/site.sql' );
		$id     = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/site.sql' ] )['id'];
		$editor = wp_insert_user( [ 'user_login' => 'mms-' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'editor' ] );
		foreach ( [ 0, $editor ] as $user ) {
			wp_set_current_user( $user );
			foreach ( [ [ 'GET', '/report' ], [ 'GET', '/trash' ], [ 'POST', '/trash' ], [ 'POST', "/trash/$id" ], [ 'DELETE', "/trash/$id" ] ] as [ $method, $route ] ) {
				$this->assertSame( $user ? 403 : 401, $this->call( $method, $route, [ 'path' => 'uploads/2001/site.sql' ] )->get_status(), "$user $method $route" );
			}
		}
		wp_set_current_user( 1 );
		$this->assertCount( 1, $this->ok( 'GET', '/trash' ) );
		require_once ABSPATH . 'wp-admin/includes/user.php';
		wp_delete_user( $editor );
	}

	public function test_deleting_for_good(): void {
		$this->put( 'uploads/2001/site.sql' );
		$id = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/site.sql' ] )['id'];
		$this->ok( 'DELETE', "/trash/$id" );
		$this->assertSame( [], glob( Trash::folder() . '/' . $id . '*' ) );
		$this->assertFalse( get_site_option( "mimic_storage_file_$id" ) );
		$this->assertSame( 404, $this->call( 'DELETE', "/trash/$id" )->get_status() );
		$this->assertSame( 404, $this->call( 'POST', "/trash/$id" )->get_status() );
	}

	public function test_old_items_expire_and_new_ones_stay(): void {
		$this->put( 'uploads/2001/a.sql' );
		$this->put( 'uploads/2001/b.sql' );
		$old  = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/a.sql' ] )['id'];
		$new  = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/b.sql' ] )['id'];
		$note = "mimic_storage_file_$old";
		update_site_option( $note, [ 'time' => time() - Trash::days() * DAY_IN_SECONDS - 60 ] + get_site_option( $note ) );
		$this->assertNotFalse( has_action( 'mimic_storage_daily' ) );
		do_action( 'mimic_storage_daily' );
		$this->assertSame( [ $new ], array_column( Trash::all(), 'id' ) );
		$this->assertSame( 30, Trash::days() );
	}

	public function test_the_daily_check_is_scheduled_even_without_activation(): void {
		// WordPress does not call the activation hook when somebody replaces the full edition by upload.
		wp_clear_scheduled_hook( 'mimic_storage_daily' );
		$this->put( 'uploads/site.sql' );
		$this->ok( 'POST', '/trash', [ 'path' => 'uploads/site.sql' ] );
		$this->assertNotFalse( wp_next_scheduled( 'mimic_storage_daily' ), 'after moving a file' );
		do_action( 'deactivate_mimic-manager/mimic-manager.php', false );
		$this->assertFalse( wp_next_scheduled( 'mimic_storage_daily' ), 'after switching it off' );
		do_action( 'activate_mimic-manager/mimic-manager.php', false );
		$this->assertNotFalse( wp_next_scheduled( 'mimic_storage_daily' ), 'after switching it on' );
	}

	public function test_a_changed_note_cannot_put_a_file_anywhere_else(): void {
		$this->put( 'uploads/2001/a.sql' );
		$id   = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/a.sql' ] )['id'];
		$note = "mimic_storage_file_$id";
		$data = get_site_option( $note );
		foreach ( [ 'uploads/2001/a.php', 'uploads/2001/.htaccess', 'plugins/mms-test/a.js', '../a.sql', 'uploads/../../a.sql', '', "uploads/a.php\0.sql" ] as $path ) {
			update_site_option( $note, [ 'path' => $path ] + $data );
			$this->assertContains( $this->call( 'POST', "/trash/$id" )->get_status(), [ 400, 403, 404 ], $path );
		}
		update_site_option( $note, $data );
		$this->ok( 'POST', "/trash/$id" );
	}

	public function test_an_old_database_does_not_lose_the_trash(): void {
		$file = $this->put( 'uploads/2001/site.sql', 30 );
		$id   = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/site.sql' ] )['id'];
		$here = Trash::folder();
		// A database from before the plugin was there knows neither the folder nor the note.
		delete_site_option( 'mimic_storage_folder' );
		delete_site_option( "mimic_storage_file_$id" );
		$this->assertSame( $here, Trash::folder() );
		Trash::expire();
		[ $item ] = $this->ok( 'GET', '/trash' );
		$this->assertSame( [ $id, 'uploads/site.sql', 30, '' ], [ $item['id'], $item['path'], $item['size'], $item['user'] ] );
		$this->assertEqualsWithDelta( time(), $item['time'], 60 );
		$this->assertSame( 'uploads/site.sql', $this->ok( 'POST', "/trash/$id" )['path'] );
		$this->made[] = WP_CONTENT_DIR . '/uploads/site.sql';
		$this->assertSame( 30, filesize( WP_CONTENT_DIR . '/uploads/site.sql' ) );
	}

	public function test_a_file_keeps_its_date_on_another_disk(): void {
		Trash::prepare();
		$folder = Trash::folder();
		$other  = sys_get_temp_dir() . '/mms-' . wp_rand();
		mkdir( $other );
		$this->made[] = $other;
		if ( stat( $other )['dev'] === stat( $folder )['dev'] ) {
			$this->markTestSkipped( 'Needs a second disk.' );
		}
		$file = $this->put( 'updraft/backup_a.zip', 2 * self::MB, '-300 days' );
		$time = filemtime( $file );
		rename( $folder, "$folder-away" );
		symlink( $other, $folder );
		try {
			$id = $this->ok( 'POST', '/trash', [ 'path' => 'updraft/backup_a.zip' ] )['id'];
			$this->assertFileDoesNotExist( $file );
			$this->assertSame( $time, filemtime( glob( "$other/$id-*" )[0] ) );
			$this->ok( 'POST', "/trash/$id" );
		} finally {
			unlink( $folder );
			rename( "$folder-away", $folder );
		}
		clearstatcache();
		$this->assertSame( [ $time, 2 * self::MB ], [ filemtime( $file ), filesize( $file ) ], 'or an old backup looks like the newest one' );
	}

	public function test_a_number_made_of_digits_only_works_as_well(): void {
		Trash::prepare();
		file_put_contents( Trash::folder() . '/1234567890123456-lost.sql', 'x' );
		$this->assertSame( [ '1234567890123456' ], array_column( $this->ok( 'GET', '/trash' ), 'id' ) );
		Trash::expire();
		$this->ok( 'DELETE', '/trash/1234567890123456' );
		$this->assertSame( [], Trash::all() );
	}

	public function test_very_long_and_odd_names(): void {
		foreach ( [ str_repeat( 'a', 240 ) . '.sql', "ol' \"site\"\n & caf\u{e9} 100%.sql", '-rf.sql', ' .sql' ] as $name ) {
			$file = $this->put( "uploads/2001/$name", 12 );
			$id   = $this->ok( 'POST', '/trash', [ 'path' => "uploads/2001/$name" ] )['id'];
			$this->assertFileDoesNotExist( $file );
			$this->assertSame( "uploads/2001/$name", $this->ok( 'POST', "/trash/$id" )['path'] );
			$this->assertSame( 12, filesize( $file ) );
		}
	}

	public function test_names_that_are_not_utf8_do_not_break_the_report(): void {
		$this->put( "uploads/2001/caf\xe9-backup.zip", 2 * self::MB );
		$this->assertNotFalse( wp_json_encode( $this->ok( 'GET', '/report' ) ) );
	}

	public function test_when_moving_fails_the_file_stays(): void {
		$file = $this->put( 'uploads/2001/a.sql', 50 );
		Trash::prepare();
		chmod( Trash::folder(), 0555 );
		try {
			$status = $this->call( 'POST', '/trash', [ 'path' => 'uploads/2001/a.sql' ] )->get_status();
		} finally {
			chmod( Trash::folder(), 0755 );
		}
		$this->assertSame( 500, $status );
		$this->assertSame( 50, filesize( $file ) );
		$this->assertSame( [], Trash::all() );
		$this->assertSame( [], $this->notes() );
	}

	public function test_the_trash_cannot_be_opened_from_outside(): void {
		Trash::prepare();
		$folder = Trash::folder();
		$this->assertMatchesRegularExpression( '#/mimic-storage-[a-f0-9]{32}$#', $folder );
		$this->assertStringContainsString( 'denied', file_get_contents( "$folder/.htaccess" ) );
		$this->assertFileExists( "$folder/index.php" );
	}

	public function test_missing_or_empty_protection_comes_back(): void {
		Trash::prepare();
		$folder = Trash::folder();
		// Copying a site often leaves out .htaccess. On a full disk, a new file stays empty.
		unlink( "$folder/.htaccess" );
		file_put_contents( "$folder/index.php", '' );
		$this->put( 'uploads/site.sql' );
		$item = $this->ok( 'POST', '/trash', [ 'path' => 'uploads/site.sql' ] );
		$this->assertFileExists( "$folder/.htaccess" );
		$this->assertStringContainsString( 'Require all denied', file_get_contents( "$folder/.htaccess" ) );
		$this->assertStringContainsString( 'Silence', file_get_contents( "$folder/index.php" ) );
		// Deleting makes space, so that is the next chance.
		file_put_contents( "$folder/.htaccess", '' );
		$this->ok( 'DELETE', "/trash/$item[id]" );
		clearstatcache();
		$this->assertStringContainsString( 'Require all denied', file_get_contents( "$folder/.htaccess" ) );
	}

	public function test_on_a_network_only_its_administrators_may_use_it(): void {
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Needs a network of sites.' );
		}
		$site = wp_insert_site( [ 'domain' => wp_parse_url( network_home_url(), PHP_URL_HOST ), 'path' => '/mms-' . wp_rand() . '/', 'user_id' => 1 ] );
		$user = wp_insert_user( [ 'user_login' => 'mms-' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'administrator' ] );
		wp_set_current_user( $user );
		$this->assertSame( 403, $this->call( 'GET', '/report' )->get_status(), 'an administrator of one site only' );

		wp_set_current_user( 1 );
		$path = "uploads/sites/$site/2026/old-product.zip";
		$file = $this->put( $path, 2 * self::MB );
		switch_to_blog( $site );
		$id = wp_insert_attachment( [ 'post_title' => 'Product', 'post_mime_type' => 'application/zip' ], false );
		update_post_meta( $id, '_wp_attached_file', '2026/old-product.zip' );
		restore_current_blog();
		$this->assertNotContains( $path, array_column( $this->ok( 'GET', '/report' )['leftovers'], 'path' ), 'the media library of another site counts too' );
		$this->assertSame( 403, $this->call( 'POST', '/trash', [ 'path' => $path ] )->get_status() );
		$this->assertFileExists( $file );
		wp_delete_site( $site );
	}

	public function test_uninstalling_leaves_nothing_behind(): void {
		$this->put( 'uploads/2001/a.sql' );
		$this->ok( 'POST', '/trash', [ 'path' => 'uploads/2001/a.sql' ] );
		$folder = Trash::folder();
		define( 'WP_UNINSTALL_PLUGIN', 'mimic-manager/mimic-manager.php' );
		require dirname( ( new \ReflectionClass( Trash::class ) )->getFileName(), 2 ) . '/uninstall.php';
		$this->assertDirectoryDoesNotExist( $folder );
		global $wpdb;
		$this->assertSame( [], $wpdb->get_col( is_multisite() ? "SELECT meta_key FROM $wpdb->sitemeta WHERE meta_key LIKE 'mimic_storage%'" : "SELECT option_name FROM $wpdb->options WHERE option_name LIKE 'mimic_storage%'" ) );
		$this->assertFalse( wp_next_scheduled( 'mimic_storage_daily' ) );
	}
}
