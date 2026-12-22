<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Files\Access;
use Wefik\MimicManager\Files\Backups;
use Wefik\MimicManager\Files\Disk;
use Wefik\MimicManager\Files\Paths;
use Wefik\MimicManager\Files\Storage;
use Wefik\MimicManager\Files\Trash;
use Wefik\MimicManager\Support\Problem;
use Wefik\MimicManager\Support\SafeHttp;

final class FilesTest extends TestCase {

	/** Audit A-01, A-03, A-04. */
	public function test_every_write_route_needs_the_unlock(): void {
		$this->ok( 'POST', '/settings', [ 'fileWriteMode' => true, 'unlocked' => true ] );
		$checked = 0;
		foreach ( rest_get_server()->get_routes( 'mimic-manager/v1' ) as $route => $handlers ) {
			if ( ! str_starts_with( $route, '/mimic-manager/v1/files' ) || empty( $handlers[0]['methods']['POST'] ) && empty( $handlers[1]['methods']['POST'] ) ) {
				continue;
			}
			if ( preg_match( '#/files/(un)?lock$#', $route ) ) {
				continue;
			}
			$this->refused( 'mimic_manager_locked', 'POST', substr( $route, strlen( '/mimic-manager/v1' ) ), [ 'path' => $this->dir ] );
			++$checked;
		}
		$this->assertGreaterThanOrEqual( 12, $checked );
	}

	public function test_unlock_belongs_to_one_session_and_expires(): void {
		$this->unlock();
		$this->ok( 'POST', '/files/create', [ 'path' => $this->dir, 'name' => 'a.txt' ] );
		$this->assertGreaterThan( 800, Access::seconds_left() );

		$cookie = $_COOKIE[ LOGGED_IN_COOKIE ];
		$other  = \WP_Session_Tokens::get_instance( 1 )->create( time() + 3600 );
		$_COOKIE[ LOGGED_IN_COOKIE ] = wp_generate_auth_cookie( 1, time() + 3600, 'logged_in', $other );
		$this->refused( 'mimic_manager_locked', 'POST', '/files/create', [ 'path' => $this->dir, 'name' => 'b.txt' ] );
		unset( $_COOKIE[ LOGGED_IN_COOKIE ] );
		$this->assertSame( 403, $this->call( 'POST', '/files/unlock', [ 'password' => self::PASSWORD ] )->get_status(), 'no session, no unlock' );

		$_COOKIE[ LOGGED_IN_COOKIE ] = $cookie;
		$this->ok( 'POST', '/files/lock' );
		$this->refused( 'mimic_manager_locked', 'POST', '/files/create', [ 'path' => $this->dir, 'name' => 'c.txt' ] );
	}

	public function test_wrong_passwords_are_limited(): void {
		for ( $i = 0; $i < 5; $i++ ) {
			$this->refused( 'mimic_manager_wrong_password', 'POST', '/files/unlock', [ 'password' => 'nope' ] );
		}
		$this->assertSame( 429, $this->call( 'POST', '/files/unlock', [ 'password' => self::PASSWORD ] )->get_status() );
	}

	/** Security review 2: parallel guesses must wait their turn. */
	public function test_password_attempts_cannot_run_in_parallel(): void {
		global $wpdb;
		$other = new \mysqli( strtok( DB_HOST, ':' ), DB_USER, DB_PASSWORD, DB_NAME );
		$other->query( "SELECT GET_LOCK( '{$wpdb->base_prefix}mimic_manager_fail_1', 1 )" );
		$this->assertSame( 429, $this->call( 'POST', '/files/unlock', [ 'password' => self::PASSWORD ] )->get_status() );
		$other->close();
		$this->unlock();
	}

	/** Security review 1. */
	public function test_protected_files_stay_protected_under_new_names(): void {
		foreach ( [ 'b.sql-2.gz', 'x.sql~', 'x.sql.tar.gz', 'x.sql.bak.old', 'site.key.old', 'wp-config-2.php', '.env-2', 'a.SQL_1' ] as $name ) {
			$this->assertTrue( Paths::is_protected( $name ), $name );
		}
		foreach ( [ 'db.php', 'sqlite.php', 'keyboard.js', 'mysql.php', 'a.dbx' ] as $name ) {
			$this->assertFalse( Paths::is_protected( $name ), $name );
		}
		$this->put( "$this->dir/f/b.sql.gz", 'SECRET' );
		$this->unlock();
		$this->ok( 'POST', '/files/copy', [ 'items' => [ "$this->dir/f" ], 'path' => $this->dir ] );
		$ids = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/f/b.sql.gz" ] ] )['ids'];
		$this->ok( 'POST', '/files/rename', [ 'path' => "$this->dir/f", 'name' => 'old' ] );
		$this->ok( 'POST', '/files/rename', [ 'path' => "$this->dir/f-2", 'name' => 'f' ] );
		$path = $this->ok( 'POST', '/files/trash/restore', [ 'ids' => $ids ] )['paths'][0];
		$this->refused( 'mimic_manager_protected', 'GET', '/files/content', [ 'path' => $path ] );
	}

	/** Security review 9. */
	public function test_moves_between_disks_keep_links(): void {
		$this->put( "$this->dir/a/real.txt", 'r' );
		$root = WP_CONTENT_DIR . "/$this->dir";
		symlink( 'real.txt', "$root/a/link.txt" );
		Disk::copy( "$root/a", "$root/b", true );
		$this->assertSame( 'real.txt', readlink( "$root/b/link.txt" ) );
		$this->assertSame( 1, Disk::copy( "$root/a", "$root/c" ), 'plain copies skip links' );
	}

	/** Security review 7. */
	public function test_crash_guard_covers_code_arriving_from_elsewhere(): void {
		$this->put( "$this->dir/mm-bad.php", '<?php mm_missing_function();' );
		$this->put( "$this->dir/mm-bad.txt", '<?php mm_missing_function();' );
		$this->put( 'mu-plugins/mm-bad.txt', '<?php mm_missing_function();' );
		$this->unlock();
		try {
			$this->refused( 'mimic_manager_crash', 'POST', '/files/move', [ 'items' => [ "$this->dir/mm-bad.php" ], 'path' => 'mu-plugins' ] );
			$this->refused( 'mimic_manager_crash', 'POST', '/files/copy', [ 'items' => [ "$this->dir/mm-bad.php" ], 'path' => 'mu-plugins' ] );
			$this->refused( 'mimic_manager_crash', 'POST', '/files/rename', [ 'path' => 'mu-plugins/mm-bad.txt', 'name' => 'mm-bad.php' ] );
			$this->assertFileExists( WP_CONTENT_DIR . "/$this->dir/mm-bad.php" );
			$this->assertFileDoesNotExist( WPMU_PLUGIN_DIR . '/mm-bad.php' );
			$this->assertSame( 200, wp_remote_retrieve_response_code( wp_remote_get( home_url( '/' ) ) ) );
		} finally {
			@unlink( WPMU_PLUGIN_DIR . '/mm-bad.txt' );
			@unlink( WPMU_PLUGIN_DIR . '/mm-bad.php' );
		}
	}

	/** Security review 8: a cached home page must not hide an error in wp-admin. */
	public function test_crash_guard_checks_admin_when_home_is_cached(): void {
		$this->put( 'mu-plugins/mm-cache.php', "<?php if ( ! is_admin() && isset( \$_GET['wp_scrape_key'] ) ) { add_action( 'template_redirect', function () { while ( ob_get_level() ) { ob_end_clean(); } echo 'cached'; flush(); remove_all_actions( 'shutdown' ); ob_start( function () { return ''; } ); exit; } ); }\n" );
		$file = $this->put( 'mu-plugins/mm-admin.php', "<?php // ok\n" );
		$this->unlock();
		try {
			$open = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-admin.php' ] );
			$this->refused( 'mimic_manager_crash', 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-admin.php', 'content' => "<?php add_action( 'admin_init', 'mm_nope' );\n", 'hash' => $open['hash'] ] );
			$this->assertStringEqualsFile( $file, "<?php // ok\n" );
		} finally {
			unlink( WPMU_PLUGIN_DIR . '/mm-cache.php' );
			unlink( $file );
		}
	}

	public function test_only_administrators(): void {
		$id = wp_insert_user( [ 'user_login' => 'mm_editor', 'user_pass' => 'x', 'role' => 'editor' ] );
		foreach ( [ is_int( $id ) ? $id : get_user_by( 'login', 'mm_editor' )->ID, 0 ] as $user ) {
			wp_set_current_user( $user );
			foreach ( [ '/files', '/files/content', '/files/trash', '/images', '/speed', '/seo' ] as $path ) {
				$this->assertContains( $this->call( 'GET', $path )->get_status(), [ 401, 403 ], $path );
			}
		}
	}

	/** Audit A-02, A-05, A-23, A-24. */
	public function test_paths_cannot_leave_or_reach_secrets(): void {
		foreach ( [ '../wp-config.php', 'uploads/../../wp-config.php', '..', 'uploads/./x', "uploads/a\0b", 'uploads\\..\\x', '/etc/passwd', '%2e%2e/wp-config.php' ] as $path ) {
			$this->assertGreaterThanOrEqual( 400, $this->call( 'GET', '/files/content', [ 'path' => $path ] )->get_status(), $path );
		}
		symlink( ABSPATH, WP_CONTENT_DIR . "/$this->dir/out" );
		$this->assertSame( 403, $this->call( 'GET', '/files', [ 'path' => "$this->dir/out" ] )->get_status() );
		$this->assertSame( 404, $this->call( 'GET', '/files/content', [ 'path' => "$this->dir/out/wp-config.php" ] )->get_status() );

		$this->put( "$this->dir/.htaccess" );
		$this->put( "$this->dir/dump.sql.gz" );
		$this->put( "$this->dir/.git/config" );
		$this->put( "$this->dir/safe.txt" );
		symlink( WP_CONTENT_DIR . "/$this->dir/dump.sql.gz", WP_CONTENT_DIR . "/$this->dir/alias.txt" );
		$this->unlock();
		foreach ( [ '.htaccess', 'dump.sql.gz', '.git/config', 'alias.txt' ] as $name ) {
			$this->refused( 'mimic_manager_protected', 'GET', '/files/content', [ 'path' => "$this->dir/$name" ] );
			$this->refused( 'mimic_manager_protected', 'POST', '/files/rename', [ 'path' => "$this->dir/$name", 'name' => 'x.txt' ] );
			$this->refused( 'mimic_manager_protected', 'POST', '/files/copy', [ 'items' => [ "$this->dir/$name" ], 'path' => 'uploads' ] );
		}
		foreach ( [ '.htaccess', '.user.ini', 'wp-config.php', 'WP-CONFIG.bak', 'x.sql', 'key.pem' ] as $name ) {
			$this->refused( 'mimic_manager_protected', 'POST', '/files/create', [ 'path' => $this->dir, 'name' => $name ] );
			$this->refused( 'mimic_manager_protected', 'POST', '/files/rename', [ 'path' => "$this->dir/safe.txt", 'name' => $name ] );
		}
		$this->assertFalse( Paths::is_within( '/a/wp-content-old', '/a/wp-content' ) );

		$this->put( "$this->dir/100% done.txt", 'percent' );
		$this->assertSame( 'percent', $this->ok( 'GET', '/files/content', [ 'path' => "$this->dir/100% done.txt" ] )['content'] );
	}

	public function test_backups_cannot_read_other_files(): void {
		$this->put( "$this->dir/a.txt" );
		$this->unlock();
		foreach ( [ ABSPATH . 'wp-config.php', '../../../../wp-config.php', '1', '' ] as $id ) {
			$this->assertSame( 404, $this->call( 'POST', '/files/restore-backup', [ 'path' => "$this->dir/a.txt", 'backup' => $id ] )->get_status() );
		}
	}

	/** Audit A-07. */
	public function test_core_folders_and_active_code_are_locked(): void {
		$this->unlock();
		$theme = get_stylesheet();
		foreach ( [ 'plugins', 'themes', 'uploads', 'plugins/mimic-manager', 'plugins/mimic-manager/src', "themes/$theme" ] as $path ) {
			$this->refused( 'mimic_manager_in_use', 'POST', '/files/trash', [ 'items' => [ $path ] ] );
			$this->refused( 'mimic_manager_in_use', 'POST', '/files/rename', [ 'path' => $path, 'name' => 'x' ] );
			$this->refused( 'mimic_manager_in_use', 'POST', '/files/move', [ 'items' => [ $path ], 'path' => $this->dir ] );
		}
		$this->refused( 'mimic_manager_in_use', 'POST', '/files/trash', [ 'items' => [ '' ] ] );
		$this->assertSame( 403, $this->call( 'POST', '/files/create', [ 'path' => 'plugins/mimic-manager', 'name' => 'x.txt' ] )->get_status() );
	}

	/** Audit A-08. */
	public function test_storage_is_hidden_and_denied(): void {
		$folder   = Storage::folder( 'trash' );
		$relative = Paths::relative( Storage::path() );
		$this->assertStringContainsString( 'denied', file_get_contents( Storage::path() . '/.htaccess' ) );
		$this->assertNotContains( basename( $relative ), array_column( $this->ok( 'GET', '/files', [ 'path' => 'uploads' ] )['items'], 'name' ) );
		$this->assertSame( 404, $this->call( 'GET', '/files', [ 'path' => $relative ] )->get_status() );
		$this->assertSame( 404, $this->call( 'GET', '/files', [ 'path' => "$relative/trash" ] )->get_status() );
		file_put_contents( "$folder/probe.txt", 'secret' );
		$response = wp_remote_get( content_url( "$relative/trash/probe.txt" ) );
		$this->assertSame( 403, wp_remote_retrieve_response_code( $response ) );
		unlink( "$folder/probe.txt" );
	}

	/** Audit A-21, A-25. */
	public function test_trash_restores_and_deletes_everything(): void {
		$this->put( "$this->dir/folder/deep/a.txt", 'one' );
		$target = $this->put( "$this->dir/target.txt", 'keep me' );
		symlink( $target, WP_CONTENT_DIR . "/$this->dir/link.txt" );
		$this->unlock();

		$ids = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/folder", "$this->dir/link.txt" ] ] )['ids'];
		$this->assertFileExists( $target, 'trashing a link must leave its target' );
		$this->assertFalse( is_link( WP_CONTENT_DIR . "/$this->dir/link.txt" ) );

		$this->put( "$this->dir/folder/new.txt" );
		$paths = $this->ok( 'POST', '/files/trash/restore', [ 'ids' => [ $ids[0] ] ] )['paths'];
		$this->assertSame( "$this->dir/folder-2", $paths[0], 'a taken name must not be overwritten' );
		$this->assertStringEqualsFile( WP_CONTENT_DIR . "/$this->dir/folder-2/deep/a.txt", 'one' );

		$ids  = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/folder-2" ] ] )['ids'];
		$left = $this->ok( 'POST', '/files/trash/delete', [ 'ids' => $ids ] );
		$this->assertNotContains( $ids[0], array_column( $left, 'id' ) );
		$this->assertFileDoesNotExist( Storage::path() . '/trash/' . $ids[0] );
		$this->assertSame( 404, $this->call( 'POST', '/files/trash/restore', [ 'ids' => [ '../../../x' ] ] )->get_status() );
	}

	public function test_trash_expires(): void {
		$this->put( "$this->dir/old.txt" );
		$id   = Trash::put( Paths::resolve( "$this->dir/old.txt" ) );
		$meta = Storage::path() . "/trash/$id.json";
		$data = json_decode( file_get_contents( $meta ), true );
		Trash::expire();
		$this->assertFileExists( $meta );
		file_put_contents( $meta, wp_json_encode( [ 'time' => time() - 31 * DAY_IN_SECONDS ] + $data ) );
		$this->ok( 'POST', '/settings', [ 'trash_days' => 0 ] );
		Trash::expire();
		$this->assertFileExists( $meta, '0 keeps items' );
		$this->ok( 'POST', '/settings', [ 'trash_days' => 30 ] );
		Trash::expire();
		$this->assertFileDoesNotExist( $meta );
	}

	public function test_save_checks_conflicts_and_syntax_and_keeps_backups(): void {
		$file = $this->put( "$this->dir/a.php", "<?php echo 1;\n" );
		chmod( $file, 0640 );
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => "$this->dir/a.php" ] );
		$this->refused( 'mimic_manager_syntax', 'POST', '/files/content', [ 'path' => "$this->dir/a.php", 'content' => '<?php echo (;', 'hash' => $open['hash'] ] );
		$this->assertStringEqualsFile( $file, "<?php echo 1;\n" );

		$text  = "<?php // <script> \\' \" é 日本 &amp;\n";
		$saved = $this->ok( 'POST', '/files/content', [ 'path' => "$this->dir/a.php", 'content' => $text, 'hash' => $open['hash'] ] );
		$this->assertStringEqualsFile( $file, $text );
		$this->assertSame( 0640, fileperms( $file ) & 0777 );
		$this->assertCount( 1, $saved['backups'] );
		$this->refused( 'mimic_manager_conflict', 'POST', '/files/content', [ 'path' => "$this->dir/a.php", 'content' => 'x', 'hash' => $open['hash'] ] );

		$id = $saved['backups'][0]['id'];
		$this->assertStringContainsString( '&lt;script&gt;', $this->ok( 'GET', '/files/diff', [ 'path' => "$this->dir/a.php", 'backup' => $id ] )['html'] );
		$this->ok( 'POST', '/files/rename', [ 'path' => "$this->dir/a.php", 'name' => 'b.php' ] );
		$restored = $this->ok( 'POST', '/files/restore-backup', [ 'path' => "$this->dir/b.php", 'backup' => $id ] );
		$this->assertSame( "<?php echo 1;\n", $restored['content'], 'history follows a rename' );
		$this->assertCount( 2, $restored['backups'] );
	}

	public function test_old_backups_are_dropped(): void {
		$file = $this->put( "$this->dir/n.txt" );
		$this->ok( 'POST', '/settings', [ 'backups_per_file' => 3 ] );
		for ( $i = 0; $i < 5; $i++ ) {
			file_put_contents( $file, "v$i" );
			Backups::create( $file );
		}
		$all = Backups::all( $file );
		$this->assertCount( 3, $all );
		$this->assertStringEqualsFile( Backups::locate( $file, $all[0]['id'] ), 'v4' );
	}

	public function test_binary_and_foreign_text_is_not_opened(): void {
		$this->put( "$this->dir/a.bin", "a\0b" );
		$this->put( "$this->dir/latin.txt", "caf\xe9" );
		$this->refused( 'mimic_manager_binary', 'GET', '/files/content', [ 'path' => "$this->dir/a.bin" ] );
		$this->refused( 'mimic_manager_binary', 'GET', '/files/content', [ 'path' => "$this->dir/latin.txt" ] );
	}

	public function test_crash_guard_puts_the_old_version_back(): void {
		$file = $this->put( 'mu-plugins/mm-guard.php', "<?php // fine\n" );
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php' ] );
		try {
			$good = $this->ok( 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php', 'content' => "<?php // still fine\n", 'hash' => $open['hash'] ] );
			$this->assertSame( 'passed', $good['guard'], 'the loopback request must work in this environment' );
			$this->refused( 'mimic_manager_crash', 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php', 'content' => "<?php mm_missing_function();\n", 'hash' => $good['hash'] ] );
			$this->assertStringEqualsFile( $file, "<?php // still fine\n" );
			$this->assertSame( 200, wp_remote_retrieve_response_code( wp_remote_get( home_url( '/' ) ) ) );

			// Trashing a file that other code needs is undone as well.
			$this->put( 'mu-plugins/mm-lib.php', "<?php function mm_lib() {}\n" );
			file_put_contents( $file, "<?php add_action( 'init', 'mm_lib' );\n" );
			$this->refused( 'mimic_manager_crash', 'POST', '/files/trash', [ 'items' => [ 'mu-plugins/mm-lib.php' ] ] );
			$this->assertFileExists( WPMU_PLUGIN_DIR . '/mm-lib.php' );

			// A site that is already broken can be repaired in steps.
			file_put_contents( $file, "<?php mm_missing_one(); mm_missing_two();\n" );
			$broken = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php' ] );
			$half   = $this->ok( 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php', 'content' => "<?php mm_missing_two();\n", 'hash' => $broken['hash'] ] );
			$this->assertSame( 'already_broken', $half['guard'] );
			$fixed = $this->ok( 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php', 'content' => "<?php // repaired\n", 'hash' => $half['hash'] ] );
			$this->assertSame( 'passed', $fixed['guard'] );
		} finally {
			unlink( $file );
			@unlink( WPMU_PLUGIN_DIR . '/mm-lib.php' );
		}
	}

	public function test_move_copy_and_names(): void {
		$this->put( "$this->dir/a/one.txt", '1' );
		$this->put( "$this->dir/b/one.txt", '2' );
		$this->put( "$this->dir/a/two.txt" );
		$this->unlock();
		$this->refused( 'mimic_manager_exists', 'POST', '/files/move', [ 'items' => [ "$this->dir/a/two.txt", "$this->dir/a/one.txt" ], 'path' => "$this->dir/b" ] );
		$this->assertFileExists( WP_CONTENT_DIR . "/$this->dir/a/two.txt", 'a refused move must move nothing' );
		$this->ok( 'POST', '/files/copy', [ 'items' => [ "$this->dir/a/one.txt" ], 'path' => "$this->dir/b" ] );
		$this->assertStringEqualsFile( WP_CONTENT_DIR . "/$this->dir/b/one-2.txt", '1' );
		$this->ok( 'POST', '/files/move', [ 'items' => [ "$this->dir/a" ], 'path' => "$this->dir/b" ] );
		$this->assertFileExists( WP_CONTENT_DIR . "/$this->dir/b/a/two.txt" );
		$this->assertSame( 400, $this->call( 'POST', '/files/move', [ 'items' => [ "$this->dir/b" ], 'path' => "$this->dir/b/a" ] )->get_status() );
		$this->assertSame( 400, $this->call( 'POST', '/files/copy', [ 'items' => [ "$this->dir/b" ], 'path' => "$this->dir/b/a" ] )->get_status() );
		foreach ( [ '', '..', 'a/b', 'a\\b', "a\nb", 'a?' ] as $name ) {
			$this->assertGreaterThanOrEqual( 400, $this->call( 'POST', '/files/create', [ 'path' => $this->dir, 'name' => $name ] )->get_status() );
		}
		$this->ok( 'POST', '/files/create', [ 'path' => $this->dir, 'name' => 'Größe 1 (new).txt' ] );
		$this->refused( 'mimic_manager_exists', 'POST', '/files/create', [ 'path' => $this->dir, 'name' => 'Größe 1 (new).txt' ] );
	}

	public function test_permissions(): void {
		$file = $this->put( "$this->dir/a.txt" );
		$this->unlock();
		$this->ok( 'POST', '/files/chmod', [ 'path' => "$this->dir/a.txt", 'mode' => '640' ] );
		clearstatcache();
		$this->assertSame( 0640, fileperms( $file ) & 0777 );
		foreach ( [ '666', '777', '000', '444', '9', 'abc', '4755' ] as $mode ) {
			$this->assertSame( 400, $this->call( 'POST', '/files/chmod', [ 'path' => "$this->dir/a.txt", 'mode' => $mode ] )->get_status(), $mode );
		}
	}

	public function test_zip_round_trip_leaves_secrets_out(): void {
		$this->put( "$this->dir/src/a.txt", 'A' );
		$this->put( "$this->dir/src/sub/b.txt", 'B' );
		$this->put( "$this->dir/src/.env", 'SECRET' );
		$this->unlock();
		$zip = $this->ok( 'POST', '/files/compress', [ 'items' => [ "$this->dir/src" ], 'path' => $this->dir, 'name' => 'out' ] );
		$this->assertSame( [ 'out.zip', 1 ], [ $zip['name'], $zip['skipped'] ] );
		$out = $this->ok( 'POST', '/files/extract', [ 'path' => $zip['path'] ] );
		$this->assertSame( [ 'out', 2 ], [ $out['name'], $out['count'] ] );
		$this->assertStringEqualsFile( WP_CONTENT_DIR . "/$this->dir/out/src/sub/b.txt", 'B' );
		$this->assertFileDoesNotExist( WP_CONTENT_DIR . "/$this->dir/out/src/.env" );
	}

	public function test_unsafe_archives_leave_nothing_behind(): void {
		foreach ( [ '../evil.php', '/abs.php', 'a/../../b', '..\\evil.php' ] as $entry ) {
			$zip = new \ZipArchive();
			$zip->open( WP_CONTENT_DIR . "/$this->dir/bad.zip", \ZipArchive::CREATE | \ZipArchive::OVERWRITE );
			$zip->addFromString( 'fine.txt', 'x' );
			$zip->addFromString( $entry, 'x' );
			$zip->close();
			$this->unlock();
			$this->refused( 'mimic_manager_unsafe_archive', 'POST', '/files/extract', [ 'path' => "$this->dir/bad.zip" ] );
			$this->assertSame( [ 'bad.zip' ], Disk::children( WP_CONTENT_DIR . "/$this->dir" ), $entry );
		}
		$this->put( "$this->dir/fake.zip", 'not a zip' );
		$this->assertSame( 400, $this->call( 'POST', '/files/extract', [ 'path' => "$this->dir/fake.zip" ] )->get_status() );
	}

	public function test_search_and_details(): void {
		$this->put( "$this->dir/Needle.txt", "one\ntwo hidden words\n" );
		$this->put( "$this->dir/sub/other.txt", 'nothing' );
		$this->put( "$this->dir/.secret", 'hidden words' );
		$names = $this->ok( 'GET', '/files/search', [ 'path' => $this->dir, 'query' => 'needle' ] )['results'];
		$this->assertSame( [ 'Needle.txt' ], array_column( $names, 'name' ) );
		$inside = $this->ok( 'GET', '/files/search', [ 'path' => $this->dir, 'query' => 'HIDDEN', 'contents' => '1' ] )['results'];
		$this->assertSame( [ [ 'Needle.txt', 2 ] ], array_map( static fn( $r ) => [ $r['name'], $r['line'] ], $inside ) );
		$details = $this->ok( 'GET', '/files/details', [ 'path' => $this->dir ] );
		$this->assertSame( [ 3, 1 ], [ $details['files'], $details['folders'] ] );
	}

	public function test_usage_counts_and_flags_leftovers(): void {
		$this->put( "$this->dir/dump.sql", str_repeat( 'x', 1000 ) );
		$this->put( "$this->dir/backup.zip", str_repeat( 'x', 2 * MB_IN_BYTES ) );
		$this->put( "$this->dir/small.zip" );
		$report = $this->ok( 'GET', '/files/usage' );
		$found  = array_column( $report['review'], 'reason', 'path' );
		$this->assertSame( [ 'database', 'archive' ], [ $found[ "$this->dir/dump.sql" ], $found[ "$this->dir/backup.zip" ] ] );
		$this->assertArrayNotHasKey( "$this->dir/small.zip", $found );
		$this->assertContains( "$this->dir/backup.zip", array_column( $report['largest'], 'path' ) );
		$this->assertSame( $report['total'], array_sum( array_column( $report['areas'], 'size' ) ) );
		$this->assertFalse( $report['partial'] );
		foreach ( array_merge( $report['review'], $report['largest'] ) as $item ) {
			$this->assertStringNotContainsString( basename( Storage::path() ), $item['path'] );
		}
	}

	/** Audit A-26. */
	public function test_private_addresses_are_refused(): void {
		foreach ( [ '127.0.0.1', '10.1.2.3', '169.254.169.254', '172.16.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '224.0.0.1', '192.0.0.192', '198.18.0.1', '168.63.129.16', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1' ] as $ip ) {
			$this->assertFalse( SafeHttp::is_public( $ip ), $ip );
		}
		$this->assertTrue( SafeHttp::is_public( '1.1.1.1' ) );
		$this->assertTrue( SafeHttp::is_public( '2606:4700:4700::1111' ) );
		foreach ( [ 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/', 'http://0x7f.1/', 'http://2130706433/', 'ftp://example.com/', 'http://user:pass@example.com/', 'http://example.com:22/', 'file:///etc/passwd', 'x' ] as $url ) {
			try {
				SafeHttp::public_address( $url );
				$this->fail( "$url was allowed" );
			} catch ( Problem $e ) {
				$this->addToAssertionCount( 1 );
			}
		}
	}
}
