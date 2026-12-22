<?php
/**
 * Loads a real WordPress. Tests write to it, so use a disposable install.
 *
 * WP_LOAD points at wp-load.php; by default the plugin is expected inside wp-content/plugins.
 */

if ( PHP_SAPI !== 'cli' ) {
	exit;
}
$load = getenv( 'WP_LOAD' ) ?: dirname( __DIR__, 4 ) . '/wp-load.php';
if ( ! is_file( $load ) ) {
	fwrite( STDERR, "WordPress not found at $load. Set WP_LOAD, or run scripts/plugin/test.sh.\n" );
	exit( 1 );
}
define( 'WP_USE_THEMES', false );
$_SERVER['HTTP_HOST'] = $_SERVER['HTTP_HOST'] ?? 'localhost';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
require $load;
// No wp-admin files here: REST requests do not have them either.
if ( 'test' !== getenv( 'MIMIC_ENV' ) ) {
	fwrite( STDERR, "Refusing to run: these tests change the site. Set MIMIC_ENV=test on a disposable install.\n" );
	exit( 1 );
}
require __DIR__ . '/TestCase.php';
