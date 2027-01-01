<?php
/**
 * Removes everything this plugin has stored, including the files in its trash.
 *
 * @package WefikStorageCleaner
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/wefik-storage-cleaner.php';

\Wefik\StorageCleaner\Trash::remove();
