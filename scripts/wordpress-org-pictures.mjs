/**
 * Renders the banners for the page of Mimic Manager on WordPress.org. The icon is the official logo, the same as in connectors/wordpress/.wordpress-org.
 */
import path from 'node:path';
import { chromium } from 'playwright-core';

const folder = path.resolve( import.meta.dirname, '../connectors/wordpress-org/.wordpress-org' );
const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome' } );
for ( const [ scale, name ] of [ [ 1, 'banner-772x250.png' ], [ 2, 'banner-1544x500.png' ] ] ) {
	const page = await browser.newPage( { viewport: { width: 772, height: 250 }, deviceScaleFactor: scale } );
	await page.goto( 'file://' + path.join( folder, 'banner.html' ) );
	await page.evaluate( () => document.fonts?.ready );
	await page.screenshot( { path: path.join( folder, name ) } );
	await page.close();
}
await browser.close();
