/**
 * Renders icon and banners of Wefik Storage Cleaner for its page on WordPress.org.
 */
import path from 'node:path';
import { chromium } from 'playwright-core';

const folder = path.resolve( import.meta.dirname, '../connectors/storage-cleaner/.wordpress-org' );
const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome' } );
for ( const [ source, width, height, scale, name ] of [
	[ 'banner.html', 772, 250, 1, 'banner-772x250.png' ], [ 'banner.html', 772, 250, 2, 'banner-1544x500.png' ],
	[ 'icon.svg', 128, 128, 1, 'icon-128x128.png' ], [ 'icon.svg', 128, 128, 2, 'icon-256x256.png' ],
] ) {
	const page = await browser.newPage( { viewport: { width, height }, deviceScaleFactor: scale } );
	await page.goto( 'file://' + path.join( folder, source ) );
	await page.evaluate( () => document.fonts?.ready );
	await page.screenshot( { path: path.join( folder, name ) } );
	await page.close();
}
await browser.close();
