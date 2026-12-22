<?php
/**
 * Activity log.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Support;

defined( 'ABSPATH' ) || exit;

/**
 * Records who changed what.
 */
final class Log {

	public const OPTION = 'mimic_manager_log';
	private const LIMIT = 200;

	/**
	 * Adds an entry.
	 *
	 * @param string $action Short action key.
	 * @param string $detail Usually the affected path.
	 */
	public static function add( string $action, string $detail ): void {
		// ponytail: last 200 entries in one option; move to a table if sites need a longer history.
		$entries = self::all();
		array_unshift(
			$entries,
			[
				'time'   => time(),
				'user'   => wp_get_current_user()->user_login,
				'action' => $action,
				'detail' => $detail,
			]
		);
		update_site_option( self::OPTION, array_slice( $entries, 0, self::LIMIT ) );
	}

	/**
	 * All entries, newest first.
	 *
	 * @return array<int, array<string, mixed>>
	 */
	public static function all(): array {
		$entries = get_site_option( self::OPTION, [] );
		return is_array( $entries ) ? $entries : [];
	}
}
