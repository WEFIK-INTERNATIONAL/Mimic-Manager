/**
 * UI Replicator screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState } = wp.element;
	const { Button, CheckboxControl, Notice, SelectControl, TextareaControl, TextControl } = wp.components;
	const { __, sprintf } = wp.i18n;
	const { api, toast, fail, Page } = ui;

	function App() {
		const [ source, setSource ] = useState( 'url' );
		const [ url, setUrl ] = useState( '' );
		const [ html, setHtml ] = useState( '' );
		const [ permission, setPermission ] = useState( false );
		const [ section, setSection ] = useState( '' );
		const [ result, setResult ] = useState( null );
		const [ title, setTitle ] = useState( '' );
		const [ draft, setDraft ] = useState( null );
		const [ busy, setBusy ] = useState( '' );

		const run = async ( name, action ) => {
			setBusy( name );
			try {
				await action();
			} catch ( e ) {
				fail( e );
			}
			setBusy( '' );
		};
		const convert = ( chosen ) => run( 'convert', async () => {
			const data = await api( 'POST', '/replicator', { ...( source === 'url' ? { url, permission } : { html } ), section: chosen } );
			setSection( chosen );
			setResult( data );
			setTitle( data.title );
			setDraft( null );
		} );
		const list = ( counts ) => Object.entries( counts ).map( ( [ name, number ] ) => `${ name } × ${ number }` ).join( ', ' );

		return h( Page, {
			title: __( 'UI Replicator', 'mimic-manager' ),
			intro: __( 'Rebuilds the text, images and structure of a web page as editable blocks. Colours, fonts and scripts are not copied, so the result takes on your theme’s look.', 'mimic-manager' ),
		},
			h( 'form', { className: 'mm-card', onSubmit: ( event ) => { event.preventDefault(); convert( '' ); } },
				h( 'div', { className: 'mm-tabs' }, [ [ 'url', __( 'From an address', 'mimic-manager' ) ], [ 'html', __( 'From pasted HTML', 'mimic-manager' ) ] ].map( ( [ id, label ] ) => h( 'button', { key: id, type: 'button', 'aria-pressed': source === id, onClick: () => { setSource( id ); setResult( null ); } }, label ) ) ),
				source === 'url' ? h( Fragment, null,
					h( TextControl, { label: __( 'Page address', 'mimic-manager' ), type: 'url', placeholder: 'https://', value: url, onChange: setUrl, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } ),
					h( CheckboxControl, { label: __( 'I own this page or have permission to reuse it', 'mimic-manager' ), checked: permission, onChange: setPermission, __nextHasNoMarginBottom: true } )
				) : h( TextareaControl, { label: 'HTML', rows: 8, className: 'mm-code', value: html, onChange: setHtml, __nextHasNoMarginBottom: true } ),
				h( Button, { variant: 'primary', type: 'submit', isBusy: busy === 'convert', disabled: !! busy || ( source === 'url' ? ! url.trim() || ! permission : ! html.trim() ) }, __( 'Convert to blocks', 'mimic-manager' ) )
			),
			result && h( 'div', { className: 'mm-card' },
				h( 'h2', null, __( 'Result', 'mimic-manager' ) ),
				/* translators: %s: list of block names with counts. */
				h( 'p', null, sprintf( __( 'Blocks made: %s', 'mimic-manager' ), list( result.made ) ) ),
				/* translators: %s: list of HTML tags with counts. */
				Object.keys( result.skipped ).length > 0 && h( 'p', { className: 'mm-muted' }, sprintf( __( 'Left out: %s', 'mimic-manager' ), list( result.skipped ) ) ),
				result.sections.length > 1 && h( SelectControl, {
					label: __( 'Part of the page', 'mimic-manager' ), value: section, disabled: !! busy, onChange: convert, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
					options: [ { value: '', label: __( 'Whole page', 'mimic-manager' ) }, ...result.sections.map( ( item ) => ( { value: item.id, label: `${ item.tag }: ${ item.text }` } ) ) ],
				} ),
				h( TextControl, { label: __( 'Draft title', 'mimic-manager' ), value: title, onChange: setTitle, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } ),
				h( 'details', null, h( 'summary', null, __( 'Show block code', 'mimic-manager' ) ), h( 'pre', { className: 'mm-blocks' }, result.content ) ),
				h( 'div', { className: 'mm-actions' },
					h( Button, { variant: 'primary', isBusy: busy === 'draft', disabled: !! busy, onClick: () => run( 'draft', async () => {
						setDraft( await api( 'POST', '/replicator/draft', { title, content: result.content } ) );
						toast( __( 'Draft page created.', 'mimic-manager' ) );
					} ) }, __( 'Create draft page', 'mimic-manager' ) ),
					draft && h( 'a', { href: draft.edit }, __( 'Edit the draft', 'mimic-manager' ) )
				),
				h( Notice, { status: 'info', isDismissible: false }, __( 'Images still load from the original site. Replace them with your own before publishing.', 'mimic-manager' ) )
			)
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
