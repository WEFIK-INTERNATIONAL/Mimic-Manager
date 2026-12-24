/**
 * Shared helpers for every Mimic Manager screen. Plain JavaScript on the libraries bundled with WordPress; no build step.
 */
( function ( wp ) {
	'use strict';

	const { createElement: h, Fragment, useState, useEffect, useCallback, useRef, createRoot } = wp.element;
	const { Button, Modal, Notice, SnackbarList } = wp.components;
	const { __, sprintf } = wp.i18n;
	const { decodeEntities } = wp.htmlEntities;
	const config = window.mimicManager;

	/**
	 * Draws an icon. Icons only repeat what a label says, so screen readers skip them.
	 */
	function icon( name, size ) {
		return h( 'svg', { className: 'mm-icon', width: size || 18, height: size || 18, viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false, dangerouslySetInnerHTML: { __html: window.mimicManagerIcons[ name ] } } );
	}

	/**
	 * Remembers a choice in this browser. Private windows may refuse, which is fine.
	 */
	function useStored( key, initial ) {
		const name = 'mimic-manager-' + key;
		const [ value, setValue ] = useState( () => {
			try {
				return JSON.parse( window.localStorage.getItem( name ) ) || initial;
			} catch ( e ) {
				return initial;
			}
		} );
		return [ value, ( next ) => {
			setValue( next );
			try {
				window.localStorage.setItem( name, JSON.stringify( next ) );
			} catch ( e ) {} // eslint-disable-line no-empty
		} ];
	}

	/**
	 * Calls the REST API. Data goes in the query string for GET and as JSON or form data for POST.
	 */
	async function api( method, path, data ) {
		const options = { method, path: '/' + config.api + path };
		if ( method === 'GET' ) {
			options.path += '?' + new URLSearchParams( data || {} );
		} else if ( data instanceof window.FormData ) {
			options.body = data;
		} else {
			options.data = data || {};
		}
		try {
			return await wp.apiFetch( options );
		} catch ( e ) {
			const error = new Error( decodeEntities( ( e && e.message ) || __( 'The server did not answer. Check your connection and try again.', 'mimic-manager' ) ) );
			error.code = e && e.code;
			throw error;
		}
	}

	function size( bytes ) {
		if ( bytes < 1024 ) {
			/* translators: %d: number of bytes. */
			return sprintf( __( '%d B', 'mimic-manager' ), bytes );
		}
		const units = [ 'KB', 'MB', 'GB', 'TB' ];
		let value = bytes / 1024;
		let unit = 0;
		while ( value >= 1024 && unit < units.length - 1 ) {
			value /= 1024;
			unit++;
		}
		return value.toLocaleString( undefined, { maximumFractionDigits: value < 10 ? 1 : 0 } ) + ' ' + units[ unit ];
	}

	function date( seconds ) {
		return new Date( seconds * 1000 ).toLocaleString( undefined, { dateStyle: 'medium', timeStyle: 'short' } );
	}

	// Messages are raised from event handlers, so they live outside any one component.
	let show = {};

	function toast( message, actions ) {
		show.toast( { id: String( Date.now() + Math.random() ), content: message, actions: actions || [] } );
	}

	function fail( error ) {
		show.notice( 'error', error.message );
	}
	function warn( message ) {
		show.notice( 'warning', message );
	}

	// WordPress closes a dialog when another one opens beside it, but not when it opens inside it.
	// So a prompt is drawn by the innermost open dialog: whichever Layer was mounted last.
	const layers = [];
	let prompt = null;
	const redraw = () => layers.forEach( ( layer ) => layer() );

	function setPrompt( render ) {
		prompt = render;
		redraw();
	}

	function Layer() {
		const [ , tick ] = useState( 0 );
		const self = useRef( () => tick( ( n ) => n + 1 ) ).current;
		useEffect( () => {
			layers.push( self );
			redraw();
			return () => {
				layers.splice( layers.indexOf( self ), 1 );
				redraw();
			};
		}, [] );
		return prompt && layers[ layers.length - 1 ] === self ? prompt() : null;
	}

	/**
	 * Asks for confirmation. Resolves to true or false.
	 */
	function ask( title, message, action ) {
		return new Promise( ( resolve ) => {
			const answer = ( value ) => {
				setPrompt( null );
				resolve( value );
			};
			setPrompt( () => h( Modal, { title, onRequestClose: () => answer( false ), className: 'mm-dialog', shouldCloseOnClickOutside: false },
				h( 'p', null, message ),
				h( 'div', { className: 'mm-dialog-actions' },
					h( Button, { variant: 'tertiary', onClick: () => answer( false ) }, __( 'Cancel', 'mimic-manager' ) ),
					h( Button, { variant: 'primary', isDestructive: true, onClick: () => answer( true ) }, action )
				)
			) );
		} );
	}

	/**
	 * Page frame: heading, error notice, confirmations and short messages.
	 */
	function Page( { title, intro, tabs, actions, children } ) {
		const [ toasts, setToasts ] = useState( [] );
		const [ notice, setNotice ] = useState( null );
		show = {
			// A new message replaces older ones, except the last two that still offer something, such as Undo.
			toast: ( item ) => setToasts( ( list ) => [ ...list.filter( ( old ) => old.actions.length ).slice( -2 ), item ] ),
			notice: ( status, text ) => setNotice( { status, text } ),
		};
		return h( Fragment, null,
			h( 'header', { className: 'mm-top' },
				h( 'span', { className: 'mm-brand' }, h( 'svg', { width: 24, height: 24, viewBox: '0 0 20 20', 'aria-hidden': true, focusable: false },
					h( 'path', { fill: '#f0a63a', fillRule: 'evenodd', d: 'M10 2L17.5 5.75L10 9.5L2.5 5.75L10 2ZM10 4.1L14.3 6.25L10 8.4L5.7 6.25L10 4.1Z' } ),
					h( 'path', { fill: '#d98a1f', d: 'M2.5 8L10 11.75L17.5 8V9.8L10 13.55L2.5 9.8V8Z' } ),
					h( 'path', { fill: '#b96f12', d: 'M2.5 12L10 15.75L17.5 12V13.8L10 17.55L2.5 13.8V12Z' } )
				), 'Mimic Manager' ),
				h( 'nav', { 'aria-label': __( 'Mimic Manager screens', 'mimic-manager' ) }, config.links.map( ( link ) => h( 'a', { key: link.id, href: link.url, 'aria-current': link.id === config.screen ? 'page' : undefined }, link.label ) ) )
			),
			h( 'div', { className: 'mm-head' },
				h( 'div', null, h( 'h1', null, title ), intro && h( 'p', { className: 'mm-muted' }, intro ) ),
				tabs,
				h( 'div', { className: 'mm-actions' }, actions )
			),
			notice && h( Notice, { status: notice.status, className: 'mm-error', onRemove: () => setNotice( null ) }, notice.text ),
			children,
			h( Layer ),
			h( SnackbarList, { className: 'mm-toasts', notices: toasts, onRemove: ( id ) => setToasts( ( list ) => list.filter( ( item ) => item.id !== id ) ) } )
		);
	}

	/**
	 * Loads data and reloads it when the inputs change. Answers that arrive out of order are dropped.
	 */
	function useLoad( load, inputs ) {
		const [ state, setState ] = useState( { loading: true, data: null, error: '' } );
		const [ turn, setTurn ] = useState( 0 );
		useEffect( () => {
			let current = true;
			setState( ( old ) => ( { ...old, loading: true, error: '' } ) );
			load().then(
				( data ) => current && setState( { loading: false, data, error: '' } ),
				( error ) => current && setState( { loading: false, data: null, error: error.message } )
			);
			return () => {
				current = false;
			};
		}, [ ...inputs, turn ] );
		return {
			...state,
			reload: useCallback( () => setTurn( ( n ) => n + 1 ), [] ),
			setData: ( data ) => setState( { loading: false, data, error: '' } ),
		};
	}

	/**
	 * Delays a fast-changing value, for search boxes.
	 */
	function useDelayed( value ) {
		const [ delayed, setDelayed ] = useState( value );
		useEffect( () => {
			const timer = setTimeout( () => setDelayed( value ), 350 );
			return () => clearTimeout( timer );
		}, [ value ] );
		return delayed;
	}

	function Pager( { page, pages, onChange } ) {
		return pages > 1 && h( 'div', { className: 'mm-pager' },
			h( Button, { variant: 'secondary', disabled: page <= 1, onClick: () => onChange( page - 1 ) }, __( 'Previous', 'mimic-manager' ) ),
			/* translators: 1: current page, 2: number of pages. */
			h( 'span', null, sprintf( __( 'Page %1$d of %2$d', 'mimic-manager' ), page, pages ) ),
			h( Button, { variant: 'secondary', disabled: page >= pages, onClick: () => onChange( page + 1 ) }, __( 'Next', 'mimic-manager' ) )
		);
	}

	function mount( App ) {
		createRoot( document.getElementById( 'mimic-manager' ) ).render( h( App ) );
	}

	window.mimicManagerUI = { icon, useStored, api, size, date, toast, fail, warn, ask, setPrompt, Layer, Page, Pager, useLoad, useDelayed, mount };
} )( window.wp );
