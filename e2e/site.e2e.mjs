/**
 * Checks the public website, including the live demo.
 * Usage: SITE_URL=http://localhost:3417 node e2e/site.e2e.mjs [screenshot folder]
 * GPU=1 uses the graphics card, so the home page shows its 3D scene. Without it, the still version is tested.
 * SKIP_DEMO=1 leaves out the live demo, which needs playground.wordpress.net.
 * PART=home, pages, demo or phones runs only that part, so that they can run side by side.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { verifyUpdate } from '../scripts/plugin/update-file.ts';

const base = process.env.SITE_URL || 'http://localhost:3417';
const shots = process.argv[ 2 ];
const local = base.includes( 'localhost' );
const gpu = Boolean( process.env.GPU );
const part = ( name ) => ! process.env.PART || process.env.PART === name;
const browser = await chromium.launch( { channel: process.env.PW_CHANNEL || 'chrome', args: [
	...( local ? [ '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests' ] : [] ),
	...( gpu ? [ '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist' ] : [] ),
] } );
const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
page.setDefaultTimeout( 10000 );
const problems = [];
// The demo step makes the plugin refuse a save, which the browser logs as 422.
page.on( 'pageerror', ( e ) => problems.push( e.message ) );
page.on( 'console', ( m ) => m.type() === 'error' && ! /status of 422/.test( m.text() ) && ! m.location().url.includes( 'playground' ) && problems.push( m.text() ) );
page.on( 'response', ( r ) => r.url().startsWith( base ) && r.status() >= 400 && problems.push( r.status() + ' ' + r.url() ) );
const shot = async ( name, options ) => shots && page.screenshot( { path: path.join( shots, name + '.png' ), timeout: 60000, ...options } );
/** Presses with the mouse, like a visitor. Playwright's own click scrolls the page around frames and pinned sections. */
const press = async ( target ) => {
	await target.waitFor();
	const { x, y, width, height } = await target.boundingBox();
	await target.page().mouse.click( x + width / 2, y + height / 2 );
};
const settle = async () => {
	await page.evaluate( async () => {
		for ( let y = 0; y < document.body.scrollHeight; y += 600 ) {
			window.scrollTo( { top: y, behavior: 'instant' } );
			await new Promise( ( done ) => setTimeout( done, 90 ) );
		}
		window.scrollTo( { top: 0, behavior: 'instant' } );
	} );
	await page.waitForFunction( () => [ ...document.images ].every( ( image ) => ! image.checkVisibility() || ( image.complete && image.naturalWidth ) ), null, { timeout: 30000 } );
};

/** Whether the 3D scene or the still version is showing, once that is decided. */
const mode = async () => {
	await page.waitForFunction( () => 'ready' in document.documentElement.dataset || ! document.documentElement.dataset.stage, null, { timeout: 20000 } );
	return page.evaluate( () => document.documentElement.dataset.stage || 'still' );
};
/** What is in the way of something else, or cut off. */
const collisions = () => page.evaluate( () => {
	const found = [];
	const box = ( node ) => node.getBoundingClientRect();
	const bar = [ ...document.querySelectorAll( '.top > *' ) ].filter( ( node ) => node.checkVisibility() && box( node ).width );
	bar.slice( 1 ).forEach( ( node, i ) => box( bar[ i ] ).right > box( node ).left + 0.5 && found.push( 'overlap in the bar: ' + node.textContent ) );
	for ( const name of [ 'hero', 'finale' ] ) {
		const [ section, words, still ] = [ '', '-copy', ' .still' ].map( ( part ) => box( document.querySelector( '.' + name + part ) ) );
		// In the picture, the stack begins at a fifth of the height and its shadow ends at 86%.
		if ( still.top + 0.86 * still.height > section.bottom + 1 ) {
			found.push( name + ': the picture is cut off' );
		}
		if ( window.innerWidth < 900 && still.top + 0.2 * still.height < words.bottom ) {
			found.push( name + ': the picture covers the words' );
		}
	}
	const slice = document.querySelector( '.pipe i' );
	const word = document.createRange();
	word.selectNodeContents( slice.querySelector( 'b' ).firstChild );
	if ( word.getBoundingClientRect().right > box( slice ).left + 16 * box( slice ).width ) {
		found.push( 'the file name does not fit into its block' );
	}
	return found;
} );
const rest = () => page.evaluate( () => [ '.hero-copy', '.top', '.hero h1' ].map( ( name ) => {
	const node = document.querySelector( name );
	const { x, y, width, height } = node.getBoundingClientRect();
	return [ x, y, width, height, getComputedStyle( node ).opacity ].join();
} ) );

if ( part( 'home' ) ) {
	await page.goto( base );
	assert.equal( await mode(), gpu ? '3d' : 'still' );
	await settle();
	assert.deepEqual( gpu ? [] : await collisions(), [] );
	await shot( 'top' );
	await shot( 'full', { fullPage: true } );
	const before = await rest();
	const breaker = page.locator( '.hero-copy:not(.copy) button' );
	const crashed = () => page.waitForFunction( () => getComputedStyle( document.querySelector( '.crash' ) ).opacity === '1' );
	const whole = async ( how ) => {
		await page.getByRole( 'status' ).filter( { hasText: 'The change was undone. The page is back.' } ).waitFor( { timeout: 20000 } );
		assert.deepEqual( await rest(), before, 'everything is back where it was: ' + how );
		assert.equal( await page.locator( '.copy, .time' ).count(), 0 );
	};
	await breaker.click();
	await crashed();
	assert.match( await page.locator( '.crash' ).innerText(), /critical error on this website[^]*Only an example/ );
	assert.ok( await breaker.evaluate( ( node ) => node === document.activeElement ), 'the button keeps the focus' );
	assert.equal( await breaker.innerText(), 'Undo' );
	assert.equal( await page.locator( '.hero .still' ).evaluate( ( node ) => getComputedStyle( node ).opacity ), '0', 'no yellow picture on the grey' );
	assert.equal( await page.locator( '.copy a[href$=".zip"]' ).first().evaluate( ( node ) => getComputedStyle( node ).pointerEvents ), 'auto', 'Download works in the wreck' );
	await page.waitForTimeout( 1200 );
	await shot( 'broken' );
	await whole( 'by itself' );
	// A visitor who is quicker than the scene.
	await page.goto( base, { waitUntil: 'commit' } );
	await page.waitForFunction( () => {
		const button = document.querySelector( '.hero-copy:not(.copy) button' );
		button?.click();
		return button && button.textContent !== 'Break this page';
	} );
	await crashed();
	await whole( 'after a press right at the start' );
	assert.equal( await mode(), gpu ? '3d' : 'still' );

	// Time in the visitor's hand.
	const slider = page.getByRole( 'slider', { name: 'Time since the crash' } );
	const time = () => slider.evaluate( ( node ) => node.valueAsNumber );
	await breaker.click();
	await slider.waitFor();
	await page.waitForTimeout( 700 );
	const track = await slider.boundingBox();
	const at = ( share ) => [ track.x + 14 + share * ( track.width - 28 ), track.y + track.height / 2 ];
	await page.mouse.move( ...at( await time() / 2.8 ) );
	await page.mouse.down();
	await page.mouse.move( ...at( 0.6 ), { steps: 12 } );
	await page.mouse.up();
	assert.ok( Math.abs( await time() - 1.68 ) < 0.11, 'time follows the hand' );
	await page.waitForTimeout( 2500 );
	assert.ok( Math.abs( await time() - 1.68 ) < 0.11, 'and waits for it' );
	await shot( 'held' );
	await page.mouse.move( ...at( 0.6 ) );
	await page.mouse.down();
	await page.mouse.move( ...at( 0 ), { steps: 12 } );
	await page.mouse.up();
	await whole( 'by hand' );
	await breaker.click();
	await slider.focus();
	await page.keyboard.press( 'ArrowRight' );
	assert.match( await slider.getAttribute( 'aria-valuetext' ), /^[0-3]\.\d seconds after the crash$/ );
	await page.keyboard.press( 'Home' );
	await whole( 'with the keyboard' );
	assert.ok( await breaker.evaluate( ( node ) => node === document.activeElement ), 'the focus returns to the button' );
	await breaker.click();
	await crashed();
	await page.getByRole( 'group', { name: 'Undo the crash' } ).getByRole( 'button', { name: 'Undo' } ).click();
	await whole( 'with Undo' );
	await breaker.click();
	await crashed();
	await page.keyboard.press( 'Escape' );
	await whole( 'with Escape' );
	if ( gpu ) {
		// The glass itself can be broken as well.
		await page.mouse.click( 1066, 250 );
		await slider.waitFor();
		await page.keyboard.press( 'Escape' );
		await whole( 'after a click on the glass' );
	}
	// A click by script: Playwright may scroll the page before it presses, and the position is compared below.
	await breaker.evaluate( ( node ) => node.click() );
	await slider.waitFor();
	await page.evaluate( () => {
		Object.defineProperty( document, 'hidden', { value: true, configurable: true } );
		document.dispatchEvent( new Event( 'visibilitychange' ) );
		delete document.hidden;
	} );
	assert.deepEqual( await rest(), before, 'leaving the tab ends the break' );
	console.log( `ok   the page breaks and comes back (${ gpu ? '3D' : 'still' })` );

	if ( gpu ) {
		for ( let i = 0; i < 4; i++ ) {
			await page.evaluate( ( n ) => {
				const beat = document.querySelectorAll( '[data-beat]' )[ n ].getBoundingClientRect();
				window.scrollTo( { top: beat.top + window.scrollY + ( beat.height - window.innerHeight ) / 2, behavior: 'instant' } );
			}, i );
			await page.waitForTimeout( 900 );
			const text = page.locator( '[data-beat] .beat-text' ).nth( i );
			assert.equal( await text.evaluate( ( node ) => getComputedStyle( node ).opacity ), '1' );
			await shot( 'scene-' + ( i + 1 ) );
		}
	}
	// The end of the page: the wreck becomes whole while it scrolls in, and the headline is real text again.
	await page.evaluate( () => window.scrollTo( { top: document.querySelector( '.finale' ).offsetTop - window.innerHeight * 0.55, behavior: 'instant' } ) );
	await page.waitForTimeout( 900 );
	const last = page.locator( '.finale h2' );
	assert.equal( await last.evaluate( ( node ) => getComputedStyle( node ).opacity ), gpu ? '0' : '1' );
	await shot( 'end-wreck' );
	await page.evaluate( () => window.scrollTo( { top: document.body.scrollHeight, behavior: 'instant' } ) );
	await page.waitForFunction( () => getComputedStyle( document.querySelector( '.finale h2' ) ).opacity === '1' );
	await shot( 'end' );
	await page.evaluate( () => document.querySelector( '#demo' ).scrollIntoView( { behavior: 'instant' } ) );
	await page.waitForTimeout( 400 );
	assert.ok( await page.getByRole( 'button', { name: 'Start the demo' } ).isVisible(), 'the flight ends at the demo' );
	await shot( 'landing' );
	// A stand-in for the demo, to see that everything around it has room.
	const stand = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
	await stand.route( /playground\.wordpress\.net/, ( route ) => route.fulfill( { contentType: 'text/html', body: 'demo' } ) );
	await stand.goto( base );
	await stand.waitForFunction( () => 'ready' in document.documentElement.dataset || ! document.documentElement.dataset.stage, null, { timeout: 20000 } );
	await stand.evaluate( () => document.querySelector( '#demo' ).scrollIntoView( { behavior: 'instant' } ) );
	await press( stand.getByRole( 'button', { name: 'Start the demo' } ) );
	await stand.getByRole( 'link', { name: 'Open in a new tab' } ).waitFor();
	assert.ok( await stand.evaluate( () => document.querySelector( '.window-open' ).getBoundingClientRect().bottom <= document.querySelector( '.flight' ).getBoundingClientRect().bottom ), 'the link below the demo is not cut off' );
	await stand.close();
	console.log( 'ok   sections and the way to the demo' );

	const disk = page.locator( '.disk' );
	for ( const name of [ 'site-backup-2024.zip', 'old-database.sql', 'debug.log' ] ) {
		await disk.getByRole( 'button', { name: new RegExp( `^Move ${ name }, .* GB, to the trash$` ) } ).click();
	}
	await disk.getByRole( 'button', { name: /^Put old-database/ } ).click();
	await disk.getByRole( 'button', { name: /^Move old-database/ } ).click();
	await disk.getByText( '5.0 GB in the trash.' ).waitFor();
	await disk.getByRole( 'button', { name: 'Empty the trash' } ).click();
	await disk.getByText( 'Done. 5.7 GB free instead of 0.7 GB.' ).waitFor();
	await page.waitForTimeout( 1000 );
	await shot( 'disk' );
	await disk.getByRole( 'button', { name: 'Start again' } ).click();
	await disk.getByText( '9.3 GB of 10.0 GB used.' ).waitFor();
	const spines = page.locator( '.spines details' );
	await spines.nth( 1 ).locator( 'summary' ).click();
	assert.deepEqual( await spines.evaluateAll( ( nodes ) => nodes.map( ( node ) => node.open ) ), [ false, true, false, false, false ] );
	console.log( 'ok   example disk and spines' );

	const plain = await browser.newPage( { javaScriptEnabled: false, viewport: { width: 1440, height: 900 } } );
	await plain.goto( base );
	for ( const text of [ 'A bad edit undoes itself', 'Every overwrite keeps a backup', 'Deleted is not gone', 'Locked until you need it', 'What protects your site' ] ) {
		assert.ok( await plain.getByRole( 'heading', { name: text } ).isVisible(), 'without scripts: ' + text );
	}
	await plain.close();
	const calm = await browser.newPage( { reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } } );
	await calm.goto( base );
	assert.equal( await calm.evaluate( () => document.documentElement.dataset.stage ), undefined );
	await calm.getByRole( 'button', { name: 'Break this page' } ).click();
	await calm.waitForFunction( () => getComputedStyle( document.querySelector( '.crash' ) ).opacity === '1' );
	assert.equal( await calm.locator( '.copy' ).count(), 0, 'nothing falls' );
	await calm.getByRole( 'button', { name: 'Break it again' } ).waitFor();
	await calm.close();
	console.log( 'ok   without scripts, and without movement' );
}

if ( part( 'pages' ) ) {
	for ( const old of [ '/speed', '/media/alt-text' ] ) {
		await page.goto( base + old );
		assert.equal( new URL( page.url() ).pathname, '/' );
	}
	const zip = await page.request.get( base + '/demo/mimic-manager.zip' );
	assert.equal( zip.headers()[ 'access-control-allow-origin' ], '*' );
	assert.equal( ( await zip.body() ).subarray( 0, 2 ).toString(), 'PK' );
	// What installed copies of the plugin ask for, checked with the key inside the plugin.
	const update = verifyUpdate( await ( await page.request.get( base + '/update.json' ) ).text(), await zip.body() );
	assert.ok( ( await ( await page.request.get( base + '/llms.txt' ) ).text() ).includes( `Version: ${ update.version },` ), 'the website and the update name the same version' );
	for ( const file of [ '/manifest.json', '/favicon.ico', '/icon-192.png', '/icon-512.png', '/sitemap.xml', '/robots.txt', '/llms.txt' ] ) {
		assert.equal( ( await page.request.get( base + file ) ).status(), 200, file );
	}
	console.log( 'ok   old addresses, demo file, signed update, metadata files' );

	const sitemap = await ( await page.request.get( base + '/sitemap.xml' ) ).text();
	const listed = [ ...sitemap.matchAll( /<loc>(.*?)<\/loc>/g ) ].map( ( m ) => m[ 1 ] );
	assert.ok( listed.length >= 16, 'the sitemap lists every page' );
	assert.equal( [ ...sitemap.matchAll( /<lastmod>/g ) ].length, listed.length, 'every page has a date' );
	const seen = new Set();
	const repository = /github\.com\/wefik/i;
	const links = new Set();
	const summary = await ( await page.request.get( base + '/llms.txt' ) ).text();
	assert.match( summary, /^# Mimic Manager\n\n> / );
	assert.doesNotMatch( summary, repository );
	for ( const url of listed.filter( ( address ) => address.includes( '/guides/' ) ) ) {
		assert.ok( summary.includes( `](${ url }): ` ), 'llms.txt lists ' + url );
	}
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
			previews: !! document.querySelector( 'meta[name=robots][content*="max-image-preview:large"]' ),
			h1: document.querySelectorAll( 'h1' ).length,
			data: [ ...document.querySelectorAll( 'script[type="application/ld+json"]' ) ].map( ( el ) => JSON.parse( el.textContent )[ '@context' ] ),
			links: [ ...document.querySelectorAll( 'a[href^="/"]' ) ].map( ( a ) => a.getAttribute( 'href' ) ),
		} ) );
		assert.ok( seo.title.length >= 25 && seo.title.length <= 62, `title length on ${ pathname }: ${ seo.title.length }` );
		assert.ok( seo.description.length >= 110 && seo.description.length <= 160, `description length on ${ pathname }: ${ seo.description.length }` );
		assert.equal( seo.canonical.replace( /\/$/, '' ), ( origin + pathname ).replace( /\/$/, '' ) );
		assert.ok( seo.image?.startsWith( origin ) && seo.ogUrl, 'share preview on ' + pathname );
		assert.equal( seo.h1, 1, 'one main heading on ' + pathname );
		assert.ok( ! seo.noindex && seo.previews, pathname + ' may be indexed, with large previews' );
		assert.ok( seo.data.length, 'structured data on ' + pathname );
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
}

if ( part( 'demo' ) && ! process.env.SKIP_DEMO ) {
	await page.goto( base );
	await mode();
	await page.evaluate( () => document.querySelector( '#demo' ).scrollIntoView( { behavior: 'instant' } ) );
	await press( page.getByRole( 'button', { name: 'Start the demo' } ) );
	let plugin;
	for ( let i = 0; i < 90 && ! plugin; i++ ) {
		await page.waitForTimeout( 1000 );
		for ( const frame of page.frames() ) {
			if ( await frame.locator( '.mm-name' ).count().catch( () => 0 ) ) {
				plugin = frame;
			}
		}
	}
	assert.ok( plugin, 'the demo starts' );
	await page.evaluate( () => window.scrollBy( { top: -200, behavior: 'instant' } ) );
	await page.waitForTimeout( 600 );
	assert.ok( await page.locator( '.window iframe' ).isVisible(), 'a running demo stays when the page moves' );
	await page.evaluate( () => document.querySelector( '#demo' ).scrollIntoView( { behavior: 'instant' } ) );
	await shot( 'demo' );
	await press( plugin.locator( '.mm-name', { hasText: 'plugins' } ) );
	await press( plugin.locator( '.mm-name', { hasText: 'bakery-hours' } ) );
	await press( plugin.locator( '.mm-name', { hasText: 'bakery-hours.php' } ) );
	await plugin.locator( '.CodeMirror' ).waitFor();
	await plugin.locator( '.CodeMirror' ).evaluate( ( el ) => el.CodeMirror.setValue( el.CodeMirror.getValue().replace( "15';", "15'" ) ) );
	await page.waitForTimeout( 500 );
	const scrolled = await page.evaluate( () => window.scrollY );
	await press( plugin.getByRole( 'button', { name: 'Save', exact: true } ) );
	await plugin.getByLabel( 'Password' ).waitFor();
	await page.waitForTimeout( 500 );
	await page.keyboard.type( 'password' );
	await page.keyboard.press( 'Enter' );
	await plugin.locator( '.components-notice__content', { hasText: 'PHP syntax error' } ).waitFor( { timeout: 20000 } );
	assert.equal( await page.evaluate( () => window.scrollY ), scrolled, 'the page stays put while the demo is used' );
	await shot( 'demo-syntax' );
	await press( plugin.getByRole( 'button', { name: 'Close' } ).first() );
	await press( plugin.getByRole( 'button', { name: 'Discard' } ) );
	await page.waitForTimeout( 500 );
	await press( plugin.getByRole( 'button', { name: 'Storage', exact: true } ) );
	await plugin.locator( '.mm-files', { hasText: 'site-backup-2024.zip' } ).first().waitFor( { timeout: 30000 } );
	console.log( 'ok   live demo: refuses broken PHP, finds the leftover backup' );
}

if ( part( 'phones' ) ) {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( base );
	await page.getByRole( 'button', { name: 'Menu' } ).click();
	await page.locator( '#menu' ).getByRole( 'link', { name: 'Protection' } ).click();
	assert.ok( await page.locator( '#menu' ).isHidden(), 'the menu closes when something is chosen' );
	// The connection is lost when the button is pressed. The next press works.
	const offline = await browser.newPage( { viewport: { width: 390, height: 844 } } );
	await offline.goto( base );
	const scripts = /_next\/static\/chunks/;
	await offline.route( scripts, ( route ) => route.abort() );
	const lost = offline.waitForEvent( 'requestfailed' );
	await offline.getByRole( 'button', { name: 'Break this page' } ).click();
	await lost;
	await offline.unroute( scripts );
	await offline.getByRole( 'button', { name: 'Break this page' } ).click();
	await offline.locator( '.time' ).waitFor();
	await offline.close();
	for ( const [ width, height ] of [ [ 768, 1024 ], [ 390, 844 ], [ 360, 640 ], [ 320, 568 ] ] ) {
		await page.setViewportSize( { width, height } );
		await page.goto( base );
		await mode();
		await settle();
		assert.ok( await page.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), `no sideways scrolling at ${ width }px` );
		assert.deepEqual( gpu ? [] : await collisions(), [], `at ${ width }px` );
		if ( width === 390 ) {
			const place = await rest();
			await page.getByRole( 'button', { name: 'Break this page' } ).click();
			await page.getByRole( 'status' ).filter( { hasText: 'The page is back.' } ).waitFor( { timeout: 20000 } );
			assert.deepEqual( await rest(), place, 'everything is back where it was on a phone' );
		}
		await shot( 'w' + width, { fullPage: true } );
	}
	console.log( 'ok   small screens' );
}
await browser.close();
if ( problems.length ) {
	console.log( 'Problems:\n- ' + [ ...new Set( problems ) ].join( '\n- ' ) );
	process.exit( 1 );
}
console.log( process.env.PART ? `Website checks passed: ${ process.env.PART }.` : 'All website checks passed.' );
