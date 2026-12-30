<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Brand;
use Wefik\MimicManager\Updates;

/** The website is replaced by $this->web. Everything else is the real WordPress. */
final class UpdatesTest extends TestCase {

	private const RELEASE = 'https://mimicmanager.wefik.world/update.json';
	private const PACKAGE = 'https://mimicmanager.wefik.world/demo/mimic-manager.zip';
	private const PLUGIN  = 'mimic-manager/mimic-manager.php';

	/** Answers by address: body, or HTTP status. */
	private array $web = [];

	/** Requests to our website: address and arguments. */
	private array $asked = [];

	private string $secret;

	protected function setUp(): void {
		parent::setUp();
		$pair         = sodium_crypto_sign_keypair();
		$this->secret = sodium_crypto_sign_secretkey( $pair );
		// The real secret key is not in the repository.
		( new \ReflectionProperty( Updates::class, 'key' ) )->setValue( null, bin2hex( sodium_crypto_sign_publickey( $pair ) ) );
		add_filter( 'pre_http_request', [ $this, 'answer' ], 10, 3 );
		delete_site_transient( 'update_plugins' );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_http_request', [ $this, 'answer' ] );
		delete_site_transient( 'update_plugins' );
		parent::tearDown();
	}

	public function answer( $before, array $args, string $url ) {
		if ( str_contains( $url, 'api.wordpress.org/plugins/update-check' ) ) {
			return [ 'headers' => [], 'body' => '{"plugins":[],"translations":[],"no_update":[]}', 'response' => [ 'code' => 200, 'message' => '' ], 'cookies' => [], 'filename' => null ];
		}
		if ( ! str_contains( $url, 'wefik' ) ) {
			return new \WP_Error( 'mm_offline', $url );
		}
		$this->asked[] = [ $url, $args ];
		$body          = $this->web[ $url ] ?? 404;
		if ( is_string( $body ) && $args['stream'] ) {
			file_put_contents( $args['filename'], $body );
		}
		return [ 'headers' => [], 'body' => is_int( $body ) || $args['stream'] ? '' : $body, 'response' => [ 'code' => is_int( $body ) ? $body : 200, 'message' => '' ], 'cookies' => [], 'filename' => $args['filename'] ];
	}

	/** Puts a signed release on the website. */
	private function publish( string $version, string $zip = 'PK new version' ): array {
		$release = wp_json_encode( [ 'version' => $version, 'requires' => '6.4', 'requires_php' => '8.0', 'tested' => '7.2', 'sha256' => hash( 'sha256', $zip ), 'changelog' => "<h4>$version</h4><ul><li>Better.</li></ul>" ] );
		$file    = [ 'release' => $release, 'signature' => bin2hex( sodium_crypto_sign_detached( $release, $this->secret ) ) ];

		$this->web[ self::RELEASE ] = wp_json_encode( $file );
		$this->web[ self::PACKAGE ] = $zip;
		return $file;
	}

	/** What WordPress knows after asking for updates. */
	private function check(): object {
		delete_site_transient( 'update_plugins' );
		wp_update_plugins();
		return get_site_transient( 'update_plugins' );
	}

	public function test_wordpress_offers_a_newer_version(): void {
		$this->publish( '99.0.0' );
		$offer = $this->check()->response[ self::PLUGIN ] ?? null;
		$this->assertSame( [ '99.0.0', self::PACKAGE, 'mimic-manager', '8.0', '6.4', '7.2' ], [ $offer?->new_version, $offer?->package, $offer?->slug, $offer?->requires_php, $offer?->requires, $offer?->tested ] );
		$this->assertFileExists( str_replace( content_url(), WP_CONTENT_DIR, $offer->icons['svg'] ?? 'no picture' ), 'the picture comes from the site itself' );
	}

	/** Without an answer for the current version, WordPress does not let people switch on automatic updates. */
	public function test_the_current_version_is_known_but_not_offered(): void {
		$this->publish( Brand::VERSION );
		$known = $this->check();
		$this->assertArrayNotHasKey( self::PLUGIN, $known->response );
		$this->assertArrayHasKey( self::PLUGIN, $known->no_update );
	}

	public function test_an_older_version_is_not_offered(): void {
		$this->publish( '0.9.0' );
		$this->assertArrayNotHasKey( self::PLUGIN, $this->check()->response );
	}

	public function test_only_a_signed_release_is_offered(): void {
		$good = $this->publish( '99.0.0' );
		$bad  = [
			'changed text'       => [ 'release' => str_replace( '99.0.0', '99.0.1', $good['release'] ) ] + $good,
			'signature of other' => [ 'signature' => bin2hex( sodium_crypto_sign_detached( $good['release'], sodium_crypto_sign_secretkey( sodium_crypto_sign_keypair() ) ) ) ] + $good,
			'short signature'    => [ 'signature' => 'abcd' ] + $good,
			'odd signature'      => [ 'signature' => substr( $good['signature'], 1 ) ] + $good,
			'no signature'       => [ 'release' => $good['release'] ],
			'wrong types'        => [ 'release' => [ '99.0.0' ], 'signature' => 1 ],
			'only text'          => 'maintenance',
			'nothing'            => null,
		];
		foreach ( $bad as $name => $file ) {
			$this->web[ self::RELEASE ] = wp_json_encode( $file );
			$this->assertArrayNotHasKey( self::PLUGIN, $this->check()->response, $name );
		}
		foreach ( [ 'not JSON' => '<!doctype html>', 'gone' => 404, 'broken' => 500 ] as $name => $body ) {
			$this->web[ self::RELEASE ] = $body;
			$this->assertArrayNotHasKey( self::PLUGIN, $this->check()->response, $name );
		}
	}

	public function test_the_question_says_nothing_about_the_site(): void {
		$this->publish( '99.0.0' );
		$this->check();
		$this->assertCount( 1, $this->asked );
		[ $url, $args ] = $this->asked[0];
		$this->assertSame( self::RELEASE, $url );
		$this->assertSame( 'GET', $args['method'] );
		$this->assertLessThanOrEqual( 5, $args['timeout'], 'a slow website does not hold up the dashboard' );
		$this->assertStringNotContainsString( wp_parse_url( home_url(), PHP_URL_HOST ), wp_json_encode( [ $args['user-agent'], $args['headers'], $args['body'], $args['cookies'] ] ) );
	}

	public function test_switched_off_it_asks_nobody(): void {
		$this->publish( '99.0.0' );
		$this->check();
		$this->ok( 'POST', '/settings', [ 'update_check' => false ] );
		$this->assertFalse( get_site_transient( 'update_plugins' ), 'an offer disappears at once' );
		$this->asked = [];
		$this->assertArrayNotHasKey( self::PLUGIN, $this->check()->response );
		apply_filters( 'plugins_api', false, 'plugin_information', (object) [ 'slug' => 'mimic-manager' ] );
		$this->assertSame( [], $this->asked );
	}

	public function test_saving_other_settings_keeps_what_wordpress_knows(): void {
		$this->publish( '99.0.0' );
		$this->check();
		$this->ok( 'POST', '/settings', [ 'update_check' => true, 'trash_days' => 5 ] );
		$this->assertNotFalse( get_site_transient( 'update_plugins' ) );
	}

	public function test_the_details_come_from_the_release(): void {
		$this->publish( '99.0.0' );
		$details = apply_filters( 'plugins_api', false, 'plugin_information', (object) [ 'slug' => 'mimic-manager' ] );
		$this->assertSame( [ 'Mimic Manager', '99.0.0', true, self::PACKAGE ], [ $details->name, $details->version, $details->external, $details->download_link ] );
		$this->assertStringContainsString( 'Better.', $details->sections['changelog'] );
		$this->assertFalse( apply_filters( 'plugins_api', false, 'plugin_information', (object) [ 'slug' => 'akismet' ] ) );
		$this->assertFalse( apply_filters( 'plugins_api', false, 'query_plugins', (object) [ 'slug' => 'mimic-manager' ] ) );
		// Never the details of a plugin with the same name on WordPress.org.
		$this->web = [];
		$this->assertWPError( apply_filters( 'plugins_api', false, 'plugin_information', (object) [ 'slug' => 'mimic-manager' ] ) );
	}

	public function test_only_the_signed_file_is_installed(): void {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		$download = static fn( string $package, mixed $reply = false ) => apply_filters( 'upgrader_pre_download', $reply, $package, null, [] );
		$this->publish( '99.0.0' );
		$file = $download( self::PACKAGE );
		$this->assertIsString( $file );
		$this->assertStringEqualsFile( $file, 'PK new version' );
		wp_delete_file( $file );
		foreach ( $this->asked as [ , $args ] ) {
			$this->assertStringNotContainsString( wp_parse_url( home_url(), PHP_URL_HOST ), $args['user-agent'] );
			$this->assertLessThanOrEqual( 20 * MB_IN_BYTES, $args['limit_response_size'] ?? PHP_INT_MAX, 'an endless answer cannot fill the disk' );
			$this->assertLessThanOrEqual( 2, $args['redirection'], 'nor keep the server busy with detours' );
		}

		$files  = static fn(): array => glob( get_temp_dir() . 'mimic-manager*' );
		$before = $files();
		$this->web[ self::PACKAGE ] = 'PK something else';
		$this->assertWPError( $download( self::PACKAGE ) );
		$this->web[ self::PACKAGE ] = 503;
		$this->assertWPError( $download( self::PACKAGE ) );
		$this->publish( '99.0.0' );
		$this->web[ self::RELEASE ] = 404;
		$this->assertWPError( $download( self::PACKAGE ) );
		$this->assertSame( $before, $files(), 'nothing is left behind' );

		$this->assertFalse( $download( 'https://downloads.wordpress.org/plugin/akismet.zip' ), 'other plugins are left alone' );
		$this->assertFalse( $download( '/tmp/upload.zip' ), 'a ZIP that somebody uploads is left alone' );
		$this->assertSame( '/tmp/x', $download( self::PACKAGE, '/tmp/x' ), 'another plugin has already answered' );
	}

	/** Updaters of other plugins use the same hooks, sometimes with nothing in them. */
	public function test_other_updaters_are_not_disturbed(): void {
		foreach ( [ null, false, '', [] ] as $package ) {
			$this->assertFalse( apply_filters( 'upgrader_pre_download', false, $package, null, [] ) );
		}
		foreach ( [ null, [], [ 'slug' => 'akismet' ], (object) [], (object) [ 'slug' => null ] ] as $args ) {
			$this->assertFalse( apply_filters( 'plugins_api', false, 'plugin_information', $args ) );
		}
		$this->assertFalse( apply_filters( 'plugins_api', false, null, null ) );
		$this->assertSame( [], $this->asked );
	}

	private function assertWPError( mixed $value ): void {
		$this->assertInstanceOf( \WP_Error::class, $value );
	}
}
