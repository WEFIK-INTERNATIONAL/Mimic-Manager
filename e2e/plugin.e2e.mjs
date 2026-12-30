/**
 * Clicks through every plugin screen in a real browser against a disposable WordPress.
 * Usage: WP_URL=http://localhost:8931 node e2e/plugin.e2e.mjs [screenshot folder]
 * MM_GROUP=files, site or mobile runs one group; they do not depend on each other.
 * MM_GROUP=update needs the WordPress of "scripts/plugin/test.sh update" and only runs when asked for.
 * scripts/plugin/test.sh starts a suitable WordPress and runs this.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.WP_URL || 'http://localhost:8931';
const password = process.env.WP_PASSWORD || 'admin-local-test';
const shots = process.argv[ 2 ];
const work = fs.mkdtempSync( path.join( os.tmpdir(), 'mm-e2e-' ) );
const stamp = process.env.MM_STAMP || 'e2e-' + Date.now();

const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome' } );
const context = await browser.newContext( { viewport: { width: 1400, height: 900 }, acceptDownloads: true } );
const page = await context.newPage();
const problems = [];
let expected = 0;
page.on( 'pageerror', ( e ) => problems.push( 'page error: ' + e.stack ) );
page.on( 'console', ( m ) => {
	// Refused requests are logged by the browser; steps that provoke one say so through `expected`.
	if ( [ 'error', 'warning' ].includes( m.type() ) && ! /JQMIGRATE/.test( m.text() ) ) {
		if ( /Failed to load resource/.test( m.text() ) && expected > 0 ) {
			expected--;
		} else {
			problems.push( m.type() + ': ' + m.text().slice( 0, 300 ) );
		}
	}
} );

const screen = ( name ) => page.goto( `${ base }/wp-admin/admin.php?page=mimic-manager${ name === 'files' ? '' : '-' + name }` );
const shot = async ( name ) => {
	if ( shots ) {
		await page.waitForTimeout( 400 );
		await page.screenshot( { path: path.join( shots, name + '.png' ) } );
	}
};
const button = ( name, scope = page ) => scope.getByRole( 'button', { name, exact: true } );
const row = ( name ) => page.locator( '.mm-table tbody tr' ).filter( { has: page.locator( '.mm-name span', { hasText: new RegExp( '^' + name.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) + '$' ) } ) } );
const menu = async ( name, action ) => {
	await row( name ).getByRole( 'button', { name: `Actions for ${ name }` } ).click();
	await page.getByRole( 'menuitem', { name: action, exact: true } ).click();
};
const toast = ( text ) => page.locator( '.components-snackbar', { hasText: text } ).first().waitFor();
const fill = async ( label, value, submit ) => {
	const dialog = page.getByRole( 'dialog' );
	await dialog.getByLabel( label ).fill( value );
	await button( submit, dialog ).click();
	await dialog.waitFor( { state: 'hidden' } );
};
const broken = new Set();
const step = async ( name, run ) => {
	const area = /^(files|editor)/.test( name ) ? 'files' : /^small/.test( name ) ? 'mobile' : /^update/.test( name ) ? 'update' : 'site';
	if ( ( process.env.MM_GROUP || ( area === 'update' ? '' : area ) ) !== area ) {
		return;
	}
	if ( area === 'files' && broken.has( area ) ) {
		console.log( `skip ${ name }: an earlier step it builds on failed` );
		return;
	}
	const start = Date.now();
	try {
		await run();
		console.log( `ok   ${ name } (${ Date.now() - start } ms)` );
	} catch ( e ) {
		console.log( `FAIL ${ name }\n     ${ e.message.split( '\n' ).slice( 0, 6 ).join( '\n     ' ) }` );
		broken.add( area );
		problems.push( 'step failed: ' + name );
		await page.screenshot( { path: path.join( shots || work, 'FAIL-' + name.replace( /\W+/g, '-' ) + '.png' ) } );
		await page.keyboard.press( 'Escape' );
	}
};

await page.goto( base + '/wp-login.php' );
await page.fill( '#user_login', 'admin' );
await page.fill( '#user_pass', password );
// The first load of the dashboard on a new site is slow.
await page.click( '#wp-submit' );
await page.waitForURL( /wp-admin/ );
page.setDefaultTimeout( 8000 );

await step( 'files: opens locked, asks for the password when needed', async () => {
	await screen( 'files' );
	await row( 'uploads' ).waitFor();
	await button( 'New' ).click();
	await page.getByRole( 'menuitem', { name: 'Folder', exact: true } ).click();
	await page.getByRole( 'dialog' ).getByLabel( 'Name' ).fill( stamp );
	await button( 'Create', page.getByRole( 'dialog' ) ).click();
	const unlock = page.getByRole( 'dialog', { name: 'Unlock editing' } );
	await unlock.getByLabel( 'Password' ).fill( 'wrong' );
	expected++;
	await button( 'Unlock', unlock ).click();
	await unlock.locator( '.components-notice__content', { hasText: 'not correct' } ).waitFor();
	await unlock.getByLabel( 'Password' ).fill( password );
	await button( 'Unlock', unlock ).click();
	await row( stamp ).waitFor();
	await page.getByText( 'Editing unlocked' ).waitFor();
	await shot( 'files' );
} );

await step( 'files: address follows the folder, Back returns', async () => {
	await row( stamp ).locator( '.mm-name' ).click();
	await page.getByText( 'This folder is empty.' ).waitFor();
	assert.match( page.url(), new RegExp( stamp ) );
	await page.goBack();
	await row( stamp ).waitFor();
	await page.goForward();
	await page.getByText( 'This folder is empty.' ).waitFor();
} );

await step( 'files: upload in pieces, keep both, replace', async () => {
	const big = path.join( work, 'big.bin' );
	fs.writeFileSync( big, Buffer.alloc( 7 * 1024 * 1024, 'mimic!' ) );
	fs.writeFileSync( path.join( work, 'notes.txt' ), 'first' );
	await page.locator( 'input[type=file]' ).setInputFiles( [ big, path.join( work, 'notes.txt' ) ] );
	await toast( '2 files uploaded.' );
	await row( 'big.bin' ).getByText( '7 MB' ).waitFor();
	fs.writeFileSync( path.join( work, 'notes.txt' ), 'second' );
	await page.locator( 'input[type=file]' ).setInputFiles( path.join( work, 'notes.txt' ) );
	await button( 'Keep both' ).click();
	await row( 'notes-2.txt' ).waitFor();
	await page.locator( 'input[type=file]' ).setInputFiles( path.join( work, 'notes.txt' ) );
	await button( 'Replace' ).click();
	await toast( '1 file uploaded.' );
	const [ download ] = await Promise.all( [ page.waitForEvent( 'download' ), menu( 'notes.txt', 'Download' ) ] );
	assert.equal( fs.readFileSync( await download.path(), 'utf8' ), 'second' );
	const [ whole ] = await Promise.all( [ page.waitForEvent( 'download' ), menu( 'big.bin', 'Download' ) ] );
	assert.ok( fs.readFileSync( await whole.path() ).equals( fs.readFileSync( big ) ), 'large file arrives intact' );
} );

await step( 'editor: save, syntax error, compare, restore', async () => {
	await button( 'New' ).click();
	await page.getByRole( 'menuitem', { name: 'File', exact: true } ).click();
	await fill( 'Name', 'hello.php', 'Create' );
	await row( 'hello.php' ).locator( '.mm-name' ).click();
	const editor = page.getByRole( 'dialog' ).first();
	const type = async ( text ) => {
		await editor.locator( '.CodeMirror' ).evaluate( ( el, value ) => el.CodeMirror.setValue( value ), text );
		await editor.locator( '.CodeMirror' ).click();
	};
	await type( '<?php\necho "one";\n' );
	await page.keyboard.press( 'Control+s' );
	await editor.locator( '.components-notice__content', { hasText: 'Saved.' } ).waitFor();
	await type( '<?php\necho "two" oops;\n' );
	expected++;
	await button( 'Save', editor ).click();
	await editor.locator( '.components-notice__content', { hasText: 'syntax error on line 2' } ).waitFor();
	await type( '<?php\necho "two";\n' );
	await button( 'Save', editor ).click();
	await editor.locator( '.components-notice__content', { hasText: 'Saved.' } ).waitFor();
	await button( 'Backups (2)', editor ).click();
	await editor.getByRole( 'button', { name: 'Compare' } ).first().click();
	await page.locator( '.mm-diff', { hasText: 'one' } ).waitFor();
	await shot( 'editor-compare' );
	await page.keyboard.press( 'Escape' );
	await page.locator( '.mm-diff' ).waitFor( { state: 'hidden' } );
	await shot( 'editor' );
	await editor.getByRole( 'button', { name: 'Restore' } ).first().click();
	await editor.locator( '.components-notice__content', { hasText: 'Backup restored' } ).waitFor();
	assert.match( await editor.locator( '.CodeMirror' ).innerText(), /one/ );
	await type( 'unsaved' );
	await button( 'Close', editor ).first().click();
	await page.getByText( 'This file has changes that are not saved.' ).waitFor();
	await button( 'Cancel' ).click();
	assert.match( await editor.locator( '.CodeMirror' ).innerText(), /unsaved/, 'cancelling keeps the edits' );
	await button( 'Close', editor ).first().click();
	await button( 'Discard' ).click();
	await page.getByRole( 'dialog' ).waitFor( { state: 'hidden' } );
} );

await step( 'files: rename, permissions, details, duplicate', async () => {
	// As on a server that cannot load its own pages.
	await page.route( /files(%2F|\/)rename/, async ( route ) => {
		const response = await route.fetch();
		await route.fulfill( { response, json: { ...await response.json(), guard: 'unverified' } } );
	}, { times: 1 } );
	await menu( 'hello.php', 'Rename' );
	await fill( 'New name', 'renamed.php', 'Rename' );
	await row( 'renamed.php' ).waitFor();
	const warning = page.locator( '.mm-error', { hasText: 'could not load your site to check it' } );
	await warning.getByRole( 'button' ).click();
	await warning.waitFor( { state: 'hidden' } );
	await menu( 'renamed.php', 'Permissions' );
	await page.getByRole( 'dialog' ).getByLabel( 'Group: Read' ).uncheck();
	await shot( 'permissions' );
	await button( 'Save permissions' ).click();
	await row( 'renamed.php' ).getByText( '604' ).waitFor();
	await menu( 'renamed.php', 'Details' );
	await page.getByText( 'SHA-256' ).waitFor();
	await button( 'Close', page.locator( '.mm-dialog-actions' ) ).click();
	// A file that is not text cannot be opened in the editor, so its earlier versions are here.
	const big = fs.readFileSync( path.join( work, 'big.bin' ) );
	fs.writeFileSync( path.join( work, 'big.bin' ), 'replaced by mistake' );
	await page.locator( 'input[type=file]' ).setInputFiles( path.join( work, 'big.bin' ) );
	await button( 'Replace' ).click();
	await row( 'big.bin' ).getByText( '19 B' ).waitFor();
	await menu( 'big.bin', 'Details' );
	await shot( 'details-backups' );
	await button( 'Restore', page.locator( '.mm-backups' ) ).click();
	await toast( 'Backup restored.' );
	await row( 'big.bin' ).getByText( '7 MB' ).waitFor();
	const [ restored ] = await Promise.all( [ page.waitForEvent( 'download' ), menu( 'big.bin', 'Download' ) ] );
	assert.ok( fs.readFileSync( await restored.path() ).equals( big ), 'the old version is back' );
	await menu( 'renamed.php', 'Duplicate' );
	await row( 'renamed-2.php' ).waitFor();
} );

await step( 'files: compress, extract, move, cut and paste', async () => {
	await row( 'notes.txt' ).getByRole( 'checkbox' ).check();
	await row( 'renamed.php' ).getByRole( 'checkbox' ).check();
	await page.getByRole( 'region', { name: 'Selected items' } ).getByRole( 'button', { name: 'Compress' } ).click();
	await fill( 'Archive name', 'pack.zip', 'Compress' );
	await row( 'pack.zip' ).waitFor();
	await menu( 'pack.zip', 'Extract' );
	await row( 'pack' ).waitFor();
	await menu( 'notes-2.txt', 'Move or copy to…' );
	await page.locator( '.mm-picker' ).getByRole( 'button', { name: 'pack', exact: true } ).waitFor( { state: 'attached', timeout: 3000 } ).catch( () => page.locator( '.mm-picker' ).getByRole( 'button', { name: `Show folders in ${ stamp }` } ).click() );
	await page.locator( '.mm-picker' ).getByRole( 'button', { name: 'pack', exact: true } ).click();
	await shot( 'move' );
	await button( 'Move here' ).click();
	await row( 'notes-2.txt' ).waitFor( { state: 'hidden' } );
	await row( 'renamed-2.php' ).getByRole( 'checkbox' ).check();
	await page.keyboard.press( 'Control+x' );
	await row( 'pack' ).locator( '.mm-name' ).click();
	await row( 'notes-2.txt' ).waitFor();
	await button( 'Paste 1 item' ).click();
	await row( 'renamed-2.php' ).waitFor();
	await page.locator( '.mm-crumbs' ).getByRole( 'button', { name: stamp } ).click();
	await row( 'pack.zip' ).waitFor();
} );

await step( 'files: right-click menu, trash, undo, trash tab', async () => {
	await row( 'big.bin' ).click( { button: 'right' } );
	await shot( 'context-menu' );
	await page.getByRole( 'menuitem', { name: 'Move to trash' } ).click();
	await toast( '1 item moved to the trash.' );
	await row( 'big.bin' ).waitFor( { state: 'hidden' } );
	await button( 'Undo' ).click();
	await row( 'big.bin' ).waitFor();
	await row( 'big.bin' ).getByRole( 'checkbox' ).check();
	await page.keyboard.press( 'Delete' );
	await row( 'big.bin' ).waitFor( { state: 'hidden' } );
	await button( 'Trash' ).click();
	const item = page.locator( 'tr', { hasText: stamp + '/big.bin' } ).first();
	await shot( 'trash' );
	await button( 'Delete for good', item ).click();
	await button( 'Delete for good', page.getByRole( 'dialog' ) ).click();
	await item.waitFor( { state: 'hidden' } );
	await button( 'Activity' ).click();
	await page.getByText( `Deleted for good ${ stamp }/big.bin` ).first().waitFor();
	await button( 'Files' ).click();
} );

await step( 'files: quick deletions each keep their Undo', async () => {
	await page.reload();
	for ( const name of [ 'notes.txt', 'pack.zip' ] ) {
		await menu( name, 'Move to trash' );
		await row( name ).waitFor( { state: 'hidden' } );
	}
	assert.equal( await button( 'Undo' ).count(), 2 );
	await button( 'Undo' ).first().click();
	await row( 'notes.txt' ).waitFor();
	await button( 'Undo' ).last().click();
	await row( 'pack.zip' ).waitFor();
} );

await step( 'files: a change that crashes the site is undone', async () => {
	await page.locator( '.mm-tree' ).getByRole( 'button', { name: 'themes', exact: true } ).click();
	const theme = await page.evaluate( async () => ( await window.wp.apiFetch( { path: '/wp/v2/themes?status=active' } ) )[ 0 ].stylesheet );
	await row( theme ).locator( '.mm-name' ).click();
	await row( 'functions.php' ).locator( '.mm-name' ).click();
	const editor = page.getByRole( 'dialog' ).first();
	const code = editor.locator( '.CodeMirror' );
	const append = ( text ) => code.evaluate( ( el, extra ) => el.CodeMirror.setValue( el.CodeMirror.getValue().trimEnd() + '\n' + extra + '\n' ), text );
	await code.waitFor();
	const original = await code.evaluate( ( el ) => el.CodeMirror.getValue() );
	await append( '// harmless' );
	await button( 'Save', editor ).click();
	await editor.getByText( 'Your site was loaded afterwards and still works.' ).waitFor( { timeout: 20000 } );
	// One error on the public site, one only in wp-admin.
	for ( const bad of [ 'mm_missing_function();', "add_action( 'admin_init', 'mm_missing_function' );" ] ) {
		await append( bad );
		expected++;
		await button( 'Save', editor ).click();
		await editor.getByText( 'This change caused a fatal error, so it was undone' ).waitFor( { timeout: 20000 } );
		await shot( 'undone' );
		assert.equal( ( await context.request.get( base + '/' ) ).status(), 200 );
		assert.equal( ( await context.request.get( base + '/wp-admin/' ) ).status(), 200 );
		await editor.locator( '.components-notice' ).getByRole( 'button' ).click();
		await code.evaluate( ( el, text ) => el.CodeMirror.setValue( text ), original + '// harmless\n' );
	}
	await code.evaluate( ( el, text ) => el.CodeMirror.setValue( text ), original );
	await button( 'Save', editor ).click();
	await editor.getByText( 'still works' ).waitFor( { timeout: 20000 } );
	await button( 'Close', editor ).first().click();
	await page.locator( '.mm-crumbs' ).getByRole( 'button', { name: 'wp-content' } ).click();
	await row( stamp ).locator( '.mm-name' ).click();
	await row( 'pack.zip' ).waitFor();
} );

await step( 'files: code PHP keeps in memory cannot hide a crash', async () => {
	// test.sh made this plugin. Its files are old enough for PHP to keep their compiled code, as on a real site.
	const folder = 'plugins/mm-cached';
	const bad = '<?php\nmm_missing_function();\n';
	const call = ( route, data ) => page.evaluate( async ( [ route, data ] ) => {
		let options = { data };
		if ( data.piece ) {
			options = { body: new FormData() };
			Object.entries( data ).forEach( ( [ name, value ] ) => options.body.append( name, name === 'piece' ? new Blob( [ value ] ) : value ) );
		}
		return window.wp.apiFetch( { path: '/mimic-manager/v1/files/' + route, method: 'POST', ...options } ).then( () => 'accepted', ( e ) => e.code );
	}, [ route, data ] );
	const { hash } = await page.evaluate( ( file ) => window.wp.apiFetch( { path: '/mimic-manager/v1/files/content?path=' + file } ), folder + '/edited.inc' );
	const ways = {
		'editing a file': [ 'content', { path: folder + '/edited.inc', content: bad, hash } ],
		'replacing a file': [ 'upload', { id: 'a'.repeat( 32 ), offset: 0, size: bad.length, name: 'replaced.php', path: folder, replace: 1, piece: bad } ],
		'trashing a file': [ 'trash', { items: [ folder + '/trashed.php' ] } ],
		'trashing a folder': [ 'trash', { items: [ folder + '/one' ] } ],
		'renaming a folder': [ 'rename', { path: folder + '/two', name: 'gone' } ],
		'moving a folder': [ 'move', { items: [ folder + '/three' ], path: 'uploads' } ],
	};
	for ( const [ way, [ route, data ] ] of Object.entries( ways ) ) {
		for ( let visit = 0; visit < 3; visit++ ) {
			assert.equal( ( await context.request.get( base + '/' ) ).status(), 200 );
		}
		expected++;
		assert.equal( await call( route, data ), 'mimic_manager_crash', way );
	}
	assert.equal( ( await context.request.get( base + '/' ) ).status(), 200 );
} );

await step( 'files: thumbnails, pins and shortcuts', async () => {
	fs.copyFileSync( new URL( '../apps/pwa/public/icon-192.png', import.meta.url ), path.join( work, 'logo.png' ) );
	await page.locator( 'input[type=file]' ).setInputFiles( path.join( work, 'logo.png' ) );
	await row( 'logo.png' ).waitFor();
	await button( 'Thumbnails' ).click();
	const image = page.locator( '.mm-grid li', { hasText: 'logo.png' } ).locator( 'img' );
	await image.scrollIntoViewIfNeeded();
	await page.waitForFunction( ( el ) => el.complete && el.naturalWidth > 0, await image.elementHandle() );
	await page.locator( '.mm-grid li', { hasText: 'pack' } ).first().getByRole( 'button', { name: 'Actions for pack', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: 'Pin to sidebar' } ).click();
	await page.locator( '.mm-grid' ).getByRole( 'checkbox', { name: 'Select logo.png' } ).check();
	await shot( 'thumbnails' );
	await page.reload();
	await page.locator( '.mm-grid' ).waitFor();
	await page.locator( '.mm-pins' ).getByRole( 'button', { name: 'pack' } ).click();
	await page.locator( '.mm-grid li', { hasText: 'notes-2.txt' } ).waitFor();
	await page.goBack();
	await button( 'List' ).click();
	await row( 'logo.png' ).waitFor();
	await page.locator( 'h1' ).click();
	await page.keyboard.press( '?' );
	await page.getByRole( 'dialog', { name: 'Keyboard shortcuts' } ).waitFor();
	await shot( 'shortcuts' );
	await page.keyboard.press( 'Escape' );
	await page.getByRole( 'dialog' ).waitFor( { state: 'hidden' } );
	await page.locator( 'h1' ).click();
	await page.keyboard.press( '/' );
	assert.equal( await page.evaluate( () => document.activeElement.type ), 'search' );
} );

await step( 'files: storage finds large and leftover files', async () => {
	fs.writeFileSync( path.join( work, 'old-backup.zip' ), Buffer.alloc( 3 * 1024 * 1024, 'x' ) );
	await page.locator( 'input[type=file]' ).setInputFiles( path.join( work, 'old-backup.zip' ) );
	await row( 'old-backup.zip' ).waitFor();
	await button( 'Storage' ).click();
	const found = page.locator( '.mm-card', { hasText: 'Worth a look' } ).locator( 'li', { hasText: 'old-backup.zip' } );
	await found.waitFor();
	await shot( 'storage' );
	await found.getByRole( 'button', { name: /Move .* to the trash/ } ).click();
	await toast( '1 item moved to the trash.' );
	await found.waitFor( { state: 'hidden' } );
	await page.locator( '.mm-card', { hasText: 'By area' } ).getByRole( 'button', { name: stamp } ).first().click();
	await row( 'logo.png' ).waitFor();
} );

await step( 'files: search names and contents', async () => {
	await row( 'renamed.php' ).waitFor();
	await page.getByRole( 'searchbox', { name: 'Search this folder' } ).fill( 'second' );
	await page.getByText( 'Nothing matches your search.' ).waitFor();
	await page.getByLabel( 'Look inside files' ).check();
	await row( 'notes.txt' ).first().waitFor();
	await shot( 'search' );
	await page.getByLabel( 'Look inside files' ).uncheck();
	await page.getByRole( 'searchbox', { name: 'Search this folder' } ).fill( '' );
	await row( 'renamed.php' ).waitFor();
} );

await step( 'files: active plugin is locked, locking stops changes', async () => {
	await screen( 'files' );
	await row( 'plugins' ).locator( '.mm-name' ).click();
	await row( 'mimic-manager' ).getByRole( 'button' ).last().click();
	await page.getByText( 'This belongs to Mimic Manager itself.' ).waitFor();
	assert.equal( await page.getByRole( 'menuitem', { name: 'Move to trash' } ).count(), 0 );
	await page.keyboard.press( 'Escape' );
	await button( 'Lock now' ).click();
	await button( 'Unlock editing' ).waitFor();
	await page.locator( '.mm-crumbs' ).getByRole( 'button', { name: 'wp-content' } ).click();
	// The Delete key explains itself at once, instead of asking for the password first.
	await row( 'plugins' ).getByRole( 'checkbox' ).check();
	await page.keyboard.press( 'Delete' );
	await page.locator( '.mm-error', { hasText: 'plugins: WordPress needs this folder.' } ).waitFor();
	assert.equal( await page.getByRole( 'dialog' ).count(), 0 );
	await row( 'plugins' ).getByRole( 'checkbox' ).uncheck();
	// Backing out of the password keeps the selection.
	await row( stamp ).getByRole( 'checkbox' ).check();
	await page.keyboard.press( 'Delete' );
	await button( 'Cancel', page.getByRole( 'dialog', { name: 'Unlock editing' } ) ).click();
	await page.getByRole( 'dialog' ).waitFor( { state: 'hidden' } );
	assert.ok( await row( stamp ).getByRole( 'checkbox' ).isChecked(), 'still selected' );
	await row( stamp ).getByRole( 'checkbox' ).uncheck();
	await menu( stamp, 'Move to trash' );
	await page.getByRole( 'dialog', { name: 'Unlock editing' } ).getByLabel( 'Password' ).fill( password );
	await button( 'Unlock', page.getByRole( 'dialog' ) ).click();
	await toast( '1 item moved to the trash.' );
	await row( stamp ).waitFor( { state: 'hidden' } );
} );

await step( 'images: convert, alt text, remove', async () => {
	await screen( 'images' );
	const item = page.locator( '.mm-images tbody tr' ).first();
	await item.waitFor();
	const start = page.getByRole( 'button', { name: /^Convert \d+ image/ } );
	if ( await start.count() ) {
		await start.click();
		await page.getByRole( 'button', { name: 'Everything is converted' } ).waitFor( { timeout: 60000 } );
	}
	await item.getByText( 'smaller' ).waitFor();
	await item.getByRole( 'textbox' ).fill( 'Sunrise over the harbour' );
	await button( 'Save', item ).click();
	await toast( 'Alt text saved.' );
	await shot( 'images' );
	await button( 'Remove WebP', item ).click();
	await item.getByText( 'Not converted' ).waitFor();
	await button( 'Convert', item ).click();
	await item.getByText( 'smaller' ).waitFor();
} );

await step( 'speed: a switch changes the measured page', async () => {
	await screen( 'speed' );
	await page.getByText( 'Script files' ).waitFor();
	const toggle = page.getByLabel( 'Remove the emoji script' );
	const was = await toggle.isChecked();
	await toggle.click();
	await toast( 'Saved. Your home page still loads.' );
	await page.getByRole( 'columnheader', { name: 'Before' } ).waitFor();
	await shot( 'speed' );
	await page.reload();
	assert.equal( await page.getByLabel( 'Remove the emoji script' ).isChecked(), ! was );
	await page.getByLabel( 'Remove the emoji script' ).click();
	await toast( 'Saved. Your home page still loads.' );
} );

await step( 'seo: fill a description', async () => {
	await screen( 'seo' );
	await page.getByLabel( 'Show' ).selectOption( '' );
	const card = page.locator( '.mm-seo' ).first();
	await card.waitFor();
	await card.getByLabel( 'Search description' ).fill( '' );
	await button( 'Use opening text', card ).click();
	assert.ok( ( await card.getByLabel( 'Search description' ).inputValue() ).length > 20 );
	await card.getByLabel( 'Search title' ).fill( stamp );
	await card.locator( '.mm-preview-title', { hasText: stamp } ).waitFor();
	await button( 'Save', card ).click();
	await toast( 'Saved.' );
	await shot( 'seo' );
	const html = await ( await context.request.get( await card.getByRole( 'link', { name: 'View' } ).getAttribute( 'href' ) ) ).text();
	assert.match( html, new RegExp( `<title>${ stamp }` ) );
	assert.match( html, /<meta name="description"/ );
} );

await step( 'replicator: every block is valid in the editor', async () => {
	await screen( 'replicator' );
	await button( 'From pasted HTML' ).click();
	await page.getByRole( 'textbox', { name: 'HTML' } ).fill( fs.readFileSync( new URL( '../test/fixtures/replicator/02-pricing.html', import.meta.url ), 'utf8' ) + '<ol><li>a<ul><li>b</li></ul></li></ol><table><thead><tr><th>x</th><th>y</th></tr></thead><tr><th>a</th><td>b</td></tr></table><img src="b.png" alt="B"><blockquote>q</blockquote><hr><pre>code  x</pre><img src="https://example.com/a.png" alt="A &quot;b&quot;"><h4>Deep <em>head</em></h4><a class="btn" href="https://example.com/?a=1&b=2">Go</a>' );
	await button( 'Convert to blocks' ).click();
	const made = await page.getByText( 'Blocks made:' ).innerText();
	for ( const name of [ 'heading', 'paragraph', 'button', 'columns', 'list', 'table', 'quote', 'separator', 'preformatted', 'image' ] ) {
		assert.match( made, new RegExp( `\\b${ name } ×` ), made );
	}
	await page.getByLabel( 'Draft title' ).fill( stamp );
	await shot( 'replicator' );
	await button( 'Create draft page' ).click();
	const edit = await page.getByRole( 'link', { name: 'Edit the draft' } ).getAttribute( 'href' );
	const known = problems.length;
	await page.goto( edit );
	await page.waitForFunction( () => window.wp?.data?.select( 'core/block-editor' )?.getBlocks().length > 0 );
	const invalid = await page.evaluate( () => {
		const bad = [];
		const walk = ( blocks ) => blocks.forEach( ( block ) => {
			if ( ! block.isValid || [ 'core/missing', 'core/freeform', 'core/html' ].includes( block.name ) ) {
				bad.push( block.name + ': ' + block.originalContent );
			}
			walk( block.innerBlocks );
		} );
		walk( window.wp.data.select( 'core/block-editor' ).getBlocks() );
		return bad;
	} );
	assert.deepEqual( invalid, [] );
	page.once( 'dialog', ( dialog ) => dialog.accept() );
	await page.goto( 'about:blank' );
	problems.length = known; // The block editor logs its own notices, some of them late.
} );

await step( 'settings: saved and kept', async () => {
	await screen( 'settings' );
	await page.getByLabel( 'Days to keep trashed items' ).fill( '12' );
	await button( 'Save settings' ).click();
	await toast( 'Settings saved.' );
	await page.reload();
	assert.equal( await page.getByLabel( 'Days to keep trashed items' ).inputValue(), '12' );
	await page.getByLabel( 'Days to keep trashed items' ).fill( '30' );
	await button( 'Save settings' ).click();
	await toast( 'Settings saved.' );
	await shot( 'settings' );
} );

await step( 'update: only a signed version is offered and installed', async () => {
	const web = async ( mode ) => ( await page.request.get( `${ base }/?rest_route=/mm-test/web/${ mode }` ) ).json();
	const plugins = async () => page.goto( base + '/wp-admin/plugins.php' );
	const ours = page.locator( 'tr[data-plugin="mimic-manager/mimic-manager.php"]' );
	const offer = page.locator( '#mimic-manager-update' );
	const check = async () => page.goto( base + '/wp-admin/update-core.php?force-check=1' );

	await web( 'other-signature' );
	await check();
	await plugins();
	assert.match( await ours.first().innerText(), /Version 1\.0\.0/ );
	assert.equal( await offer.count(), 0, 'a wrong signature is not offered' );
	assert.ok( await web( 'good' ) > 0, 'WordPress has asked' );

	await check();
	await shot( 'updates' );
	await plugins();
	assert.match( await offer.innerText(), /new version of Mimic Manager available/ );
	await shot( 'update-offer' );
	await offer.getByRole( 'link', { name: /details/ } ).click();
	await page.frameLocator( '#TB_iframeContent' ).locator( '#section-changelog li' ).first().waitFor();
	await shot( 'update-details' );
	await page.keyboard.press( 'Escape' );

	const known = problems.length;
	await web( 'other-file' );
	await offer.getByRole( 'link', { name: 'Update Mimic Manager now' } ).click();
	await offer.getByText( 'it is not the signed file. Nothing was changed.' ).waitFor( { timeout: 30000 } );
	await shot( 'update-refused' );
	// WordPress 7.2 stumbles over every update that fails on this screen: $card is undefined in its updates.js.
	assert.deepEqual( problems.splice( known ).filter( ( problem ) => ! /updates\.updatePluginError/.test( problem ) ), [] );
	await plugins();
	assert.match( await ours.first().innerText(), /Version 1\.0\.0/ );
	await screen( 'files' );
	await button( 'Upload' ).waitFor();

	await web( 'good' );
	await plugins();
	await offer.getByRole( 'link', { name: 'Update Mimic Manager now' } ).click();
	await offer.getByText( 'Updated!' ).waitFor( { timeout: 30000 } );
	await plugins();
	assert.doesNotMatch( await ours.first().innerText(), /Version 1\.0\.0/ );
	assert.equal( await offer.count(), 0 );
	await ours.getByText( 'Deactivate', { exact: true } ).waitFor();
	await ours.getByText( 'Enable auto-updates' ).waitFor();
	await screen( 'files' );
	await button( 'Upload' ).waitFor();

	await screen( 'settings' );
	await page.getByLabel( 'Look for new versions' ).click();
	await button( 'Save settings' ).click();
	await toast( 'Settings saved.' );
	await web( 'good' );
	await check();
	await plugins();
	assert.equal( await ours.getByText( 'Enable auto-updates' ).count(), 0 );
	assert.equal( await web( 'good' ), 0, 'switched off, nobody is asked' );
} );

await step( 'small screens: nothing is wider than the page', async () => {
	await page.setViewportSize( { width: 360, height: 800 } );
	for ( const name of [ 'files', 'images', 'speed', 'seo', 'replicator', 'settings' ] ) {
		await screen( name );
		await page.locator( '#mimic-manager h1' ).waitFor();
		await page.waitForTimeout( 700 );
		await shot( 'mobile-' + name );
		const over = await page.evaluate( () => document.getElementById( 'mimic-manager' ).scrollWidth - document.getElementById( 'mimic-manager' ).clientWidth );
		assert.ok( over <= 1, `${ name } overflows by ${ over }px` );
		const cut = await page.evaluate( () => [ ...document.querySelectorAll( '.mm-top nav a, .mm-tabs button' ) ].filter( ( el ) => el.getBoundingClientRect().right > el.parentElement.getBoundingClientRect().right + 1 ).map( ( el ) => el.textContent ) );
		assert.deepEqual( cut, [], `${ name }: menu items out of sight` );
	}
} );

await browser.close();
fs.rmSync( work, { recursive: true, force: true } );
if ( problems.length ) {
	console.log( '\nProblems:\n- ' + [ ...new Set( problems ) ].join( '\n- ' ) );
	process.exit( 1 );
}
console.log( '\nAll browser checks passed.' );
