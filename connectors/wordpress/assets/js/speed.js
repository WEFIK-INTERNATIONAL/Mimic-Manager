/**
 * Speed screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState } = wp.element;
	const { Button, Notice, Spinner, TextareaControl, ToggleControl } = wp.components;
	const { __ } = wp.i18n;
	const { api, size, toast, fail, Page, useLoad } = ui;
	const config = window.mimicManager;

	const SWITCHES = [
		[ 'defer_scripts', __( 'Defer scripts', 'mimic-manager' ), __( 'Lets the page show before its JavaScript has loaded. WordPress keeps a script blocking when something else depends on it. Check menus, sliders and forms after turning this on.', 'mimic-manager' ) ],
		[ 'disable_migrate', __( 'Remove jQuery Migrate', 'mimic-manager' ), __( 'Drops a compatibility script that only old themes and plugins need.', 'mimic-manager' ) ],
		[ 'disable_emojis', __( 'Remove the emoji script', 'mimic-manager' ), __( 'Browsers show emoji by themselves. This removes the script and styles WordPress adds for very old ones.', 'mimic-manager' ) ],
		[ 'disable_embed', __( 'Remove the embed script', 'mimic-manager' ), __( 'Turn this on if your posts do not embed posts from other WordPress sites. YouTube and similar embeds keep working.', 'mimic-manager' ) ],
		[ 'font_swap', __( 'Show text before Google Fonts load', 'mimic-manager' ), __( 'Adds display=swap to Google Fonts stylesheets, so text is readable at once.', 'mimic-manager' ) ],
	];

	function App() {
		const [ settings, setSettings ] = useState( config.settings );
		const [ exclude, setExclude ] = useState( settings.defer_exclude );
		const [ origins, setOrigins ] = useState( settings.preconnect );
		const [ busy, setBusy ] = useState( '' );
		const [ before, setBefore ] = useState( null );
		const page = useLoad( () => api( 'GET', '/speed' ), [] );

		const save = async ( changes ) => {
			setBusy( Object.keys( changes )[ 0 ] );
			try {
				const result = await api( 'POST', '/speed', changes );
				setSettings( result.settings );
				setExclude( result.settings.defer_exclude );
				setOrigins( result.settings.preconnect );
				setBefore( result.before );
				page.setData( { now: result.after } );
				toast( result.after ? __( 'Saved. Your home page still loads.', 'mimic-manager' ) : __( 'Saved. The server could not load your home page to check it.', 'mimic-manager' ) );
			} catch ( e ) {
				fail( e );
			}
			setBusy( '' );
		};

		const now = page.data && page.data.now;
		const rows = [
			[ 'blocking', __( 'Scripts that hold up the page', 'mimic-manager' ), String ],
			[ 'scripts', __( 'Script files', 'mimic-manager' ), String ],
			[ 'styles', __( 'Stylesheets', 'mimic-manager' ), String ],
			[ 'images', __( 'Images', 'mimic-manager' ), String ],
			[ 'bytes', __( 'HTML size', 'mimic-manager' ), size ],
		];

		return h( Page, {
			title: __( 'Speed', 'mimic-manager' ),
			intro: __( 'Removes work your visitors’ browsers do not need. After each change your home page is loaded, and the change is undone if the page fails.', 'mimic-manager' ),
		},
			h( 'div', { className: 'mm-columns' },
				h( 'div', { className: 'mm-card' }, SWITCHES.map( ( [ key, label, help ] ) => h( Fragment, { key },
					h( ToggleControl, { label, help, checked: settings[ key ], disabled: !! busy, onChange: ( value ) => save( { [ key ]: value } ), __nextHasNoMarginBottom: true } ),
					key === 'defer_scripts' && settings.defer_scripts && h( 'form', { className: 'mm-sub', onSubmit: ( event ) => { event.preventDefault(); save( { defer_exclude: exclude } ); } },
						h( TextareaControl, { label: __( 'Never defer these', 'mimic-manager' ), help: __( 'Script handles, separated by commas or spaces. Example: jquery-core', 'mimic-manager' ), rows: 2, value: exclude, onChange: setExclude, __nextHasNoMarginBottom: true } ),
						h( Button, { variant: 'secondary', type: 'submit', disabled: !! busy || exclude === settings.defer_exclude }, __( 'Save', 'mimic-manager' ) )
					)
				) ),
					h( 'form', { onSubmit: ( event ) => { event.preventDefault(); save( { preconnect: origins } ); } },
						h( TextareaControl, { label: __( 'Connect early to', 'mimic-manager' ), help: __( 'One address per line, for servers every page uses, such as https://cdn.example.com', 'mimic-manager' ), rows: 3, value: origins, onChange: setOrigins, __nextHasNoMarginBottom: true } ),
						h( Button, { variant: 'secondary', type: 'submit', disabled: !! busy || origins === settings.preconnect }, __( 'Save', 'mimic-manager' ) )
					)
				),
				h( 'div', { className: 'mm-card' },
					h( 'div', { className: 'mm-bar' }, h( 'h2', null, __( 'Your home page', 'mimic-manager' ) ), h( Button, { variant: 'link', disabled: page.loading, onClick: () => { setBefore( null ); page.reload(); } }, __( 'Check again', 'mimic-manager' ) ) ),
					page.error && h( Notice, { status: 'error', isDismissible: false }, page.error ),
					page.loading || busy ? h( Spinner ) : now ? h( 'table', { className: 'mm-table' },
						h( 'thead', null, h( 'tr', null, h( 'td' ), before && h( 'th', { scope: 'col' }, __( 'Before', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'Now', 'mimic-manager' ) ) ) ),
						h( 'tbody', null, rows.map( ( [ key, label, format ] ) => h( 'tr', { key }, h( 'th', { scope: 'row' }, label ), before && h( 'td', null, format( before[ key ] ) ), h( 'td', { className: before && now[ key ] < before[ key ] ? 'mm-good' : '' }, format( now[ key ] ) ) ) ) )
					) : ! page.error && h( 'p', null, __( 'The server cannot load its own home page, so there is nothing to measure. Changes are still saved, but check your site yourself.', 'mimic-manager' ) )
				)
			)
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
