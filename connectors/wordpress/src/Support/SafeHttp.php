<?php
/**
 * Outbound requests to addresses a user typed.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Support;

defined( 'ABSPATH' ) || exit;

/**
 * Fetches public URLs only. Every hop is resolved once, checked, and connected to that same address.
 */
final class SafeHttp {

	/**
	 * Fetches a URL.
	 *
	 * @param string $url   Public http(s) URL.
	 * @param int    $limit Largest accepted size in bytes.
	 * @param string $file  Optional file to stream into.
	 * @return array{url: string, body: string} Final URL and body. The body is empty when streaming.
	 * @throws Problem When the request is refused or fails.
	 */
	public static function get( string $url, int $limit, string $file = '' ): array {
		for ( $hop = 0; $hop < 5; $hop++ ) {
			$response = self::request( $url, self::public_address( $url ), $limit, $file );
			$status   = (int) wp_remote_retrieve_response_code( $response );
			$location = wp_remote_retrieve_header( $response, 'location' );
			if ( $status >= 300 && $status < 400 && is_string( $location ) && '' !== $location ) {
				$url = \WP_Http::make_absolute_url( $location, $url );
				continue;
			}
			if ( 200 !== $status ) {
				/* translators: %d: HTTP status code. */
				throw new Problem( sprintf( esc_html__( 'That address answered with HTTP status %d.', 'mimic-manager' ), (int) $status ), 502 );
			}
			$body = wp_remote_retrieve_body( $response );
			$size = '' === $file ? strlen( $body ) : (int) filesize( $file );
			if ( $size > $limit ) {
				/* translators: %s: size such as 2 MB. */
				throw new Problem( sprintf( esc_html__( 'That file is larger than the %s limit.', 'mimic-manager' ), esc_html( (string) size_format( $limit ) ) ), 413 );
			}
			return [
				'url'  => $url,
				'body' => $body,
			];
		}
		throw new Problem( esc_html__( 'That address redirects too many times.', 'mimic-manager' ), 502 );
	}

	/**
	 * Resolves a URL and returns an address that is safe to connect to.
	 *
	 * @param string $url URL.
	 * @throws Problem When any address of the host is private.
	 */
	public static function public_address( string $url ): string {
		$parts = wp_parse_url( $url );
		$host  = is_array( $parts ) ? trim( $parts['host'] ?? '', '[]' ) : '';
		if ( '' === $host || isset( $parts['user'] ) || ! in_array( strtolower( $parts['scheme'] ?? '' ), [ 'http', 'https' ], true ) || ! in_array( $parts['port'] ?? 443, [ 80, 443, 8080 ], true ) ) {
			throw new Problem( esc_html__( 'Enter a full web address that starts with https:// or http://.', 'mimic-manager' ) );
		}
		$ips = [ $host ];
		if ( ! filter_var( $host, FILTER_VALIDATE_IP ) ) {
			$ips = gethostbynamel( $host ) ?: [];
		}
		if ( ! $ips ) {
			throw new Problem( esc_html__( 'That address could not be found.', 'mimic-manager' ), 502 );
		}
		foreach ( $ips as $ip ) {
			if ( ! self::is_public( $ip ) ) {
				throw new Problem( esc_html__( 'That address points to a private network, so it was not opened.', 'mimic-manager' ), 403, 'mimic_manager_private_address' );
			}
		}
		return $ips[0];
	}

	/**
	 * Whether an IP address is on the public internet.
	 *
	 * @param string $ip IP address.
	 */
	public static function is_public( string $ip ): bool {
		if ( ! filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
			return false;
		}
		// Carrier NAT, protocol and benchmark ranges, Azure's internal address, multicast, and IPv6 forms that embed an IPv4 address.
		return ! preg_match( '/^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|192\.0\.0\.|198\.1[89]\.|168\.63\.129\.16$|22[4-9]\.|23\d\.|::|64:ff9b:|2002:|ff)/i', $ip );
	}

	/**
	 * Makes one request without following redirects.
	 *
	 * @param string $url   URL.
	 * @param string $ip    Checked address to connect to.
	 * @param int    $limit Byte limit.
	 * @param string $file  Optional file to stream into.
	 * @return array<string, mixed>
	 * @throws Problem When the request fails.
	 */
	private static function request( string $url, string $ip, int $limit, string $file ): array {
		$parts = wp_parse_url( $url );
		$port  = $parts['port'] ?? ( 'https' === strtolower( $parts['scheme'] ) ? 443 : 80 );
		$pin   = static function ( $handle ) use ( $parts, $port, $ip ): void {
			// phpcs:ignore WordPress.WP.AlternativeFunctions.curl_curl_setopt -- Pins the checked address so DNS cannot change between check and use.
			curl_setopt( $handle, CURLOPT_RESOLVE, [ trim( $parts['host'], '[]' ) . ":$port:$ip" ] );
		};
		$args  = [
			'timeout'             => 30,
			'redirection'         => 0,
			'reject_unsafe_urls'  => true,
			'limit_response_size' => $limit + 1,
			'user-agent'          => 'MimicManager; WordPress',
		];
		if ( '' !== $file ) {
			$args += [
				'stream'   => true,
				'filename' => $file,
			];
		}
		add_action( 'http_api_curl', $pin );
		$response = wp_remote_get( $url, $args );
		remove_action( 'http_api_curl', $pin );
		if ( is_wp_error( $response ) ) {
			throw new Problem( esc_html( $response->get_error_message() ), 502 );
		}
		return $response;
	}
}
