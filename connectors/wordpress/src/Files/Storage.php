<?php
/**
 * Private storage for trash, backups and temporary files.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * An uploads folder with an unguessable name and deny rules, hidden from the file manager.
 */
final class Storage {

	public const OPTION = 'mimic_manager_storage';

	/**
	 * Absolute path of the storage folder. It may not exist yet.
	 */
	public static function path(): string {
		static $path = null;
		if ( null !== $path ) {
			return $path;
		}
		$name = get_site_option( self::OPTION );
		if ( ! is_string( $name ) || ! preg_match( '/^mimic-manager-[a-f0-9]{32}$/', $name ) ) {
			$name = 'mimic-manager-' . bin2hex( random_bytes( 16 ) );
			update_site_option( self::OPTION, $name );
		}
		if ( is_multisite() ) {
			switch_to_blog( get_main_site_id() );
		}
		$base = wp_upload_dir( null, false )['basedir'];
		if ( is_multisite() ) {
			restore_current_blog();
		}
		$real = realpath( $base );
		$path = ( false === $real ? $base : $real ) . '/' . $name;
		return $path;
	}

	/**
	 * Returns a subfolder, creating it and the deny rules when needed.
	 *
	 * @param string $name Subfolder name.
	 * @throws Problem When the folder cannot be created.
	 */
	public static function folder( string $name ): string {
		$base = self::path();
		if ( ! wp_mkdir_p( "$base/$name" ) ) {
			throw new Problem( esc_html__( 'The uploads folder is not writable, so there is nowhere to keep backups. Nothing was changed.', 'mimic-manager' ), 500 );
		}
		if ( ! file_exists( "$base/.htaccess" ) ) {
			Disk::write( "$base/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n" );
			Disk::write( "$base/index.php", "<?php\n// Silence is golden.\n" );
			Disk::write( "$base/web.config", "<?xml version=\"1.0\"?>\n<configuration><system.webServer><authorization><deny users=\"*\" /></authorization></system.webServer></configuration>\n" );
		}
		return "$base/$name";
	}

	/**
	 * Path for a new temporary file.
	 */
	public static function temp(): string {
		return self::folder( 'tmp' ) . '/' . bin2hex( random_bytes( 16 ) );
	}
}
