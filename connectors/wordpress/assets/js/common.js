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
		show.error( error.message );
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
	function Page( { title, intro, actions, children } ) {
		const [ toasts, setToasts ] = useState( [] );
		const [ error, setError ] = useState( '' );
		show = {
			toast: ( item ) => setToasts( ( list ) => [ ...list.slice( -2 ), item ] ),
			error: setError,
		};
		return h( Fragment, null,
			h( 'div', { className: 'mm-head' },
				h( 'div', null, h( 'h1', null, title ), intro && h( 'p', { className: 'mm-muted' }, intro ) ),
				h( 'div', { className: 'mm-actions' }, actions )
			),
			error && h( Notice, { status: 'error', className: 'mm-error', onRemove: () => setError( '' ) }, error ),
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

	window.mimicManagerUI = { api, size, date, toast, fail, ask, setPrompt, Layer, Page, Pager, useLoad, useDelayed, mount };
} )( window.wp );
