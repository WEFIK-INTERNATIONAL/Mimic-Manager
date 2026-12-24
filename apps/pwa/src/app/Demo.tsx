'use client';

import Image from 'next/image';
import { useState } from 'react';
import files from '../images/files.webp';

// Sample content, so there is something to look at.
const SEED = `<?php
require_once '/wordpress/wp-load.php';
update_option( 'blogname', 'Harbour Bakery' );
$dir = WP_PLUGIN_DIR . '/bakery-hours';
wp_mkdir_p( $dir );
file_put_contents( "$dir/bakery-hours.php", <<<'PHP'
<?php
/**
 * Plugin Name: Bakery Hours
 */

add_action( 'wp_footer', 'bakery_hours' );

function bakery_hours() {
	// Try it: delete the semicolon at the end of the next line, then press Save.
	echo 'Open daily from 7 to 15';
}
PHP
);
$photos = WP_CONTENT_DIR . '/uploads/photos';
wp_mkdir_p( $photos );
foreach ( array( 'botany-flowers-closeup' => 'peony', 'category-cactus' => 'cactus', 'category-sunflowers' => 'sunflowers', 'red-hibiscus-closeup' => 'hibiscus', 'malibu-plantlife' => 'coastline', 'dallas-creek-square' => 'creek' ) as $from => $to ) {
	$file = get_theme_root() . "/twentytwentyfive/assets/images/$from.webp";
	if ( is_file( $file ) ) {
		copy( $file, "$photos/$to.webp" );
	}
}
file_put_contents( WP_CONTENT_DIR . '/site-backup-2024.zip', random_bytes( 3 * 1024 * 1024 ) );
file_put_contents( WP_CONTENT_DIR . '/old-database.sql', str_repeat( "-- demo\\n", 60000 ) );
`;

function address() {
  const blueprint = {
    landingPage: '/wp-admin/admin.php?page=mimic-manager',
    login: true,
    preferredVersions: { php: '8.3', wp: 'latest' },
    steps: [
      { step: 'installPlugin', pluginData: { resource: 'url', url: `${window.location.origin}/demo/mimic-manager.zip` }, options: { activate: true } },
      { step: 'runPHP', code: SEED }
    ]
  };
  return `https://playground.wordpress.net/?mode=seamless#${encodeURIComponent(JSON.stringify(blueprint))}`;
}

/** The plugin's own screen. The flight lands on it, and the live demo takes its place on request. */
export function Demo() {
  const [src, setSrc] = useState('');
  return (
    <div className={src ? 'window is-running' : 'window'}>
      <div className="window-view" data-landing>
        <Image src={files} alt="The file manager with a folder tree, a list of theme files, and actions for two selected files" sizes="(max-width: 900px) 200vw, 1100px" />
        {src ? (
          <iframe src={src} title="Mimic Manager running in WordPress Playground" allow="clipboard-read; clipboard-write" />
        ) : (
          <div className="window-start">
            <div>
              <button type="button" className="button" onClick={() => setSrc(address())}>Start the demo</button>
              <p>Takes about 10 seconds. WordPress comes from playground.wordpress.net and runs in this tab. Nothing is saved.</p>
            </div>
          </div>
        )}
      </div>
      {src && <a className="window-open" href={src} target="_blank" rel="noreferrer">Open in a new tab</a>}
    </div>
  );
}
