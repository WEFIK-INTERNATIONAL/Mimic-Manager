<?php
/**
 * Offers new versions from the plugin's own website.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager;

defined( 'ABSPATH' ) || exit;

/**
 * WordPress asks, shows and installs. This only tells it what the newest version is and hands over the file.
 *
 * A release counts only with a signature. The secret key is not on the website, so whoever takes over the website or its domain cannot send code to anybody.
 */
final class Updates {

	private const RELEASE = 'https://mimicmanager.wefik.world/update.json';
	private const PACKAGE = 'https://mimicmanager.wefik.world/demo/mimic-manager.zip';

	/**
	 * Public half of the key that signs releases. Not a constant, so that tests can use a key of their own.
	 *
	 * @var string
	 */
	private static string $key = 'a4635fe30a62ea59b722088c71297330098a1104ac5005dec6952589e18879eb';

	/**
	 * Hooks into WordPress' updates. The first name comes from "Update URI" in mimic-manager.php.
	 */
	public static function register(): void {
		add_filter( 'update_plugins_mimicmanager.wefik.world', [ self::class, 'offer' ], 10, 3 );
		add_filter( 'plugins_api', [ self::class, 'details' ], 10, 3 );
		add_filter( 'upgrader_pre_download', [ self::class, 'download' ], 10, 2 );
	}

	/**
	 * Tells WordPress about the newest version, also when it is the installed one. Only then can automatic updates be switched on.
	 *
	 * @param mixed                $update False, or the answer of another plugin.
	 * @param array<string, mixed> $plugin Plugin headers.
	 * @param string               $file   Plugin file.
	 */
	public static function offer( mixed $update, array $plugin, string $file ): mixed {
		$release = plugin_basename( MIMIC_MANAGER_FILE ) === $file ? self::release() : null;
		if ( ! $release ) {
			return $update;
		}
		return [
			'slug'         => Brand::SLUG,
			'version'      => $release['version'],
			'url'          => $plugin['PluginURI'],
			'package'      => self::PACKAGE,
			'requires'     => $release['requires'],
			'requires_php' => $release['requires_php'],
			'tested'       => $release['tested'],
			'icons'        => [ 'svg' => plugins_url( 'assets/icon.svg', MIMIC_MANAGER_FILE ) ],
		];
	}

	/**
	 * Fills the window "View version details". Without this, WordPress would look for a plugin of the same name on WordPress.org.
	 *
	 * @param mixed $result False, or the answer of another plugin.
	 * @param mixed $action What is asked for.
	 * @param mixed $args   Arguments, such as the slug.
	 */
	public static function details( mixed $result, mixed $action, mixed $args ): mixed {
		if ( 'plugin_information' !== $action || Brand::SLUG !== ( $args->slug ?? '' ) ) {
			return $result;
		}
		$release = self::release();
		if ( ! $release ) {
			return self::error( __( 'The details of the new version could not be loaded. Try again later.', 'mimic-manager' ) );
		}
		return (object) [
			'name'          => Brand::NAME,
			'slug'          => Brand::SLUG,
			'version'       => $release['version'],
			'author'        => '<a href="https://www.wefik.in">Wefik</a>',
			'homepage'      => 'https://mimicmanager.wefik.world',
			'requires'      => $release['requires'],
			'requires_php'  => $release['requires_php'],
			'tested'        => $release['tested'],
			'download_link' => self::PACKAGE,
			'sections'      => [ 'changelog' => $release['changelog'] ],
			'external'      => true,
		];
	}

	/**
	 * Downloads the new version and hands it over only if it is the signed file.
	 *
	 * @param mixed $reply   False, or the answer of another plugin.
	 * @param mixed $package Address or path of the ZIP that WordPress wants to install. Empty for some plugins.
	 */
	public static function download( mixed $reply, mixed $package ): mixed {
		if ( false !== $reply || self::PACKAGE !== $package ) {
			return $reply;
		}
		$release = self::release();
		$file    = wp_tempnam( 'mimic-manager.zip' );
		if ( $release && self::get(
			self::PACKAGE,
			[
				'timeout'  => 60,
				'stream'   => true,
				'filename' => $file,
			]
		) && hash_equals( $release['sha256'], (string) hash_file( 'sha256', $file ) ) ) {
			return $file;
		}
		wp_delete_file( $file );
		return self::error( __( 'The new version could not be downloaded, or it is not the signed file. Nothing was changed. Try again in a few minutes.', 'mimic-manager' ) );
	}

	/**
	 * The newest release, if asking is allowed and its signature is right.
	 *
	 * @return array{version: string, requires: string, requires_php: string, tested: string, sha256: string, changelog: string}|null
	 */
	private static function release(): ?array {
		$response = Settings::get( 'update_check' ) ? self::get(
			self::RELEASE,
			[
				'timeout'             => 5,
				'limit_response_size' => 256 * KB_IN_BYTES,
			]
		) : null;
		$signed   = $response ? json_decode( wp_remote_retrieve_body( $response ), true ) : null;
		$text     = $signed['release'] ?? null;
		$proof    = $signed['signature'] ?? null;
		if ( ! is_string( $text ) || ! is_string( $proof ) || ! preg_match( '/^[a-f0-9]{128}$/D', $proof ) || ! sodium_crypto_sign_verify_detached( sodium_hex2bin( $proof ), $text, sodium_hex2bin( self::$key ) ) ) {
			return null;
		}
		return json_decode( $text, true );
	}

	/**
	 * Asks our website. The user agent replaces WordPress' own, which names the site.
	 *
	 * @param string               $url  Address.
	 * @param array<string, mixed> $args Request arguments.
	 * @return array<string, mixed>|null
	 */
	private static function get( string $url, array $args ): ?array {
		$args    += [
			'user-agent'          => 'MimicManager; WordPress',
			'limit_response_size' => 20 * MB_IN_BYTES,
			'redirection'         => 2,
		];
		$response = wp_safe_remote_get( $url, $args );
		return 200 === wp_remote_retrieve_response_code( $response ) ? $response : null;
	}

	/**
	 * An error WordPress shows as it is.
	 *
	 * @param string $message Message.
	 */
	private static function error( string $message ): \WP_Error {
		return new \WP_Error( 'mimic_manager_update', $message );
	}
}
