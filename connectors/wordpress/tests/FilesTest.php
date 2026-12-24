<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Files\Access;
use Wefik\MimicManager\Files\Backups;
use Wefik\MimicManager\Files\Disk;
use Wefik\MimicManager\Files\FileManager;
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
	public function test_crash_guard_sees_errors_that_only_visitors_get(): void {
		$file = $this->put( 'mu-plugins/mm-guest.php', "<?php // ok\n" );
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-guest.php' ] );
		$code = "<?php add_action( 'template_redirect', function () { if ( %s is_user_logged_in() ) { mm_nope(); } } );\n";
		try {
			foreach ( [ '!', '' ] as $not ) {
				$this->refused( 'mimic_manager_crash', 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guest.php', 'content' => sprintf( $code, $not ), 'hash' => $open['hash'] ] );
				$this->assertStringEqualsFile( $file, "<?php // ok\n" );
			}
		} finally {
			unlink( $file );
		}
	}

	public function test_an_older_error_elsewhere_does_not_switch_the_crash_guard_off(): void {
		$widget = $this->put( 'mu-plugins/mm-widget.php', "<?php add_action( 'wp_dashboard_setup', 'mm_nope' );\n" );
		$file   = $this->put( 'mu-plugins/mm-front.php', "<?php // ok\n" );
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-front.php' ] );
		try {
			$this->refused( 'mimic_manager_crash', 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-front.php', 'content' => "<?php add_action( 'template_redirect', 'mm_nope' );\n", 'hash' => $open['hash'] ] );
			$this->assertStringEqualsFile( $file, "<?php // ok\n" );
			$saved = $this->ok( 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-front.php', 'content' => "<?php // harmless\n", 'hash' => $open['hash'] ] );
			$this->assertSame( 'already_broken', $saved['guard'] );
			$this->assertStringEqualsFile( $file, "<?php // harmless\n" );
		} finally {
			unlink( $widget );
			unlink( $file );
		}
	}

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

	/** One damaged entry must not stop the daily cleanup, and is not offered for restoring. */
	public function test_trash_skips_entries_without_a_file(): void {
		$ids = [];
		foreach ( [ 40, 35 ] as $days ) {
			$this->put( "$this->dir/$days.txt" );
			$ids[ $days ] = Trash::put( Paths::resolve( "$this->dir/$days.txt" ) );
			$meta         = Storage::path() . "/trash/$ids[$days].json";
			file_put_contents( $meta, wp_json_encode( [ 'time' => time() - $days * DAY_IN_SECONDS ] + json_decode( file_get_contents( $meta ), true ) ) );
		}
		unlink( Storage::path() . "/trash/$ids[35]" );
		$this->assertNotContains( $ids[35], array_column( $this->ok( 'GET', '/files/trash' ), 'id' ) );
		Trash::expire();
		$this->assertFileDoesNotExist( Storage::path() . "/trash/$ids[40]" );
	}

	public function test_replacing_a_file_keeps_its_permissions(): void {
		$file = $this->put( "$this->dir/private.txt", 'old' );
		chmod( $file, 0640 );
		foreach ( [ true, false ] as $replace ) {
			$temp = Storage::temp();
			file_put_contents( $temp, 'new' );
			$made = WP_CONTENT_DIR . '/' . FileManager::place( $temp, dirname( $file ), 'private.txt', $replace )['path'];
			clearstatcache();
			$this->assertStringEqualsFile( $made, 'new' );
			$this->assertSame( $replace ? 0640 : 0644, fileperms( $made ) & 0777 );
		}
	}

	public function test_any_file_can_be_restored_from_its_details(): void {
		$path = "$this->dir/photo.jpg";
		$file = $this->put( $path, "old\0picture" );
		$temp = Storage::temp();
		file_put_contents( $temp, "a new\0picture" );
		$this->unlock();
		$this->ok( 'POST', '/settings', [ 'backups_per_file' => 1 ] );
		FileManager::place( $temp, dirname( $file ), 'photo.jpg', true );
		$this->assertStringEqualsFile( $file, "a new\0picture" );

		$backups = $this->ok( 'GET', '/files/details', [ 'path' => $path ] )['backups'];
		$this->assertCount( 1, $backups );
		// Backing up the new version pushes this one out of the history while it is being restored.
		$this->ok( 'POST', '/files/restore-backup', [ 'path' => $path, 'backup' => $backups[0]['id'] ] );
		$this->assertStringEqualsFile( $file, "old\0picture" );
		$this->assertStringEqualsFile( Backups::locate( $file, Backups::all( $file )[0]['id'] ), "a new\0picture" );
		$this->assertSame( [], Disk::children( Storage::path() . '/tmp' ), 'nothing temporary stays' );
	}

	public function test_a_failed_replacement_is_never_reported_as_done(): void {
		$file = $this->put( "$this->dir/mm-same-size.txt", 'old' );
		$temp = Storage::temp();
		file_put_contents( $temp, 'new' );
		chmod( $file, 0440 );
		set_error_handler( static fn() => true, E_WARNING );
		try {
			FileManager::place( $temp, dirname( $file ), 'mm-same-size.txt', true );
			$this->fail( 'the file cannot be written, so this must not succeed' );
		} catch ( Problem $e ) {
			$this->assertSame( 500, $e->status );
			$this->assertStringEqualsFile( $file, 'old' );
		} finally {
			restore_error_handler();
			chmod( $file, 0640 );
		}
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
		$this->ok( 'POST', '/files/restore-backup', [ 'path' => "$this->dir/b.php", 'backup' => $id ] );
		$restored = $this->ok( 'GET', '/files/content', [ 'path' => "$this->dir/b.php" ] );
		$this->assertSame( "<?php echo 1;\n", $restored['content'], 'history follows a rename' );
		$this->assertCount( 2, $restored['backups'] );
	}

	public function test_history_stays_with_its_file(): void {
		$history = fn( string $path ): int => count( $this->ok( 'GET', '/files/content', [ 'path' => $path ] )['backups'] );
		$this->put( "$this->dir/site/inc/a.txt", 'one' );
		$this->put( "$this->dir/to/x.txt" );
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => "$this->dir/site/inc/a.txt" ] );
		$this->ok( 'POST', '/files/content', [ 'path' => "$this->dir/site/inc/a.txt", 'content' => 'two', 'hash' => $open['hash'] ] );

		$this->ok( 'POST', '/files/rename', [ 'path' => "$this->dir/site", 'name' => 'web' ] );
		$this->assertSame( 1, $history( "$this->dir/web/inc/a.txt" ), 'a folder around it was renamed' );
		$this->ok( 'POST', '/files/move', [ 'items' => [ "$this->dir/web" ], 'path' => "$this->dir/to" ] );
		$this->assertSame( 1, $history( "$this->dir/to/web/inc/a.txt" ), 'a folder around it was moved' );

		// A new file with the same name starts without a history. The old one keeps its own, also under another name.
		$ids = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/to/web/inc/a.txt" ] ] )['ids'];
		$this->ok( 'POST', '/files/create', [ 'path' => "$this->dir/to/web/inc", 'name' => 'a.txt' ] );
		$this->assertSame( 0, $history( "$this->dir/to/web/inc/a.txt" ) );
		$back = $this->ok( 'POST', '/files/trash/restore', [ 'ids' => $ids ] )['paths'][0];
		$this->assertSame( "$this->dir/to/web/inc/a-2.txt", $back );
		$this->assertSame( 1, $history( $back ) );

		// Deleting for good frees the space that the history takes.
		$ids = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/to" ] ] )['ids'];
		$this->assertCount( 1, Disk::children( Storage::path() . '/backups' ) );
		$this->ok( 'POST', '/files/trash/delete', [ 'ids' => $ids ] );
		$this->assertSame( [], Disk::children( Storage::path() . '/backups' ) );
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

	/** The message may only say that the site is running when that was checked. */
	public function test_items_of_one_request_change_together(): void {
		$lib    = $this->put( 'mu-plugins/mm-lib/x.php', "<?php function mm_lib() {}\n" );
		$loader = $this->put( 'mu-plugins/mm-loader.php', "<?php require __DIR__ . '/mm-lib/x.php'; mm_lib();\n" );
		$other  = $this->put( "$this->dir/other.txt" );
		$this->unlock();
		try {
			$this->refused( 'mimic_manager_crash', 'POST', '/files/trash', [ 'items' => [ "$this->dir/other.txt", 'mu-plugins/mm-lib' ] ] );
			$this->assertFileExists( $lib );
			$this->assertFileExists( $other, 'the first item comes back when the second one breaks the site' );

			// Files that need each other can only go, and come back, together.
			$both = [ 'mu-plugins/mm-lib', 'mu-plugins/mm-loader.php' ];
			foreach ( [ $both, array_reverse( $both ) ] as $items ) {
				$ids = $this->ok( 'POST', '/files/trash', [ 'items' => $items ] )['ids'];
				$this->assertFileDoesNotExist( $lib );
				$this->assertFileDoesNotExist( $loader );
				$this->assertSame( $items, $this->ok( 'POST', '/files/trash/restore', [ 'ids' => $ids ] )['paths'] );
				$this->assertFileExists( $lib );
				$this->assertFileExists( $loader );
			}
			$this->ok( 'POST', '/files/move', [ 'items' => $both, 'path' => $this->dir ] );
			$this->assertFileExists( WP_CONTENT_DIR . "/$this->dir/mm-lib/x.php" );
		} finally {
			Disk::delete( $loader );
			Disk::delete( dirname( $lib ) );
		}
	}

	public function test_moves_and_deletions_are_all_or_nothing(): void {
		$one = $this->put( "$this->dir/one/same.txt", '1' );
		$two = $this->put( "$this->dir/two/same.txt", '2' );
		$this->put( "$this->dir/to/x.txt" );
		$this->unlock();
		$this->refused( 'mimic_manager_exists', 'POST', '/files/move', [ 'items' => [ "$this->dir/one/same.txt", "$this->dir/two/same.txt" ], 'path' => "$this->dir/to" ] );
		$this->assertStringEqualsFile( $one, '1' );
		$this->assertStringEqualsFile( $two, '2' );
		$this->assertSame( 2, $this->ok( 'POST', '/files/copy', [ 'items' => [ "$this->dir/one/same.txt", "$this->dir/two/same.txt" ], 'path' => "$this->dir/to" ] )['done'] );
		$this->assertFileExists( WP_CONTENT_DIR . "/$this->dir/to/same-2.txt" );

		// Search results can hold a folder and something inside it.
		$ids = $this->ok( 'POST', '/files/trash', [ 'items' => [ "$this->dir/one/same.txt", "$this->dir/one" ] ] )['ids'];
		$this->assertCount( 1, $ids );
		$this->ok( 'POST', '/files/trash/restore', [ 'ids' => $ids ] );
		$this->assertStringEqualsFile( $one, '1' );
	}

	public function test_every_change_says_when_it_was_not_checked(): void {
		$this->put( 'mu-plugins/mm-a.php', "<?php\n" );
		$temp = Storage::temp();
		file_put_contents( $temp, "<?php\n" );
		$this->unlock();
		$cached = static fn(): array => [ 'headers' => [], 'body' => 'a cached page', 'response' => [ 'code' => 200, 'message' => 'OK' ], 'cookies' => [], 'filename' => null ];
		add_filter( 'pre_http_request', $cached );
		try {
			$guards   = [ FileManager::place( $temp, WPMU_PLUGIN_DIR, 'mm-new.php', false )['guard'] ];
			$guards[] = $this->ok( 'POST', '/files/rename', [ 'path' => 'mu-plugins/mm-a.php', 'name' => 'mm-b.php' ] )['guard'];
			$guards[] = $this->ok( 'POST', '/files/copy', [ 'items' => [ 'mu-plugins/mm-b.php' ], 'path' => 'mu-plugins' ] )['guard'];
			$trashed  = $this->ok( 'POST', '/files/trash', [ 'items' => [ 'mu-plugins/mm-b.php' ] ] );
			$guards[] = $trashed['guard'];
			$guards[] = $this->ok( 'POST', '/files/trash/restore', [ 'ids' => $trashed['ids'] ] )['guard'];
			$guards[] = $this->ok( 'POST', '/files/move', [ 'items' => [ 'mu-plugins/mm-b.php' ], 'path' => $this->dir ] )['guard'];
		} finally {
			remove_filter( 'pre_http_request', $cached );
			array_map( 'unlink', glob( WPMU_PLUGIN_DIR . '/mm-*.php' ) );
		}
		$this->assertSame( array_fill( 0, 6, 'unverified' ), $guards );
		$this->assertSame( 'not_needed', $this->ok( 'POST', '/files/rename', [ 'path' => "$this->dir/mm-b.php", 'name' => 'c.php' ] )['guard'] );
	}

	public function test_crash_message_admits_an_unfinished_check(): void {
		$file  = $this->put( 'mu-plugins/mm-guard.php', "<?php // fine\n" );
		$calls = 0;
		$fake  = static function ( $response, $args, $url ) use ( &$calls ): array {
			parse_str( (string) wp_parse_url( $url, PHP_URL_QUERY ), $query );
			$mark = 'wp_scraping_result_%s:' . $query['wp_scrape_key'];
			$body = 0 === $calls++ ? '###### ' . sprintf( $mark, 'start' ) . ' ######' . wp_json_encode( [ 'message' => 'boom' ] ) . '###### ' . sprintf( $mark, 'end' ) . ' ######' : 'a cached page';
			return [ 'headers' => [], 'body' => $body, 'response' => [ 'code' => 200, 'message' => 'OK' ], 'cookies' => [], 'filename' => null ];
		};
		$this->unlock();
		$open = $this->ok( 'GET', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php' ] );
		add_filter( 'pre_http_request', $fake, 10, 3 );
		try {
			$answer = $this->call( 'POST', '/files/content', [ 'path' => 'mu-plugins/mm-guard.php', 'content' => "<?php // new\n", 'hash' => $open['hash'] ] )->get_data();
			$this->assertStringEqualsFile( $file, "<?php // fine\n" );
		} finally {
			remove_filter( 'pre_http_request', $fake );
			unlink( $file );
		}
		$this->assertSame( 'mimic_manager_crash', $answer['code'] );
		$this->assertStringContainsString( 'open it to make sure', $answer['message'] );
		$this->assertStringNotContainsString( 'still running', $answer['message'] );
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
