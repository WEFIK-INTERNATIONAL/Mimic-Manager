<?php
/**
 * An error the user can act on.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Support;

defined( 'ABSPATH' ) || exit;

/**
 * Carries a translated message, an error code and an HTTP status to the REST layer.
 */
final class Problem extends \RuntimeException {

	/**
	 * Constructor.
	 *
	 * @param string $message Translated message shown to the user.
	 * @param int    $status  HTTP status.
	 * @param string $slug    Machine-readable code.
	 */
	public function __construct( string $message, public int $status = 400, public string $slug = 'mimic_manager_error' ) {
		parent::__construct( $message );
	}
}
