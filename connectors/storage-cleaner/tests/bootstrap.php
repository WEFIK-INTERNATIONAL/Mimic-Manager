<?php
/**
 * Loads a real WordPress. The tests write to it, so scripts/storage-cleaner.sh starts a disposable one.
 */

if ( PHP_SAPI !== 'cli' ) {
	exit;
}
if ( 'test' !== getenv( 'MIMIC_ENV' ) ) {
	fwrite( STDERR, "Refusing to run: these tests change the site. Use scripts/storage-cleaner.sh.\n" );
	exit( 1 );
}
$_SERVER['HTTP_HOST'] = getenv( 'HTTP_HOST' ) ?: 'localhost';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
// No wp-admin files here: REST requests do not have them either.
require getenv( 'WP_LOAD' ) ?: '/var/www/html/wp-load.php';
