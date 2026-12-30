<?php
/**
 * Must-use plugin for scripts/plugin/test.sh update. Answers in place of our website, and lets the test spoil the answers.
 */

add_filter(
	'pre_http_request',
	static function ( $before, $args, $url ) {
		if ( ! str_starts_with( $url, 'https://mimicmanager.wefik.world/' ) ) {
			return $before;
		}
		update_site_option( 'mm_asked', 1 + (int) get_site_option( 'mm_asked' ) );
		$mode = get_site_option( 'mm_web' );
		$body = file_get_contents( '/tmp/mm-web/' . basename( $url ) );
		if ( 'other-signature' === $mode && str_ends_with( $url, '.json' ) ) {
			$data                 = json_decode( $body, true );
			$data['signature'][0] = '0' === $data['signature'][0] ? '1' : '0';
			$body                 = json_encode( $data );
		}
		if ( 'other-file' === $mode && str_ends_with( $url, '.zip' ) ) {
			$body .= 'x';
		}
		if ( $args['stream'] ) {
			file_put_contents( $args['filename'], $body );
		}
		return [ 'headers' => [], 'body' => $args['stream'] ? '' : $body, 'response' => [ 'code' => 200, 'message' => 'OK' ], 'cookies' => [], 'filename' => $args['filename'] ];
	},
	10,
	3
);

add_action(
	'rest_api_init',
	static function () {
		register_rest_route(
			'mm-test',
			'/web/(?P<mode>[a-z-]+)',
			[
				'permission_callback' => '__return_true',
				'callback'            => static function ( $request ) {
					$asked = (int) get_site_option( 'mm_asked' );
					update_site_option( 'mm_web', $request['mode'] );
					update_site_option( 'mm_asked', 0 );
					// WordPress remembers an answer for at least a minute.
					delete_site_transient( 'update_plugins' );
					return $asked;
				},
			]
		);
	}
);
