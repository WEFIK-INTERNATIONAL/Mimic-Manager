/**
 * Clicks through the screen of Wefik Storage Cleaner in a real browser. scripts/storage-cleaner.sh starts WordPress and then this.
 * Usage: WP_URL=http://localhost:8931 CONTAINER=<name> node e2e/storage-cleaner.e2e.mjs [folder for screenshots]
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.WP_URL;
const shots = process.argv[ 2 ];
const shell = ( script ) => execFileSync( 'docker', [ 'exec', '-u', 'www-data', process.env.CONTAINER, 'sh', '-c', script ], { encoding: 'utf8' } ).trim();
const exists = ( file ) => shell( `cd wp-content; test -e '${ file }' && echo yes || echo no` ) === 'yes';

// Files with a size but without content, so nothing large is written.
const old = 'uploads/2019/harbourbakery-old-site.zip';
const dump = 'uploads/harbourbakery.sql';
const first = 'updraft/backup_2025-03-03-0412_Harbour_Bakery_5b0c7f1a22de-uploads.zip';
const last = 'updraft/backup_2026-12-27-0405_Harbour_Bakery_91e4d3aa70bc-uploads.zip';
const film = 'uploads/2026/11/bakery-tour.mp4';
for ( const [ file, size, time ] of [
	[ old, '640M', '2019-05-02' ], [ dump, '96M', '2022-08-14' ], [ first, '812M', '2025-03-03' ], [ last, '1100M', '2026-12-27' ], [ 'debug.log', '310M', '2026-12-29' ],
	[ 'ai1wm-backups/harbourbakery-20240611-070512-k3v9xq.wpress', '1900M', '2024-06-11' ], [ film, '420M', '2026-11-08' ],
	[ 'uploads/2026/12/christmas-market-original.jpg', '24M', '2026-12-05' ], [ 'uploads/2026/10/sourdough-course.pdf', '61M', '2026-10-19' ], [ 'themes/harbour/assets/hero.jpg', '18M', '2026-04-02' ],
] ) {
	shell( `cd wp-content; mkdir -p "$(dirname '${ file }')" && truncate -s ${ size } '${ file }' && touch -d ${ time } '${ file }'` );
}
shell( `wp eval 'wp_insert_attachment( [ "post_title" => "Bakery tour", "post_mime_type" => "video/mp4" ], "${ film.slice( 8 ) }" );'` );

const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome' } );
const page = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
page.setDefaultTimeout( 20000 );
const problems = [];
let expected = 0;
page.on( 'pageerror', ( e ) => problems.push( 'page error: ' + e.message ) );
page.on( 'console', ( m ) => {
	if ( [ 'error', 'warning' ].includes( m.type() ) && ! /JQMIGRATE/.test( m.text() ) && ! ( /Failed to load resource/.test( m.text() ) && expected-- > 0 ) ) {
		problems.push( m.type() + ': ' + m.text().slice( 0, 300 ) );
	}
} );
const shot = async ( name ) => shots && await page.waitForTimeout( 900 ) === undefined && page.screenshot( { path: path.join( shots, name + '.png' ), fullPage: true } );
// What fits on a screen, for the page on WordPress.org.
const picture = async ( name, heading ) => {
	if ( shots ) {
		await page.getByRole( 'heading', { name: heading } ).evaluate( ( el ) => window.scrollTo( 0, el.getBoundingClientRect().top + window.scrollY - 72 ) );
		await page.waitForTimeout( 900 );
		await page.screenshot( { path: path.join( shots, name + '.png' ) } );
	}
};
const button = ( name ) => page.getByRole( 'button', { name } );
const row = ( file ) => page.getByRole( 'row' ).filter( { hasText: file } );
const toast = ( text ) => page.locator( '.components-snackbar', { hasText: text } ).first().waitFor();
const measured = () => button( 'Measure again' ).waitFor();

const step = async ( name, run ) => {
	const start = Date.now();
	try {
		await run();
		console.log( `ok   ${ name } (${ Date.now() - start } ms)` );
	} catch ( e ) {
		console.log( `FAIL ${ name }\n     ${ e.message.split( '\n' ).slice( 0, 6 ).join( '\n     ' ) }` );
		problems.push( 'step failed: ' + name );
		await shot( 'FAIL-' + name.replace( /\W+/g, '-' ) );
	}
};

await page.goto( base + '/wp-login.php' );
await page.fill( '#user_login', 'admin' );
await page.fill( '#user_pass', 'admin-local-test' );
await page.click( '#wp-submit' );
await page.waitForURL( /wp-admin/ );

await step( 'the Plugins screen and the menu lead to it', async () => {
	// On a network, a plugin for all sites is not listed on the Plugins screen of one site.
	await page.goto( base + ( process.env.MULTISITE ? '/wp-admin/tools.php?page=wefik-storage-cleaner' : '/wp-admin/plugins.php' ) );
	if ( ! process.env.MULTISITE ) {
		await page.locator( 'tr[data-plugin^="wefik-storage-cleaner/"]' ).getByRole( 'link', { name: 'Open' } ).click();
	}
	await page.getByRole( 'heading', { name: 'Storage Cleaner', level: 1 } ).waitFor();
	assert.equal( await page.locator( '#adminmenu .current a', { hasText: 'Storage Cleaner' } ).count(), 1 );
	await measured();
} );

await step( 'leftovers are found, with a reason', async () => {
	await shot( '1-overview' );
	await picture( 'screenshot-1', 'Storage Cleaner' );
	for ( const [ file, text ] of [ [ old, 'Large archive' ], [ dump, 'Copy of a database' ], [ 'debug.log', 'Log file' ], [ first, 'Backup made by UpdraftPlus.' ], [ last, 'the newest one there' ], [ last, 'not on this hosting' ] ] ) {
		assert.match( await row( file ).innerText(), new RegExp( text ), file );
	}
	assert.doesNotMatch( await row( first ).innerText(), /newest/ );
	assert.equal( await page.getByRole( 'region', { name: 'Worth a look' } ).getByText( 'bakery-tour.mp4' ).count(), 0 );
	assert.match( await page.getByRole( 'link', { name: /bakery-tour/ } ).getAttribute( 'href' ), /post\.php\?post=\d+&action=edit$/ );
} );

await step( 'move two files, undo', async () => {
	assert.ok( await button( 'Move to the trash' ).isDisabled() );
	await page.getByLabel( old ).check();
	await page.getByLabel( dump ).check();
	await button( /^Move 2 files to the trash \(736 MB\)$/ ).click();
	await toast( '2 files moved to the trash.' );
	await page.getByRole( 'heading', { name: /^Trash/ } ).waitFor();
	assert.deepEqual( [ exists( old ), exists( dump ) ], [ false, false ] );
	await measured();
	await shot( '2-trash' );
	await picture( 'screenshot-2', /^Trash/ );
	await button( 'Undo' ).click();
	await toast( '2 files restored.' );
	assert.deepEqual( [ exists( old ), exists( dump ) ], [ true, true ] );
	await measured();
	await row( old ).waitFor();
	assert.equal( await page.getByRole( 'checkbox', { checked: true } ).count(), 0, 'nothing is chosen any more' );
	assert.equal( await page.getByRole( 'heading', { name: /^Trash/ } ).count(), 0 );
} );

await step( 'with the keyboard only: move, restore after a reload', async () => {
	await page.getByLabel( old ).focus();
	await page.keyboard.press( 'Space' );
	const move = button( /^Move 1 file to the trash/ );
	for ( let i = 0; i < 12 && ! await move.evaluate( ( el ) => el === document.activeElement ); i++ ) {
		await page.keyboard.press( 'Tab' );
	}
	await page.keyboard.press( 'Enter' );
	await toast( '1 file moved to the trash.' );
	assert.match( await page.evaluate( () => document.activeElement.textContent ), /^Worth a look/ );
	await page.reload();
	await button( `Restore ${ old }` ).focus();
	await page.keyboard.press( 'Enter' );
	await toast( `Restored to ${ old }` );
	assert.ok( exists( old ) );
} );

await step( 'delete for good, but only after a question', async () => {
	await measured();
	await page.getByLabel( dump ).check();
	await button( /^Move 1 file/ ).click();
	await button( `Delete ${ dump } for good` ).click();
	const dialog = page.getByRole( 'dialog' );
	assert.match( await dialog.innerText(), /harbourbakery\.sql \(96 MB\) will be deleted\. You cannot undo this\./ );
	await shot( '3-question' );
	await dialog.getByRole( 'button', { name: 'Cancel' } ).click();
	await button( 'Empty trash' ).click();
	await dialog.getByRole( 'button', { name: 'Delete for good' } ).click();
	await toast( 'Deleted for good. 96 MB are free again.' );
	await page.getByRole( 'heading', { name: /^Trash/ } ).waitFor( { state: 'detached' } );
	assert.deepEqual( shell( 'ls -A wp-content/uploads/wefik-storage-cleaner-*/' ).split( '\n' ), [ '.htaccess', 'index.php', 'web.config' ] );
} );

await step( 'a file that is gone: clear message, the others still move', async () => {
	await measured();
	await page.getByLabel( old ).check();
	await page.getByLabel( first ).check();
	shell( `rm 'wp-content/${ old }'` ); // Only in the disposable WordPress.
	expected = 1;
	await button( /^Move 2 files/ ).click();
	await toast( '1 file moved to the trash.' );
	await page.locator( '.components-notice.is-error', { hasText: 'This file does not exist any more.' } ).waitFor();
	assert.equal( exists( first ), false );
	await measured();
	assert.equal( await row( old ).count(), 0 );
} );

await step( 'after a failure it can be tried again, and the message goes away', async () => {
	expected = 1;
	await page.route( /wefik-storage-cleaner(\/|%2F)v1(\/|%2F)report/, ( route ) => route.fulfill( { status: 500, contentType: 'application/json', body: '{"code":"x","message":"The server is tired."}' } ), { times: 1 } );
	await page.reload();
	await page.locator( '.components-notice.is-error', { hasText: 'The server is tired.' } ).waitFor();
	await button( 'Try again' ).click();
	await measured();
	assert.equal( await page.locator( '.components-notice.is-error' ).count(), 0 );
} );

await step( 'small screens: nothing is wider than the page', async () => {
	await page.setViewportSize( { width: 360, height: 800 } );
	await page.reload();
	await measured();
	await shot( '4-phone' );
	assert.ok( await page.evaluate( () => document.documentElement.scrollWidth - window.innerWidth ) <= 0 );
} );

await browser.close();
if ( problems.length ) {
	console.log( '\nProblems:\n- ' + problems.join( '\n- ' ) );
	process.exit( 1 );
}
console.log( 'All browser checks passed.' );
