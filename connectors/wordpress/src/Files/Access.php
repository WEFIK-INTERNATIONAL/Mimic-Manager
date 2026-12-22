<?php
/**
 * Who may use the file manager, and when they may write.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Files;

use Wefik\MimicManager\Support\Log;
use Wefik\MimicManager\Support\Problem;

defined( 'ABSPATH' ) || exit;

/**
 * Capability checks and the time-limited write unlock.
 */
final class Access {

	private const UNLOCK_SECONDS = 15 * MINUTE_IN_SECONDS;
	private const MAX_ATTEMPTS   = 5;

	/**
	 * Capability needed to open the file manager. The network shares one wp-content, so multisite needs a network admin.
	 */
	public static function capability(): string {
		return is_multisite() ? 'manage_network_options' : 'manage_options';
	}

	/**
	 * Read permission.
	 */
	public static function can_read(): bool {
		return current_user_can( self::capability() );
	}

	/**
	 * Write permission: capability, server policy and a current unlock.
	 */
	public static function can_write(): bool|\WP_Error {
		if ( ! self::can_read() ) {
			return false;
		}
		if ( self::is_disabled_by_server() ) {
			return new \WP_Error( 'mimic_manager_disabled', __( 'File changes are turned off in wp-config.php (DISALLOW_FILE_EDIT or DISALLOW_FILE_MODS).', 'mimic-manager' ), [ 'status' => 403 ] );
		}
		if ( self::seconds_left() <= 0 ) {
			return new \WP_Error( 'mimic_manager_locked', __( 'Editing is locked. Enter your password to unlock it.', 'mimic-manager' ), [ 'status' => 403 ] );
		}
		return true;
	}

	/**
	 * Whether wp-config.php forbids file changes.
	 */
	public static function is_disabled_by_server(): bool {
		return ( defined( 'DISALLOW_FILE_EDIT' ) && DISALLOW_FILE_EDIT ) || ! wp_is_file_mod_allowed( 'mimic_manager' );
	}

	/**
	 * Unlocks writing for this user in this login session.
	 *
	 * @param string $password Account password.
	 * @return int Seconds until it locks again.
	 * @throws Problem When the unlock is refused.
	 */
	public static function unlock( string $password ): int {
		if ( self::is_disabled_by_server() ) {
			throw new Problem( esc_html__( 'File changes are turned off in wp-config.php (DISALLOW_FILE_EDIT or DISALLOW_FILE_MODS).', 'mimic-manager' ), 403 );
		}
		if ( '' === wp_get_session_token() ) {
			throw new Problem( esc_html__( 'Editing can only be unlocked from a browser login session.', 'mimic-manager' ), 403 );
		}
		$user = wp_get_current_user();
		self::check_password( $user, $password );
		set_transient( self::key(), time() + self::UNLOCK_SECONDS, self::UNLOCK_SECONDS );
		Log::add( 'unlocked', '' );
		return self::UNLOCK_SECONDS;
	}

	/**
	 * Checks the password, one attempt at a time so parallel requests cannot slip past the limit.
	 *
	 * @param \WP_User $user     Current user.
	 * @param string   $password Account password.
	 * @throws Problem When it is wrong or there were too many attempts.
	 */
	private static function check_password( \WP_User $user, string $password ): void {
		global $wpdb;
		$fail_key = 'mimic_manager_fail_' . $user->ID;
		$lock     = $wpdb->base_prefix . $fail_key;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- A lock cannot be cached.
		$turn = $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK( %s, 2 )', $lock ) );
		try {
			$fails = '0' === $turn ? self::MAX_ATTEMPTS : (int) get_site_transient( $fail_key );
			if ( $fails >= self::MAX_ATTEMPTS ) {
				throw new Problem( esc_html__( 'Too many wrong passwords. Try again in 15 minutes.', 'mimic-manager' ), 429 );
			}
			if ( ! wp_check_password( $password, $user->user_pass, $user->ID ) ) {
				set_site_transient( $fail_key, $fails + 1, self::UNLOCK_SECONDS );
				Log::add( 'unlock_failed', '' );
				throw new Problem( esc_html__( 'That password is not correct.', 'mimic-manager' ), 403, 'mimic_manager_wrong_password' );
			}
			delete_site_transient( $fail_key );
		} finally {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- See above.
			$wpdb->query( $wpdb->prepare( 'SELECT RELEASE_LOCK( %s )', $lock ) );
		}
	}

	/**
	 * Locks writing again.
	 */
	public static function lock(): void {
		delete_transient( self::key() );
	}

	/**
	 * Seconds until writing locks again, 0 when locked.
	 */
	public static function seconds_left(): int {
		return '' === wp_get_session_token() ? 0 : max( 0, (int) get_transient( self::key() ) - time() );
	}

	/**
	 * Transient key bound to the user and login session.
	 */
	private static function key(): string {
		return 'mimic_manager_unlock_' . md5( get_current_user_id() . '|' . wp_get_session_token() );
	}
}
