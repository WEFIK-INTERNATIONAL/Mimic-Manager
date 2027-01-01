<?php
/**
 * Removes everything this plugin has stored, including the files in its trash.
 *
 * @package MimicManager
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/mimic-manager.php';

\Wefik\MimicStorage\Trash::remove();
