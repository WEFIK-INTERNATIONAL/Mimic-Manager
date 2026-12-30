<?php
/**
 * For scripts/plugin/test.sh update. Installs an "older" copy of the plugin, and puts a newer, signed one on a pretended website.
 *
 * Usage inside the test container: php prepare.php <source of the plugin> <WordPress folder> [folder of the real website]
 * With the third argument, the release that is ready for the website is used as it is, with its real signature.
 */

if ( PHP_SAPI !== 'cli' ) {
	exit;
}
[ , $source, $wordpress ] = $argv;
$site   = $argv[3] ?? '';
$plugin = "$wordpress/wp-content/plugins/mimic-manager";
$web    = '/tmp/mm-web';
$pair   = sodium_crypto_sign_keypair();
mkdir( $web );
mkdir( "$wordpress/wp-content/mu-plugins" );
copy( __DIR__ . '/website.php', "$wordpress/wp-content/mu-plugins/mm-website.php" );

$zip = new ZipArchive();
if ( $site ) {
	copy( "$site/update.json", "$web/update.json" );
	copy( "$site/demo/mimic-manager.zip", "$web/mimic-manager.zip" );
	$zip->open( "$web/mimic-manager.zip" );
	$zip->extractTo( '/tmp/mm-real' );
	$source = '/tmp/mm-real/mimic-manager';
} else {
	$zip->open( "$web/mimic-manager.zip", ZipArchive::CREATE );
}
$new = '';
foreach ( [ 'mimic-manager.php', 'uninstall.php', 'readme.txt', 'includes', 'src', 'assets', 'languages' ] as $item ) {
	$files = is_dir( "$source/$item" ) ? new RecursiveIteratorIterator( new RecursiveDirectoryIterator( "$source/$item", FilesystemIterator::SKIP_DOTS ) ) : [ "$source/$item" ];
	foreach ( $files as $file ) {
		$path = substr( (string) $file, strlen( $source ) + 1 );
		$text = file_get_contents( (string) $file );
		if ( ! $site && 'src/Updates.php' === $path ) {
			$text = preg_replace( "/\\\$key = '[a-f0-9]{64}'/", "\$key = '" . bin2hex( sodium_crypto_sign_publickey( $pair ) ) . "'", $text, 1, $done );
			$done || exit( "The key was not found in $path\n" );
		}
		$site || $zip->addFromString( "mimic-manager/$path", $text );
		if ( preg_match( "/const VERSION\s+= '([^']+)'/", $text, $found ) ) {
			$new = $found[1];
		}
		if ( in_array( $path, [ 'mimic-manager.php', 'includes/Brand.php' ], true ) ) {
			$text = preg_replace( "/(\* Version: |const VERSION\s+= ')[\d.]+/", '${1}1.0.0', $text );
		}
		is_dir( dirname( "$plugin/$path" ) ) || mkdir( dirname( "$plugin/$path" ), 0755, true );
		file_put_contents( "$plugin/$path", $text );
	}
}
$zip->close();
if ( $site ) {
	exit( "1.0.0 is installed, the real $new is on the website\n" );
}
$release = json_encode( [ 'version' => $new, 'requires' => '6.4', 'requires_php' => '8.0', 'tested' => '7.2', 'sha256' => hash_file( 'sha256', "$web/mimic-manager.zip" ), 'changelog' => "<h4>$new</h4><ul><li>What is new in the test.</li></ul>" ] );
file_put_contents( "$web/update.json", json_encode( [ 'release' => $release, 'signature' => bin2hex( sodium_crypto_sign_detached( $release, sodium_crypto_sign_secretkey( $pair ) ) ) ] ) );
echo "1.0.0 is installed, $new is on the website\n";
