/**
 * Takes the still pictures of the home page's 3D scene, for visitors who do not get the moving one.
 * Run it after changing apps/pwa/src/app/scene.ts, with `pnpm --filter @mimic-manager/pwa dev` running:
 *   SITE_URL=http://localhost:3001 node e2e/stills.mjs
 */
import path from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const SIDE = 1400;
// The picture is 5 units wide, like --unit * 5 in site.css.
const AMBER = [ 1, 178 / 255, 26 / 255 ];
const base = { x: 0.5, y: 0.5, scale: SIDE / 5, yaw: 45, pitch: 30, dive: 0, gap: 0.72, twist: 0, close: 0, copies: 0, drop: 0, time: 0, wave: 0, slip: 0, ground: AMBER, drift: [ 0, 0 ], sway: [ 0, 0, 0 ], gleam: -1.4 };
const stills = [
	{},
	{ yaw: 60, pitch: 24, gap: 0.76, time: 0.5, scale: SIDE / 4.6, y: 0.5 },
	{ yaw: 40, pitch: 15, gap: 0.64, copies: 1, scale: SIDE / 4.3, y: 0.6 },
	{ yaw: 30, pitch: 24, gap: 0.92, drop: 0.72, scale: SIDE / 4.1, y: 0.51 },
	{ pitch: 34, close: 1, scale: SIDE / 3.2, y: 0.46 },
];

const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome', args: [ '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist' ] } );
const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
await page.goto( process.env.SITE_URL || 'http://localhost:3001' );
await page.waitForFunction( () => window.scene, null, { timeout: 30000 } );
const pictures = await page.evaluate( async ( [ side, poses ] ) => {
	const films = { ...await window.filmRoom(), letters: null };
	return poses.map( ( pose ) => {
		window.scene.resize( side, side, 1 );
		window.scene.draw( pose, null, films );
		return document.querySelector( '.stage canvas' ).toDataURL( 'image/png' );
	} );
}, [ SIDE, stills.map( ( still ) => ( { ...base, ...still } ) ) ] );
await browser.close();
// Written only now, because each new file makes the dev server reload the page.
for ( const [ i, url ] of pictures.entries() ) {
	const file = path.resolve( import.meta.dirname, `../apps/pwa/src/images/stage-${ i }.webp` );
	const { size } = await sharp( Buffer.from( url.split( ',' )[ 1 ], 'base64' ) ).flatten( { background: '#ffb21a' } ).webp( { quality: 86, smartSubsample: true } ).toFile( file );
	console.log( `stage-${ i }.webp ${ ( size / 1024 ).toFixed( 0 ) } KB` );
}
