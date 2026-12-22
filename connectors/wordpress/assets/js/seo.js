/**
 * SEO screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState } = wp.element;
	const { Button, Notice, SearchControl, SelectControl, Spinner, TextareaControl, TextControl } = wp.components;
	const { __, sprintf } = wp.i18n;
	const { decodeEntities } = wp.htmlEntities;
	const { icon, api, toast, fail, Page, Pager, useLoad, useDelayed } = ui;

	/* translators: 1: characters typed, 2: recommended maximum. */
	const count = ( text, max ) => sprintf( __( '%1$d of about %2$d characters', 'mimic-manager' ), Array.from( text ).length, max );

	const cut = ( text, max ) => ( Array.from( text ).length > max ? Array.from( text ).slice( 0, max ).join( '' ).trimEnd() + ' …' : text );

	/**
	 * Roughly what a search result looks like. Search engines may choose other text.
	 */
	function Preview( { item, title, description } ) {
		const url = new URL( item.url );
		return h( 'div', { className: 'mm-preview-card', role: 'group', 'aria-label': __( 'Search result preview', 'mimic-manager' ) },
			h( 'span', { className: 'mm-preview-label' }, __( 'Preview', 'mimic-manager' ) ),
			h( 'div', { className: 'mm-preview-site' }, h( 'span', { className: 'mm-preview-icon' }, icon( 'globe', 14 ) ), h( 'span', null, decodeEntities( window.mimicManager.site ) || url.host, h( 'small', null, url.host + ( url.pathname === '/' ? '' : url.pathname.replace( /\/$/, '' ).split( '/' ).join( ' › ' ) ) ) ) ),
			h( 'div', { className: 'mm-preview-title' }, cut( title || decodeEntities( item.name ), 60 ) ),
			h( 'p', null, cut( description || item.suggestion || __( 'Search engines will pick some text from the page.', 'mimic-manager' ), 155 ) )
		);
	}

	function Meter( { length, max } ) {
		return h( 'span', { className: 'mm-meter' + ( length > max ? ' is-over' : '' ), 'aria-hidden': true }, h( 'span', { style: { width: Math.min( 100, ( 100 * length ) / max ) + '%' } } ) );
	}

	function Item( { item, onSaved } ) {
		const [ title, setTitle ] = useState( item.title );
		const [ description, setDescription ] = useState( item.description );
		const [ busy, setBusy ] = useState( false );
		const changed = title !== item.title || description !== item.description;
		const save = async ( event ) => {
			event.preventDefault();
			setBusy( true );
			try {
				const result = await api( 'POST', '/seo/' + item.id, { title, description } );
				setTitle( result.title );
				setDescription( result.description );
				onSaved( result );
				toast( __( 'Saved.', 'mimic-manager' ) );
			} catch ( e ) {
				fail( e );
			}
			setBusy( false );
		};
		return h( 'form', { className: 'mm-card mm-seo', onSubmit: save },
			h( 'div', { className: 'mm-bar' },
				h( 'h2', null, h( 'a', { href: item.edit }, decodeEntities( item.name ) || __( '(no title)', 'mimic-manager' ) ), ' ', h( 'span', { className: 'mm-tag' }, item.type ) ),
				h( 'a', { href: item.url, target: '_blank', rel: 'noreferrer' }, __( 'View', 'mimic-manager' ) )
			),
			h( 'div', { className: 'mm-seo-body' },
				h( 'div', { className: 'mm-stack' },
					h( 'div', null, h( TextControl, { label: __( 'Search title', 'mimic-manager' ), help: count( title, 60 ), placeholder: decodeEntities( item.name ), value: title, onChange: setTitle, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } ), h( Meter, { length: Array.from( title ).length, max: 60 } ) ),
					h( 'div', null, h( TextareaControl, { label: __( 'Search description', 'mimic-manager' ), help: count( description, 155 ), rows: 3, value: description, onChange: setDescription, __nextHasNoMarginBottom: true } ), h( Meter, { length: Array.from( description ).length, max: 155 } ) )
				),
				h( Preview, { item, title, description } )
			),
			h( 'div', { className: 'mm-actions' },
				h( Button, { variant: 'primary', type: 'submit', isBusy: busy, disabled: busy || ! changed }, __( 'Save', 'mimic-manager' ) ),
				! description && item.suggestion && h( Button, { variant: 'tertiary', onClick: () => setDescription( item.suggestion ) }, __( 'Use opening text', 'mimic-manager' ) )
			)
		);
	}

	function App() {
		const [ filter, setFilter ] = useState( 'missing' );
		const [ query, setQuery ] = useState( '' );
		const [ page, setPage ] = useState( 1 );
		const search = useDelayed( query.trim() );
		const { data, error, loading, setData } = useLoad( () => api( 'GET', '/seo', { filter, search, page } ), [ filter, search, page ] );

		return h( Page, {
			title: __( 'SEO', 'mimic-manager' ),
			intro: __( 'Finds published pages without a search description, and lets you write one without opening each page.', 'mimic-manager' ),
		},
			error && h( Notice, { status: 'error', isDismissible: false }, error ),
			data && data.provider === 'other' ? h( Notice, { status: 'info', isDismissible: false }, __( 'Your SEO plugin keeps titles and descriptions in its own place, so edit them there. This screen works with Yoast SEO, Rank Math, SEOPress, or no SEO plugin.', 'mimic-manager' ) ) : h( Fragment, null,
				data && data.provider === 'native' && h( 'p', { className: 'mm-muted' }, __( 'No SEO plugin was found, so Mimic Manager adds these to your pages itself.', 'mimic-manager' ) ),
				/* translators: %s: SEO plugin name. */
				data && data.provider !== 'native' && h( 'p', { className: 'mm-muted' }, sprintf( __( 'Read from and saved to %s.', 'mimic-manager' ), data.label ) ),
				h( 'div', { className: 'mm-bar' },
					h( SelectControl, { label: __( 'Show', 'mimic-manager' ), labelPosition: 'side', value: filter, onChange: ( value ) => { setFilter( value ); setPage( 1 ); }, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true, options: [
						{ value: 'missing', label: __( 'Missing description', 'mimic-manager' ) }, { value: '', label: __( 'All published pages', 'mimic-manager' ) },
					] } ),
					h( SearchControl, { label: __( 'Search pages', 'mimic-manager' ), placeholder: __( 'Search pages', 'mimic-manager' ), value: query, onChange: ( value ) => { setQuery( value ); setPage( 1 ); }, __nextHasNoMarginBottom: true } )
				),
				loading && h( Spinner ),
				data && ! loading && ( data.items.length ? data.items.map( ( item ) => h( Item, { key: item.id, item, onSaved: ( result ) => setData( { ...data, items: data.items.map( ( old ) => ( old.id === result.id ? result : old ) ) } ) } ) )
					: h( 'div', { className: 'mm-card mm-empty' }, h( 'p', null, search ? __( 'No pages match.', 'mimic-manager' ) : filter ? __( 'Every published page has a search description.', 'mimic-manager' ) : __( 'Nothing is published yet.', 'mimic-manager' ) ) ) ),
				data && h( Pager, { page, pages: data.pages, onChange: setPage } )
			)
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
