<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Images\Images;
use Wefik\MimicManager\Installer;
use Wefik\MimicManager\Seo\Seo;
use Wefik\MimicManager\Settings;
use Wefik\MimicManager\Speed\Speed;

final class SiteTest extends TestCase {

	private function image( string $name, string $type ): int {
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$upload = wp_upload_dir();
		$file   = $upload['path'] . '/' . wp_unique_filename( $upload['path'], $name );
		$image  = imagecreatetruecolor( 1200, 900 );
		for ( $i = 0; $i < 1500; $i++ ) {
			imagefilledellipse( $image, random_int( 0, 1200 ), random_int( 0, 900 ), 60, 60, random_int( 0, 0xFFFFFF ) );
		}
		for ( $i = 0; 'png' === $type && $i < 400000; $i++ ) {
			imagesetpixel( $image, random_int( 0, 1199 ), random_int( 0, 899 ), random_int( 0, 0xFFFFFF ) );
		}
		'png' === $type ? imagepng( $image, $file ) : imagejpeg( $image, $file, 95 );
		$id = wp_insert_attachment( [ 'post_mime_type' => 'png' === $type ? 'image/png' : 'image/jpeg', 'post_title' => $name ], $file );
		wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $file ) );
		return $id;
	}

	/** Audit A-06, A-15, A-16, A-17, A-22. */
	public function test_webp_life_cycle(): void {
		$jpg  = $this->image( 'mm-photo.jpg', 'jpg' );
		$png  = $this->image( 'mm-photo.png', 'png' );
		$file = get_attached_file( $jpg );
		$hash = md5_file( $file );
		$meta = get_post_meta( $jpg, Images::META, true );
		$this->assertGreaterThan( 3, $meta['files'], 'thumbnails are converted too' );
		$this->assertLessThan( $meta['original'], $meta['webp'] );
		$this->assertNotSame( "$file.webp", get_attached_file( $png ) . '.webp' );
		$this->assertSame( 'image/webp', getimagesize( "$file.webp" )['mime'] );

		$html = wp_get_attachment_image( $jpg, 'large' );
		$out  = Images::deliver( $html );
		$this->assertSame( substr_count( $html, '.jpg' ), substr_count( $out, '.jpg.webp' ), $out );
		preg_match_all( '#/uploads(/[^\s"]+\.webp)#', $out, $found );
		foreach ( $found[1] as $path ) {
			$this->assertFileExists( wp_upload_dir()['basedir'] . $path );
		}
		foreach ( [ '<img src="https://other.example/a.jpg">', '<img src="' . wp_upload_dir()['baseurl'] . '/missing.jpg">' ] as $same ) {
			$this->assertSame( $same, Images::deliver( $same ) );
		}

		$high = filesize( "$file.webp" );
		$this->ok( 'POST', '/settings', [ 'webp_quality' => 40 ] );
		$this->ok( 'POST', "/images/$jpg/convert" );
		clearstatcache();
		$this->assertLessThan( $high, filesize( "$file.webp" ), 'quality is applied' );

		$this->assertNull( $this->ok( 'POST', "/images/$jpg/remove" )['webp'] );
		$this->assertFileDoesNotExist( "$file.webp" );
		$this->assertSame( $hash, md5_file( $file ), 'the original never changes' );
		$this->assertContains( $jpg, $this->ok( 'GET', '/images/pending' )['ids'] );

		$copy = get_attached_file( $png ) . '.webp';
		$this->assertFileExists( $copy );
		wp_delete_attachment( $png, true );
		$this->assertFileDoesNotExist( $copy );
		wp_delete_attachment( $jpg, true );
	}

	public function test_webp_copy_of_a_replaced_image_is_not_used(): void {
		$id   = $this->image( 'mm-logo.jpg', 'jpg' );
		$file = get_attached_file( $id );
		$tag  = '<img src="' . wp_get_attachment_url( $id ) . '">';
		$this->assertTrue( Images::has_copy( $file ) );
		$this->assertIsArray( $this->ok( 'POST', "/images/$id/alt", [ 'alt' => 'Logo' ] )['webp'] );

		touch( $file, time() + 5 ); // As after an upload that replaces the image.
		clearstatcache();
		$this->assertSame( $tag, Images::deliver( $tag ), 'visitors get the new picture' );
		$this->assertNull( $this->ok( 'POST', "/images/$id/alt", [ 'alt' => 'Logo' ] )['webp'], 'it can be converted again' );

		touch( $file );
		$this->assertIsArray( $this->ok( 'POST', "/images/$id/convert" )['webp'] );
		wp_delete_attachment( $id, true );
	}

	public function test_alt_text_and_filters(): void {
		$id = $this->image( 'mm-alt.jpg', 'jpg' );
		$this->assertContains( $id, array_column( $this->ok( 'GET', '/images', [ 'filter' => 'no_alt', 'search' => 'mm-alt' ] )['items'], 'id' ) );
		$this->assertSame( 'A "blue" \\ sky', $this->ok( 'POST', "/images/$id/alt", [ 'alt' => 'A "blue" \\ sky<script>x</script>' ] )['alt'] );
		$this->assertNotContains( $id, array_column( $this->ok( 'GET', '/images', [ 'filter' => 'no_alt', 'search' => 'mm-alt' ] )['items'], 'id' ) );
		$this->assertSame( 404, $this->call( 'POST', '/images/1/alt', [ 'alt' => 'x' ] )->get_status() );
		wp_delete_attachment( $id, true );
	}

	/** Audit A-09. */
	public function test_speed_switches_change_the_real_page(): void {
		$this->put( 'mu-plugins/mm-assets.php', "<?php add_action( 'wp_enqueue_scripts', function () { wp_enqueue_script( 'mm-a', '/a.js', [ 'jquery' ], '1' ); wp_enqueue_script( 'mm-b', '/b.js', [], '1' ); wp_enqueue_style( 'mm-f', 'https://fonts.googleapis.com/css2?family=Inter', [], null ); } );" );
		$get = static fn() => wp_remote_retrieve_body( wp_remote_get( home_url( '/' ) ) );
		try {
			$old = $get();
			$this->assertTrue( str_contains( $old, 'jquery-migrate' ) );
			$this->assertTrue( str_contains( $old, 'wp-emoji' ) );
			$result = $this->ok( 'POST', '/speed', [ 'defer_scripts' => true, 'defer_exclude' => 'mm-b, jquery-core', 'disable_migrate' => true, 'disable_emojis' => true, 'disable_embed' => true, 'font_swap' => true, 'preconnect' => "https://cdn.example.com/x y\njavascript:alert(1)" ] );
			$new    = $get();
			$this->assertFalse( str_contains( $new, 'jquery-migrate' ) );
			$this->assertFalse( str_contains( $new, 'wp-emoji' ), 'emoji' );
			$this->assertSame( [ true, false, false ], array_map( static fn( $src ) => 1 === preg_match( "#<script(?=[^>]*\\sdefer[\\s>])[^>]*$src#", $new ), [ '/a\.js', '/b\.js', 'jquery\.min\.js' ] ) );
			$this->assertTrue( str_contains( $new, 'display=swap' ) );
			$this->assertMatchesRegularExpression( '#<link[^>]+https://cdn\.example\.com[^>]+preconnect|<link[^>]+preconnect[^>]+https://cdn\.example\.com#', $new );
			$this->assertStringNotContainsString( 'javascript:', Settings::get( 'preconnect' ) );
			$this->assertLessThan( $result['before']['blocking'], $result['after']['blocking'] );
		} finally {
			unlink( WPMU_PLUGIN_DIR . '/mm-assets.php' );
		}
	}

	public function test_speed_change_is_undone_when_the_page_fails(): void {
		$this->put( 'mu-plugins/mm-fail.php', "<?php add_action( 'template_redirect', function () { if ( ! has_action( 'wp_head', 'print_emoji_detection_script' ) ) { status_header( 500 ); exit; } } );" );
		try {
			$this->assertSame( 422, $this->call( 'POST', '/speed', [ 'disable_emojis' => true ] )->get_status() );
			$this->assertFalse( Settings::get( 'disable_emojis' ) );
		} finally {
			unlink( WPMU_PLUGIN_DIR . '/mm-fail.php' );
		}
	}

	/** Audit A-10. */
	public function test_seo_fills_gaps_and_prints_them(): void {
		$text = str_repeat( 'Fresh bread baked every morning. ', 12 );
		$id   = wp_insert_post( [ 'post_title' => 'MM Bakery', 'post_status' => 'publish', 'post_type' => 'page', 'post_content' => "<!-- wp:paragraph --><p>$text</p><!-- /wp:paragraph -->" ] );
		$list = $this->ok( 'GET', '/seo', [ 'filter' => 'missing', 'search' => 'MM Bakery' ] );
		$this->assertSame( 'native', $list['provider'] );
		$item = $list['items'][0];
		$this->assertSame( $id, $item['id'] );
		$this->assertLessThanOrEqual( 156, mb_strlen( $item['suggestion'] ) );
		$this->ok( 'POST', "/seo/$id", [ 'title' => 'Bread & "Rolls"', 'description' => 'Best <b>bread</b> "in" town' ] );
		$this->assertSame( [], $this->ok( 'GET', '/seo', [ 'filter' => 'missing', 'search' => 'MM Bakery' ] )['items'] );
		$html = wp_remote_retrieve_body( wp_remote_get( get_permalink( $id ) ) );
		$this->assertStringContainsString( '<meta name="description" content="Best bread &quot;in&quot; town" />', $html );
		$this->assertMatchesRegularExpression( '#<title>Bread (&amp;|&\#038;) (&quot;|&\#8220;)Rolls#', $html );
		wp_update_post( [ 'ID' => $id, 'post_password' => 'secret' ] );
		$this->assertStringNotContainsString( 'Best bread', wp_remote_retrieve_body( wp_remote_get( get_permalink( $id ) ) ), 'a protected page keeps its description to itself' );
		wp_update_post( [ 'ID' => $id, 'post_password' => '' ] );
		$this->ok( 'POST', '/settings', [ 'seo_output' => false ] );
		$this->assertStringNotContainsString( 'Best bread', wp_remote_retrieve_body( wp_remote_get( get_permalink( $id ) ) ) );
		wp_delete_post( $id, true );
	}

	/** Audit A-19, A-29. */
	public function test_replicator_builds_real_blocks(): void {
		$html = '<html><head><title>T</title></head><body><header><h1>Hi &amp; bye</h1></header><section class="cards-row"><div><h3>A</h3><p>One <b>bold</b> <a href="javascript:alert(1)">bad</a> <a href="https://ok.example/">ok</a></p></div><div><h3>B</h3><img src="data:x" alt="z"></div></section><ul><li>1<ul><li>1a</li></ul></li></ul><script>alert(1)</script><a class="btn" href="/go" onclick="x()">Go</a></body></html>';
		$out  = $this->ok( 'POST', '/replicator', [ 'html' => $html ] );
		foreach ( [ 'javascript:', 'onclick', 'alert', 'placehold', 'data:x' ] as $bad ) {
			$this->assertStringNotContainsString( $bad, $out['content'] );
		}
		$this->assertStringContainsString( '<strong>bold</strong>', $out['content'] );
		$this->assertStringContainsString( '<a href="https://ok.example/">ok</a>', $out['content'] );
		$this->assertSame( [ 'script' => 1 ], $out['skipped'] );
		$this->assertStringContainsString( '<img alt="z"/>', $out['content'], 'an image without an address keeps its alt text' );
		$table = $this->ok( 'POST', '/replicator', [ 'html' => '<table><thead><tr><th>Day</th><th>Opens</th></tr></thead><tbody><tr><th>Monday</th><td>8:00</td></tr></tbody></table>' ] );
		$this->assertStringContainsString( '<table><thead><tr><th>Day</th><th>Opens</th></tr></thead><tbody><tr><th>Monday</th><td>8:00</td></tr></tbody></table>', $table['content'] );
		$this->assertSame( 1, $out['made']['columns'] );
		$this->assertCount( 2, $out['sections'] );
		$part = $this->ok( 'POST', '/replicator', [ 'html' => $html, 'section' => '0' ] );
		$this->assertStringNotContainsString( 'columns', $part['content'] );
		$draft = $this->ok( 'POST', '/replicator/draft', [ 'title' => 'T', 'content' => $out['content'] ] );
		$post  = get_post( $draft['id'] );
		$this->assertSame( 'draft', $post->post_status );
		$this->assertSame( str_replace( '/>', '>', $out['content'] ), str_replace( [ ' />', '/>' ], '>', $post->post_content ) );
		wp_delete_post( $draft['id'], true );
		$this->assertSame( 400, $this->call( 'POST', '/replicator', [ 'url' => 'https://example.com/' ] )->get_status(), 'permission must be confirmed' );
		$this->assertSame( 403, $this->call( 'POST', '/replicator', [ 'url' => 'http://127.0.0.1/', 'permission' => true ] )->get_status() );
	}

	public function test_settings_are_cast_and_limited(): void {
		$saved = $this->ok( 'POST', '/settings', [ 'trash_days' => 9999, 'webp_quality' => 'x', 'webp_auto' => 'false', 'defer_scripts' => true, 'evil' => 1 ] );
		$this->assertSame( [ 365, 82, false, false ], [ $saved['trash_days'], $saved['webp_quality'], $saved['webp_auto'], $saved['defer_scripts'] ] );
		$this->assertArrayNotHasKey( 'evil', $saved );
	}

	/** Audit A-18, A-32: data from 1.0.0-rc.1 is cleaned up without losing files. */
	public function test_upgrade_from_rc1(): void {
		update_option( 'mimic_manager_version', '1.0.0-rc.1' );
		update_option( 'mimic_manager_api_secret', 'secret' );
		update_option( 'mimic_manager_file_write_mode', true );
		update_option( 'mimic_manager_delete_on_uninstall', '1' );
		$this->put( '.mimic-backups/20260101_000000-abc-a.php.bak', 'old backup' );
		add_filter( 'pre_option_mimic_manager_version', static fn() => 'old' );
		Installer::upgrade();
		remove_all_filters( 'pre_option_mimic_manager_version' );
		$this->assertFalse( get_option( 'mimic_manager_api_secret' ) );
		$this->assertFalse( get_option( 'mimic_manager_file_write_mode' ) );
		$this->assertTrue( Settings::get( 'delete_on_uninstall' ) );
		$this->assertDirectoryDoesNotExist( WP_CONTENT_DIR . '/.mimic-backups' );
		$found = glob( \Wefik\MimicManager\Files\Storage::path() . '/legacy/mimic-backups-*/*.bak' );
		$this->assertStringEqualsFile( end( $found ), 'old backup' );
		$this->assertNotFalse( wp_next_scheduled( 'mimic_manager_daily' ) );
	}
}
