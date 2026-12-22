<?php

namespace Wefik\MimicManager\Tests;

use Wefik\MimicManager\Files\Disk;
use Wefik\MimicManager\Files\Storage;

abstract class TestCase extends \PHPUnit\Framework\TestCase {

	protected const PASSWORD = 'admin-local-test';

	/** Scratch folder inside wp-content/uploads. */
	protected string $dir = 'uploads/mm-test';

	protected function setUp(): void {
		wp_set_password( self::PASSWORD, 1 );
		$expires = time() + 3600;
		$token   = \WP_Session_Tokens::get_instance( 1 )->create( $expires );
		$_COOKIE[ LOGGED_IN_COOKIE ] = wp_generate_auth_cookie( 1, $expires, 'logged_in', $token );
		$_COOKIE[ AUTH_COOKIE ]      = wp_generate_auth_cookie( 1, $expires, 'auth', $token );
		wp_set_current_user( 0 );
		wp_set_current_user( 1 );
		delete_site_transient( 'mimic_manager_fail_1' );
		delete_option( 'mimic_manager_settings' );
		delete_site_option( 'mimic_manager_files' );
		if ( is_multisite() ) {
			grant_super_admin( 1 );
		}
		Disk::delete( WP_CONTENT_DIR . '/' . $this->dir );
		wp_mkdir_p( WP_CONTENT_DIR . '/' . $this->dir );
		Disk::delete( Storage::path() . '/backups' );
	}

	protected function tearDown(): void {
		Disk::delete( WP_CONTENT_DIR . '/' . $this->dir );
	}

	/** Calls a route through the REST server, permission checks included. */
	protected function call( string $method, string $path, array $data = [] ): \WP_REST_Response {
		$request = new \WP_REST_Request( $method, '/mimic-manager/v1' . $path );
		if ( 'GET' === $method ) {
			$request->set_query_params( $data );
		} else {
			$request->set_header( 'content-type', 'application/json' );
			$request->set_body( wp_json_encode( $data ) );
		}
		return rest_do_request( $request );
	}

	protected function ok( string $method, string $path, array $data = [] ): mixed {
		$response = $this->call( $method, $path, $data );
		$this->assertSame( 200, $response->get_status(), "$method $path: " . wp_json_encode( $response->get_data() ) );
		return $response->get_data();
	}

	protected function refused( string $code, string $method, string $path, array $data = [] ): void {
		$response = $this->call( $method, $path, $data );
		$this->assertSame( $code, $response->get_data()['code'] ?? '(allowed)', "$method $path " . wp_json_encode( $data ) . ' → ' . wp_json_encode( $response->get_data() ) );
	}

	protected function unlock(): void {
		$this->ok( 'POST', '/files/unlock', [ 'password' => self::PASSWORD ] );
	}

	protected function put( string $path, string $content = 'x' ): string {
		$file = WP_CONTENT_DIR . '/' . $path;
		wp_mkdir_p( dirname( $file ) );
		file_put_contents( $file, $content );
		return $file;
	}
}
