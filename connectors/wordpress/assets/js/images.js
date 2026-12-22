/**
 * Images screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState, useRef } = wp.element;
	const { Button, Notice, SearchControl, SelectControl, Spinner, TextControl } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const { api, size, toast, fail, Page, Pager, useLoad, useDelayed } = ui;
	const config = window.mimicManager;

	const saved = ( webp ) => ( webp.original ? Math.round( 100 - ( 100 * webp.webp ) / webp.original ) : 0 );

	function Row( { item, onChange } ) {
		const [ alt, setAlt ] = useState( item.alt );
		const [ busy, setBusy ] = useState( '' );
		const run = async ( action, data ) => {
			setBusy( action );
			try {
				onChange( await api( 'POST', `/images/${ item.id }/${ action }`, data ) );
				if ( action === 'alt' ) {
					toast( __( 'Alt text saved.', 'mimic-manager' ) );
				}
			} catch ( e ) {
				fail( e );
			}
			setBusy( '' );
		};
		return h( 'tr', null,
			h( 'td', { className: 'mm-col-thumb' }, item.thumb && h( 'img', { src: item.thumb, alt: '', loading: 'lazy' } ) ),
			h( 'td', { className: 'mm-wrap' }, h( 'a', { href: item.edit }, item.name ), h( 'div', { className: 'mm-muted' }, item.missing ? __( 'The file is missing.', 'mimic-manager' ) : size( item.size ) ) ),
			h( 'td', { className: 'mm-col-alt' }, h( 'form', { onSubmit: ( event ) => { event.preventDefault(); run( 'alt', { alt } ); } },
				/* translators: %s: file name. */
				h( TextControl, { label: sprintf( __( 'Alt text for %s', 'mimic-manager' ), item.name ), hideLabelFromVision: true, placeholder: __( 'Describe the image', 'mimic-manager' ), value: alt, onChange: setAlt, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } ),
				alt.trim() !== item.alt && h( Button, { variant: 'secondary', type: 'submit', isBusy: busy === 'alt' }, __( 'Save', 'mimic-manager' ) )
			) ),
			h( 'td', null, ! item.convertible ? h( 'span', { className: 'mm-muted' }, __( 'Not a JPEG or PNG', 'mimic-manager' ) ) : item.webp
				/* translators: %d: percentage. */
				? h( 'span', { className: 'mm-good' }, item.webp.files ? sprintf( __( '%d%% smaller', 'mimic-manager' ), saved( item.webp ) ) : __( 'Already small', 'mimic-manager' ) )
				: h( 'span', { className: 'mm-muted' }, __( 'Not converted', 'mimic-manager' ) ) ),
			h( 'td', { className: 'mm-row-actions' }, item.convertible && ! item.missing && ( item.webp
				? h( Button, { variant: 'link', disabled: !! busy, onClick: () => run( 'remove' ) }, __( 'Remove WebP', 'mimic-manager' ) )
				: h( Button, { variant: 'link', disabled: !! busy || ! config.webp, onClick: () => run( 'convert' ) }, busy === 'convert' ? __( 'Converting…', 'mimic-manager' ) : __( 'Convert', 'mimic-manager' ) ) ) )
		);
	}

	function App() {
		const [ filter, setFilter ] = useState( '' );
		const [ query, setQuery ] = useState( '' );
		const [ page, setPage ] = useState( 1 );
		const [ job, setJob ] = useState( null );
		const stop = useRef( false );
		const search = useDelayed( query.trim() );
		const list = useLoad( () => api( 'GET', '/images', { filter, search, page } ), [ filter, search, page ] );
		const totals = useLoad( () => api( 'GET', '/images/pending' ), [] );
		const pending = totals.data ? totals.data.ids : [];

		const convertAll = async () => {
			stop.current = false;
			const failed = [];
			let done = 0;
			for ( const id of pending ) {
				if ( stop.current ) {
					break;
				}
				setJob( { done, total: pending.length } );
				try {
					await api( 'POST', `/images/${ id }/convert` );
				} catch ( e ) {
					failed.push( `#${ id }: ${ e.message }` );
				}
				done++;
			}
			setJob( null );
			/* translators: %d: number of images. */
			toast( sprintf( _n( '%d image converted.', '%d images converted.', done - failed.length, 'mimic-manager' ), done - failed.length ) );
			if ( failed.length ) {
				/* translators: 1: number of images, 2: list of reasons. */
				fail( new Error( sprintf( _n( '%1$d image could not be converted. %2$s', '%1$d images could not be converted. %2$s', failed.length, 'mimic-manager' ), failed.length, failed.slice( 0, 5 ).join( ' ' ) ) ) );
			}
			list.reload();
			totals.reload();
		};
		const change = ( item ) => {
			list.setData( { ...list.data, items: list.data.items.map( ( old ) => ( old.id === item.id ? item : old ) ) } );
			totals.reload();
		};
		const reduced = totals.data && totals.data.original - totals.data.webp;

		return h( Page, {
			title: __( 'Images', 'mimic-manager' ),
			intro: __( 'Makes smaller WebP copies of your JPEG and PNG images and shows them to visitors. Your originals are never changed.', 'mimic-manager' ),
			actions: job
				? h( Button, { variant: 'secondary', onClick: () => { stop.current = true; } }, __( 'Stop', 'mimic-manager' ) )
				: h( Button, { variant: 'primary', disabled: ! pending.length || ! config.webp, onClick: convertAll },
					/* translators: %d: number of images. */
					pending.length ? sprintf( _n( 'Convert %d image', 'Convert %d images', pending.length, 'mimic-manager' ), pending.length ) : __( 'Everything is converted', 'mimic-manager' ) ),
		},
			! config.webp && h( Notice, { status: 'warning', isDismissible: false }, __( 'This server cannot create WebP images. Ask your host for the GD or Imagick extension with WebP support.', 'mimic-manager' ) ),
			! config.settings.webp_deliver && h( Notice, { status: 'info', isDismissible: false }, __( 'Showing WebP copies to visitors is turned off in Settings.', 'mimic-manager' ) ),
			job && h( 'div', { className: 'mm-upload', role: 'status' }, h( 'span', null, __( 'Converting…', 'mimic-manager' ) ), h( 'progress', { max: job.total, value: job.done, 'aria-label': __( 'Conversion progress', 'mimic-manager' ) } ), h( 'span', null, `${ job.done } / ${ job.total }` ) ),
			totals.data && ( totals.data.converted > 0 || pending.length > 0 ) && h( 'div', { className: 'mm-stats' },
				h( 'div', null, h( 'span', null, __( 'Converted', 'mimic-manager' ) ), h( 'strong', null, `${ totals.data.converted } / ${ totals.data.converted + pending.length }` ) ),
				h( 'div', null, h( 'span', null, __( 'Less to download', 'mimic-manager' ) ), h( 'strong', null, size( reduced ) ) ),
				h( 'div', null, h( 'span', null, __( 'Average saving', 'mimic-manager' ) ), h( 'strong', { className: 'mm-good' }, saved( totals.data ) + '%' ) )
			),
			h( 'div', { className: 'mm-card' },
				h( 'div', { className: 'mm-bar' },
					h( SelectControl, { label: __( 'Show', 'mimic-manager' ), labelPosition: 'side', value: filter, onChange: ( value ) => { setFilter( value ); setPage( 1 ); }, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true, options: [
						{ value: '', label: __( 'All JPEG and PNG', 'mimic-manager' ) },
						{ value: 'pending', label: __( 'Not converted', 'mimic-manager' ) },
						{ value: 'converted', label: __( 'Converted', 'mimic-manager' ) },
						{ value: 'no_alt', label: __( 'Missing alt text', 'mimic-manager' ) },
					] } ),
					h( SearchControl, { label: __( 'Search images', 'mimic-manager' ), placeholder: __( 'Search images', 'mimic-manager' ), value: query, onChange: ( value ) => { setQuery( value ); setPage( 1 ); }, __nextHasNoMarginBottom: true } )
				),
				list.error && h( Notice, { status: 'error', isDismissible: false }, list.error ),
				! list.data ? ! list.error && h( Spinner ) : list.data.items.length ? h( Fragment, null,
					h( 'div', { className: 'mm-scroll' }, h( 'table', { className: 'mm-table mm-images' },
						h( 'thead', null, h( 'tr', null, h( 'td', { className: 'mm-col-thumb' } ), h( 'th', { scope: 'col' }, __( 'Image', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'Alt text', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, 'WebP' ), h( 'td' ) ) ),
						h( 'tbody', null, list.data.items.map( ( item ) => h( Row, { key: item.id, item, onChange: change } ) ) )
					) ),
					h( Pager, { page, pages: list.data.pages, onChange: setPage } )
				) : h( 'div', { className: 'mm-empty' }, h( 'p', null, filter || search ? __( 'No images match.', 'mimic-manager' ) : __( 'There are no JPEG or PNG images in the media library yet.', 'mimic-manager' ) ) )
			)
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
