/**
 * Measures how smooth the home page is, with a graphics card. Close other programs first, they count as well.
 * Usage: SITE_URL=http://localhost:3418 node e2e/smooth.mjs [width height]
 * Fails if a scene drops more than 3 % of its frames, or if the page lowers its own sharpness.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const [ width = 1920, height = 969 ] = process.argv.slice( 2 ).map( Number );
const phone = width < 700;
const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome', args: [ '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist' ] } );
const page = await browser.newPage( { viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1 } );
await page.addInitScript( () => {
	window.steps = [];
	let last = 0;
	const next = ( now ) => {
		window.steps.push( now - last );
		last = now;
		requestAnimationFrame( next );
	};
	requestAnimationFrame( next );
} );
const failed = [];
const measure = async ( name, run, allowed = 0.03 ) => {
	await page.evaluate( () => ( window.steps.length = 0 ) );
	await run();
	const steps = ( await page.evaluate( () => window.steps ) ).slice( 1 );
	const late = steps.filter( ( step ) => step > 25 ).length / steps.length;
	console.log( `${ name.padEnd( 26 ) } ${ String( steps.length ).padStart( 4 ) } frames, ${ ( 100 * late ).toFixed( 1 ).padStart( 4 ) } % late, longest ${ Math.max( ...steps ).toFixed( 0 ) } ms` );
	if ( late > allowed ) {
		failed.push( name );
	}
};
const wheel = async ( distance ) => {
	for ( let y = 0; y < distance; y += 100 ) {
		await page.mouse.wheel( 0, 100 );
		await page.waitForTimeout( 50 );
	}
};
const top = ( selector, share = 0 ) => page.evaluate( ( [ name, part ] ) => {
	const node = document.querySelector( name );
	return node.getBoundingClientRect().top + window.scrollY + node.offsetHeight * part;
}, [ selector, share ] );
await page.goto( process.env.SITE_URL || 'http://localhost:3418' );
await measure( 'start of the scene', () => page.waitForFunction( () => 'ready' in document.documentElement.dataset, null, { timeout: 20000 } ), 0.2 );
await page.waitForTimeout( 1000 );
await measure( 'hero at rest', () => page.waitForTimeout( 2500 ) );
await measure( 'the break and the undo', async () => {
	await page.locator( '.hero-copy:not(.copy) button' ).click();
	await page.getByRole( 'status' ).filter( { hasText: 'The page is back.' } ).waitFor( { timeout: 20000 } );
} );
await measure( 'sections 1 to 4', async () => wheel( await top( '.flight' ) ) );
await measure( 'the flight', async () => wheel( await top( '.flight', 1 ) - await top( '.flight' ) ) );
await measure( 'the rest and the end', async () => wheel( await page.evaluate( () => document.body.scrollHeight - window.scrollY - window.innerHeight ) ) );
const sharpness = await page.evaluate( () => {
	const canvas = document.querySelector( '.stage canvas' );
	return canvas.width / canvas.clientWidth;
} );
await browser.close();
assert.equal( sharpness, phone ? 2 : 1, 'the page kept its full sharpness' );
assert.deepEqual( failed, [], 'scenes that are not smooth' );
console.log( 'Smooth.' );
