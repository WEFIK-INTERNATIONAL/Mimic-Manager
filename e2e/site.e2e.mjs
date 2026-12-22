/**
 * Checks the public website, including the live demo.
 * Usage: SITE_URL=http://localhost:3417 node e2e/site.e2e.mjs [screenshot folder]
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.SITE_URL || 'http://localhost:3417';
const shots = process.argv[ 2 ];
const local = base.includes( 'localhost' );
const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome', args: local ? [ '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests' ] : [] } );
const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
page.setDefaultTimeout( 10000 );
const problems = [];
// The demo step makes the plugin refuse a save, which the browser logs as 422.
page.on( 'pageerror', ( e ) => problems.push( e.message ) );
page.on( 'console', ( m ) => m.type() === 'error' && ! /status of 422/.test( m.text() ) && ! m.location().url.includes( 'playground' ) && problems.push( m.text() ) );
page.on( 'response', ( r ) => r.url().startsWith( base ) && r.status() >= 400 && problems.push( r.status() + ' ' + r.url() ) );
const shot = async ( name, options ) => shots && page.screenshot( { path: path.join( shots, name + '.png' ), ...options } );
const settle = async () => {
	await page.evaluate( async () => {
		for ( let y = 0; y < document.body.scrollHeight; y += 600 ) {
			window.scrollTo( { top: y, behavior: 'instant' } );
			await new Promise( ( done ) => setTimeout( done, 90 ) );
		}
		window.scrollTo( { top: 0, behavior: 'instant' } );
	} );
	await page.waitForFunction( () => [ ...document.images ].every( ( image ) => image.complete && image.naturalWidth ), null, { timeout: 30000 } );
};

await page.goto( base );
await settle();
await shot( 'top' );
await shot( 'full', { fullPage: true } );
await page.getByRole( 'button', { name: 'Break the site' } ).click();
await page.getByText( 'There has been a critical error on this website.' ).waitFor();
await shot( 'broken' );
await page.getByText( 'so it was undone' ).first().waitFor();
await shot( 'undone' );
console.log( 'ok   page and illustration' );

for ( const old of [ '/speed', '/media/alt-text' ] ) {
	await page.goto( base + old );
	assert.equal( new URL( page.url() ).pathname, '/' );
}
const zip = await page.request.get( base + '/demo/mimic-manager.zip' );
assert.equal( zip.headers()[ 'access-control-allow-origin' ], '*' );
assert.equal( ( await zip.body() ).subarray( 0, 2 ).toString(), 'PK' );
for ( const file of [ '/manifest.json', '/icon-192.png', '/icon-512.png', '/sitemap.xml', '/robots.txt' ] ) {
	assert.equal( ( await page.request.get( base + file ) ).status(), 200, file );
}
console.log( 'ok   old addresses, demo file, metadata files' );

const sitemap = await ( await page.request.get( base + '/sitemap.xml' ) ).text();
const listed = [ ...sitemap.matchAll( /<loc>(.*?)<\/loc>/g ) ].map( ( m ) => m[ 1 ] );
assert.ok( listed.length >= 7, 'the sitemap lists every page' );
const seen = new Set();
const repository = /github\.com\/wefik/i;
const links = new Set();
for ( const url of listed ) {
	const { pathname, origin } = new URL( url );
	await page.goto( base + pathname );
	assert.doesNotMatch( await page.content(), repository, 'no link to the repository on ' + pathname );
	const seo = await page.evaluate( () => ( {
		title: document.title,
		description: document.querySelector( 'meta[name=description]' )?.content,
		canonical: document.querySelector( 'link[rel=canonical]' )?.href,
		image: document.querySelector( 'meta[property="og:image"]' )?.content,
		ogUrl: document.querySelector( 'meta[property="og:title"]' )?.content,
		noindex: !! document.querySelector( 'meta[name=robots][content*=noindex]' ),
		h1: document.querySelectorAll( 'h1' ).length,
		data: [ ...document.querySelectorAll( 'script[type="application/ld+json"]' ) ].map( ( el ) => JSON.parse( el.textContent )[ '@context' ] ),
		links: [ ...document.querySelectorAll( 'a[href^="/"]' ) ].map( ( a ) => a.getAttribute( 'href' ) ),
	} ) );
	assert.ok( seo.title.length >= 25 && seo.title.length <= 62, `title length on ${ pathname }: ${ seo.title.length }` );
	assert.ok( seo.description.length >= 110 && seo.description.length <= 160, `description length on ${ pathname }: ${ seo.description.length }` );
	assert.equal( seo.canonical.replace( /\/$/, '' ), ( origin + pathname ).replace( /\/$/, '' ) );
	assert.ok( seo.image?.startsWith( origin ) && seo.ogUrl, 'share preview on ' + pathname );
	assert.equal( seo.h1, 1, 'one main heading on ' + pathname );
	assert.ok( ! seo.noindex, pathname + ' may be indexed' );
	assert.ok( pathname === '/guides' || seo.data.length, 'structured data on ' + pathname );
	assert.ok( ! seen.has( seo.title ) && ! seen.has( seo.description ), 'unique title and description on ' + pathname );
	seen.add( seo.title ).add( seo.description );
	seo.links.forEach( ( link ) => links.add( link.split( '#' )[ 0 ] || '/' ) );
	await settle();
	await shot( 'page' + pathname.replaceAll( '/', '-' ), { fullPage: true } );
}
for ( const link of links ) {
	assert.equal( ( await page.request.get( base + link ) ).status(), 200, 'link ' + link );
}
const missing = await page.request.get( base + '/no-such-page' );
assert.equal( missing.status(), 404 );
assert.match( await missing.text(), /noindex/ );
await page.setViewportSize( { width: 320, height: 844 } );
for ( const url of listed ) {
	await page.goto( base + new URL( url ).pathname );
	assert.ok( await page.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), 'no sideways scrolling on ' + url );
}
await page.setViewportSize( { width: 1440, height: 900 } );
console.log( `ok   search: ${ listed.length } pages, ${ links.size } internal links` );

await page.goto( base );
await page.getByRole( 'button', { name: 'Start the demo' } ).click();
let plugin;
for ( let i = 0; i < 60 && ! plugin; i++ ) {
	await page.waitForTimeout( 1000 );
	for ( const frame of page.frames() ) {
		if ( await frame.locator( '.mm-name' ).count().catch( () => 0 ) ) {
			plugin = frame;
		}
	}
}
assert.ok( plugin, 'the demo starts' );
await shot( 'demo' );
await plugin.locator( '.mm-name', { hasText: 'plugins' } ).click();
await plugin.locator( '.mm-name', { hasText: 'bakery-hours' } ).click();
await plugin.locator( '.mm-name', { hasText: 'bakery-hours.php' } ).click();
await plugin.locator( '.CodeMirror' ).waitFor();
await plugin.locator( '.CodeMirror' ).evaluate( ( el ) => el.CodeMirror.setValue( el.CodeMirror.getValue().replace( "15';", "15'" ) ) );
await plugin.getByRole( 'button', { name: 'Save', exact: true } ).click();
await plugin.getByLabel( 'Password' ).fill( 'password' );
await plugin.getByRole( 'button', { name: 'Unlock', exact: true } ).click();
await plugin.locator( '.components-notice__content', { hasText: 'PHP syntax error' } ).waitFor( { timeout: 20000 } );
await shot( 'demo-syntax' );
await plugin.getByRole( 'button', { name: 'Close' } ).first().click();
await plugin.getByRole( 'button', { name: 'Discard' } ).click();
await plugin.getByRole( 'button', { name: 'Storage', exact: true } ).click();
await plugin.locator( '.mm-files', { hasText: 'site-backup-2024.zip' } ).first().waitFor( { timeout: 30000 } );
console.log( 'ok   live demo: refuses broken PHP, finds the leftover backup' );

for ( const width of [ 768, 390, 320 ] ) {
	await page.setViewportSize( { width, height: 844 } );
	await page.goto( base );
	await settle();
	assert.ok( await page.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), `no sideways scrolling at ${ width }px` );
	await shot( 'w' + width, { fullPage: true } );
}
console.log( 'ok   small screens' );
await browser.close();
if ( problems.length ) {
	console.log( 'Problems:\n- ' + [ ...new Set( problems ) ].join( '\n- ' ) );
	process.exit( 1 );
}
console.log( 'All website checks passed.' );
