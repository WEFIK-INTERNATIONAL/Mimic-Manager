/**
 * File Manager screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState, useEffect, useRef, useMemo } = wp.element;
	const { Button, CheckboxControl, DropdownMenu, MenuGroup, MenuItem, Modal, Notice, Popover, SearchControl, Spinner, TextControl } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const { api, size, date, toast, fail, ask, setPrompt, Layer, Page, useLoad, useDelayed } = ui;
	const config = window.mimicManager;

	const IMAGE = /\.(jpe?g|png|gif|webp|avif|svg|ico|bmp)$/i;
	const MODES = {
		php: 'application/x-httpd-php', phtml: 'application/x-httpd-php', inc: 'application/x-httpd-php',
		js: 'text/javascript', mjs: 'text/javascript', jsx: 'text/jsx', ts: 'text/typescript', json: 'application/json', map: 'application/json',
		css: 'text/css', scss: 'text/x-scss', less: 'text/x-less', html: 'text/html', htm: 'text/html', twig: 'text/html',
		xml: 'application/xml', svg: 'application/xml', md: 'text/x-markdown', yml: 'text/x-yaml', yaml: 'text/x-yaml', sh: 'text/x-sh',
	};
	const PAGE_ROWS = 500;

	// Icon fonts add a stray character to button names, so hide them from screen readers.
	const glyph = ( name ) => h( 'span', { className: 'dashicons dashicons-' + name, 'aria-hidden': true } );
	const extension = ( name ) => ( name.includes( '.' ) ? name.split( '.' ).pop().toLowerCase() : '' );
	const parentOf = ( path ) => path.split( '/' ).slice( 0, -1 ).join( '/' );
	const pathFromUrl = () => decodeURIComponent( window.location.hash.replace( /^#\/?/, '' ) );
	const openable = ( item ) => ! item.outside && ! item.protected;

	function icon( item ) {
		if ( item.outside || item.link ) {
			return 'admin-links';
		}
		if ( item.protected ) {
			return 'lock';
		}
		if ( item.dir ) {
			return 'category';
		}
		const ext = extension( item.name );
		if ( IMAGE.test( item.name ) ) {
			return 'format-image';
		}
		if ( [ 'zip', 'gz', 'tar', 'rar', '7z' ].includes( ext ) ) {
			return 'media-archive';
		}
		if ( [ 'mp4', 'mov', 'webm', 'mp3', 'wav', 'ogg' ].includes( ext ) ) {
			return 'media-video';
		}
		return MODES[ ext ] ? 'media-code' : 'media-default';
	}

	function download( paths ) {
		const form = document.createElement( 'form' );
		form.method = 'post';
		form.action = config.download;
		const add = ( name, value ) => {
			const input = document.createElement( 'input' );
			input.type = 'hidden';
			input.name = name;
			input.value = value;
			form.append( input );
		};
		add( 'action', config.downloadAct );
		add( '_wpnonce', config.downloadNonce );
		paths.forEach( ( path ) => add( 'paths[]', path ) );
		document.body.append( form );
		form.submit();
		form.remove();
	}

	function Dialog( { title, submit, onSubmit, onClose, children, disabled, isPrompt } ) {
		const [ busy, setBusy ] = useState( false );
		const [ error, setError ] = useState( '' );
		const send = async ( event ) => {
			event.preventDefault();
			setBusy( true );
			setError( '' );
			try {
				await onSubmit();
			} catch ( e ) {
				setError( e.message );
				setBusy( false );
			}
		};
		return h( Modal, { title, onRequestClose: onClose, className: 'mm-dialog', shouldCloseOnClickOutside: false },
			h( 'form', { onSubmit: send },
				error && h( Notice, { status: 'error', isDismissible: false }, error ),
				children,
				h( 'div', { className: 'mm-dialog-actions' },
					h( Button, { variant: 'tertiary', onClick: onClose }, submit ? __( 'Cancel', 'mimic-manager' ) : __( 'Close', 'mimic-manager' ) ),
					submit && h( Button, { variant: 'primary', type: 'submit', isBusy: busy, disabled: busy || disabled }, submit )
				)
			),
			! isPrompt && h( Layer )
		);
	}

	function UnlockDialog( { onUnlock, onClose } ) {
		const [ password, setPassword ] = useState( '' );
		return h( Dialog, {
			title: __( 'Unlock editing', 'mimic-manager' ),
			submit: __( 'Unlock', 'mimic-manager' ),
			disabled: ! password,
			isPrompt: true,
			onClose,
			onSubmit: async () => onUnlock( ( await api( 'POST', '/files/unlock', { password } ) ).seconds ),
		},
			h( 'p', null, __( 'Enter your WordPress password. File changes are then allowed for 15 minutes, only for you and only in this browser.', 'mimic-manager' ) ),
			h( TextControl, { label: __( 'Password', 'mimic-manager' ), type: 'password', autoComplete: 'current-password', autoFocus: true, value: password, onChange: setPassword, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } )
		);
	}

	function TextDialog( { title, label, submit, value: initial, help, type, onSubmit, onClose } ) {
		const [ value, setValue ] = useState( initial || '' );
		return h( Dialog, { title, submit, onClose, disabled: ! value.trim(), onSubmit: () => onSubmit( value.trim() ) },
			h( TextControl, { label, help, type: type || 'text', autoFocus: true, value, onChange: setValue, __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } )
		);
	}

	function ModeDialog( { item, onSubmit, onClose } ) {
		const [ bits, setBits ] = useState( parseInt( item.mode, 8 ) );
		const who = [ [ __( 'Owner', 'mimic-manager' ), 6 ], [ __( 'Group', 'mimic-manager' ), 3 ], [ __( 'Everyone', 'mimic-manager' ), 0 ] ];
		const what = [ [ __( 'Read', 'mimic-manager' ), 4 ], [ __( 'Write', 'mimic-manager' ), 2 ], [ item.dir ? __( 'Open', 'mimic-manager' ) : __( 'Run', 'mimic-manager' ), 1 ] ];
		const mode = bits.toString( 8 ).padStart( 3, '0' );
		return h( Dialog, {
			/* translators: %s: file name. */
			title: sprintf( __( 'Permissions of %s', 'mimic-manager' ), item.name ),
			submit: __( 'Save permissions', 'mimic-manager' ),
			onClose,
			onSubmit: () => onSubmit( mode ),
		},
			h( 'table', { className: 'mm-modes' },
				h( 'thead', null, h( 'tr', null, h( 'td' ), what.map( ( [ label ] ) => h( 'th', { key: label, scope: 'col' }, label ) ) ) ),
				h( 'tbody', null, who.map( ( [ label, shift ] ) => h( 'tr', { key: label },
					h( 'th', { scope: 'row' }, label ),
					what.map( ( [ name, bit ] ) => h( 'td', { key: name },
						h( CheckboxControl, {
							'aria-label': label + ': ' + name,
							checked: !! ( bits & ( bit << shift ) ),
							disabled: shift === 0 && bit === 2,
							onChange: () => setBits( bits ^ ( bit << shift ) ),
							__nextHasNoMarginBottom: true,
						} )
					) )
				) ) )
			),
			h( 'p', { className: 'mm-muted' },
				/* translators: %s: octal mode such as 644. */
				sprintf( __( 'Mode %s. Usual values are 644 for files and 755 for folders.', 'mimic-manager' ), mode )
			)
		);
	}

	function DetailsDialog( { item, onClose } ) {
		const { data, error } = useLoad( () => api( 'GET', '/files/details', { path: item.path } ), [] );
		const rows = [
			[ __( 'Location', 'mimic-manager' ), 'wp-content/' + item.path ],
			[ __( 'Modified', 'mimic-manager' ), date( item.modified ) ],
			[ __( 'Permissions', 'mimic-manager' ), item.mode ],
		];
		if ( data ) {
			rows.push( [ __( 'Size', 'mimic-manager' ), size( data.size ) + ( data.partial ? ' +' : '' ) ] );
			if ( item.dir ) {
				rows.push( [ __( 'Contains', 'mimic-manager' ),
					/* translators: 1: number of files, 2: number of folders. */
					sprintf( __( '%1$d files, %2$d folders', 'mimic-manager' ), data.files, data.folders ) + ( data.partial ? ' +' : '' ) ] );
			} else {
				rows.push( [ 'SHA-256', data.sha256 ] );
			}
		}
		return h( Dialog, { title: item.name, onClose },
			error && h( Notice, { status: 'error', isDismissible: false }, error ),
			h( 'dl', { className: 'mm-details' }, rows.map( ( [ name, value ] ) => h( Fragment, { key: name }, h( 'dt', null, name ), h( 'dd', null, value ) ) ) ),
			! data && ! error && h( Spinner ),
			! item.dir && item.url && h( 'p', null, h( 'a', { href: item.url, target: '_blank', rel: 'noreferrer' }, __( 'Open public address', 'mimic-manager' ) ) )
		);
	}

	/**
	 * Folder tree. Children load when a folder is opened.
	 */
	function Tree( { current, onSelect, version } ) {
		const [ folders, setFolders ] = useState( {} );
		const [ open, setOpen ] = useState( { '': true } );
		const load = ( path ) => api( 'GET', '/files', { path } ).then(
			( data ) => setFolders( ( old ) => ( { ...old, [ path ]: data.items.filter( ( item ) => item.dir && openable( item ) ).map( ( item ) => item.name ).sort( ( a, b ) => a.localeCompare( b, undefined, { numeric: true } ) ) } ) ),
			() => setFolders( ( old ) => ( { ...old, [ path ]: [] } ) )
		);
		useEffect( () => {
			// Open every folder on the way to the current one.
			const parts = current ? current.split( '/' ) : [];
			const trail = parts.slice( 0, -1 ).map( ( part, index ) => parts.slice( 0, index + 1 ).join( '/' ) );
			setOpen( ( old ) => ( { ...old, ...Object.fromEntries( trail.map( ( path ) => [ path, true ] ) ) } ) );
			[ '', ...trail ].filter( ( path ) => ! folders[ path ] ).forEach( load );
		}, [ current ] );
		useEffect( () => {
			if ( version ) {
				Object.keys( folders ).forEach( load );
			}
		}, [ version ] );
		const toggle = ( path ) => {
			if ( ! open[ path ] && ! folders[ path ] ) {
				load( path );
			}
			setOpen( { ...open, [ path ]: ! open[ path ] } );
		};
		const node = ( path, name ) => h( 'li', { key: path },
			h( 'div', { className: 'mm-tree-row' + ( path === current ? ' is-current' : '' ) },
				h( 'button', {
					type: 'button', className: 'mm-tree-toggle', 'aria-expanded': !! open[ path ],
					/* translators: %s: folder name. */
					'aria-label': sprintf( __( 'Show folders in %s', 'mimic-manager' ), name ),
					disabled: folders[ path ] && ! folders[ path ].length,
					onClick: () => toggle( path ),
				}, h( 'span', { className: 'dashicons dashicons-arrow-' + ( open[ path ] ? 'down' : 'right' ) } ) ),
				h( 'button', { type: 'button', className: 'mm-tree-name', 'aria-current': path === current ? 'true' : undefined, onClick: () => onSelect( path ) }, name )
			),
			open[ path ] && folders[ path ] && folders[ path ].length > 0 && h( 'ul', null, folders[ path ].map( ( child ) => node( path ? path + '/' + child : child, child ) ) )
		);
		return h( 'ul', { className: 'mm-tree' }, node( '', 'wp-content' ) );
	}

	function PlaceDialog( { count, start, onMove, onCopy, onClose } ) {
		const [ target, setTarget ] = useState( start );
		const [ busy, setBusy ] = useState( false );
		const [ error, setError ] = useState( '' );
		const run = async ( action ) => {
			setBusy( true );
			setError( '' );
			try {
				await action( target );
			} catch ( e ) {
				setError( e.message );
				setBusy( false );
			}
		};
		return h( Modal, {
			/* translators: %d: number of items. */
			title: sprintf( _n( 'Move or copy %d item', 'Move or copy %d items', count, 'mimic-manager' ), count ),
			onRequestClose: onClose, className: 'mm-dialog', shouldCloseOnClickOutside: false,
		},
			error && h( Notice, { status: 'error', isDismissible: false }, error ),
			h( 'div', { className: 'mm-picker' }, h( Tree, { current: target, onSelect: setTarget } ) ),
			h( 'p', { className: 'mm-muted' }, __( 'To:', 'mimic-manager' ) + ' wp-content/' + target ),
			h( 'div', { className: 'mm-dialog-actions' },
				h( Button, { variant: 'tertiary', onClick: onClose }, __( 'Cancel', 'mimic-manager' ) ),
				h( Button, { variant: 'secondary', disabled: busy, onClick: () => run( onCopy ) }, __( 'Copy here', 'mimic-manager' ) ),
				h( Button, { variant: 'primary', disabled: busy, isBusy: busy, onClick: () => run( onMove ) }, __( 'Move here', 'mimic-manager' ) )
			),
			h( Layer )
		);
	}

	const GUARD_NOTE = {
		passed: () => __( 'Saved. Your site was loaded afterwards and still works.', 'mimic-manager' ),
		unverified: () => __( 'Saved, but the server could not load your site to check it. Open your site to make sure it works.', 'mimic-manager' ),
		already_broken: () => __( 'Saved. Your site was already showing a fatal error before this change, and still is.', 'mimic-manager' ),
		not_needed: () => __( 'Saved.', 'mimic-manager' ),
	};

	/**
	 * Full-screen editor with backups.
	 */
	function Editor( { item, guarded, onClose } ) {
		const area = useRef();
		const mirror = useRef();
		const [ file, setFile ] = useState( null );
		const [ dirty, setDirty ] = useState( false );
		const [ busy, setBusy ] = useState( false );
		const [ note, setNote ] = useState( null );
		const [ diff, setDiff ] = useState( null );
		const [ showBackups, setShowBackups ] = useState( false );
		const save = useRef();

		useEffect( () => {
			api( 'GET', '/files/content', { path: item.path } ).then( setFile, ( e ) => setNote( { status: 'error', text: e.message } ) );
		}, [] );

		useEffect( () => {
			if ( ! file || mirror.current || ! area.current ) {
				return;
			}
			area.current.value = file.content;
			if ( config.editor ) {
				const settings = { ...config.editor, codemirror: { ...config.editor.codemirror, mode: MODES[ extension( item.name ) ] || 'text/plain', lineNumbers: true, readOnly: config.disabled, lint: false, gutters: [] } };
				mirror.current = wp.codeEditor.initialize( area.current, settings ).codemirror;
				mirror.current.on( 'change', () => setDirty( true ) );
				mirror.current.getInputField().setAttribute( 'aria-label', item.name );
				mirror.current.focus();
			}
		}, [ file ] );

		useEffect( () => {
			const warn = ( event ) => dirty && event.preventDefault();
			window.addEventListener( 'beforeunload', warn );
			return () => window.removeEventListener( 'beforeunload', warn );
		}, [ dirty ] );

		const content = () => ( mirror.current ? mirror.current.getValue() : area.current.value );
		const run = async ( action ) => {
			setBusy( true );
			setNote( null );
			try {
				await guarded( action );
			} catch ( e ) {
				setNote( { status: 'error', text: e.message } );
			}
			setBusy( false );
		};

		save.current = () => ! busy && ! config.disabled && run( async () => {
			const text = content();
			const result = await api( 'POST', '/files/content', { path: file.path, content: text, hash: file.hash } );
			setFile( { ...file, ...result } );
			setDirty( content() !== text );
			setNote( { status: [ 'passed', 'not_needed' ].includes( result.guard ) ? 'success' : 'warning', text: GUARD_NOTE[ result.guard ]() } );
		} );

		const restore = async ( id ) => {
			if ( dirty && ! await ask( __( 'Discard your edits?', 'mimic-manager' ), __( 'Restoring a backup replaces what is in the editor.', 'mimic-manager' ), __( 'Discard and restore', 'mimic-manager' ) ) ) {
				return;
			}
			run( async () => {
				const result = await api( 'POST', '/files/restore-backup', { path: file.path, backup: id } );
				setFile( result );
				setDiff( null );
				if ( mirror.current ) {
					mirror.current.setValue( result.content );
				} else {
					area.current.value = result.content;
				}
				setDirty( false );
				setNote( { status: 'success', text: __( 'Backup restored. The version it replaced was backed up too.', 'mimic-manager' ) } );
			} );
		};

		const close = async () => {
			if ( ! dirty || await ask( __( 'Discard your edits?', 'mimic-manager' ), __( 'This file has changes that are not saved.', 'mimic-manager' ), __( 'Discard', 'mimic-manager' ) ) ) {
				onClose();
			}
		};

		return h( Modal, { title: item.name + ( dirty ? ' •' : '' ), isFullScreen: true, onRequestClose: close, className: 'mm-editor', shouldCloseOnClickOutside: false },
			h( 'div', {
				className: 'mm-editor-body',
				onKeyDown: ( event ) => {
					if ( ( event.ctrlKey || event.metaKey ) && event.key.toLowerCase() === 's' ) {
						event.preventDefault();
						save.current();
					}
				},
			},
				h( 'div', { className: 'mm-editor-bar' },
					h( 'code', null, 'wp-content/' + item.path ),
					h( 'div', { className: 'mm-actions' },
						file && file.backups.length > 0 && h( Button, { variant: 'tertiary', 'aria-pressed': showBackups, onClick: () => setShowBackups( ! showBackups ) },
							/* translators: %d: number of backups. */
							sprintf( __( 'Backups (%d)', 'mimic-manager' ), file.backups.length ) ),
						file && h( Button, { variant: 'primary', isBusy: busy, disabled: busy || config.disabled || ! dirty, onClick: () => save.current() }, __( 'Save', 'mimic-manager' ) )
					)
				),
				note && h( Notice, { status: note.status, onRemove: () => setNote( null ) }, note.text ),
				! file && ! note && h( Spinner ),
				file && h( 'div', { className: 'mm-editor-main' },
					h( 'div', { className: 'mm-editor-code' }, h( 'textarea', { ref: area, 'aria-label': item.name, readOnly: config.disabled, onChange: () => setDirty( true ) } ) ),
					showBackups && h( 'aside', { 'aria-label': __( 'Backups', 'mimic-manager' ) },
						h( 'ul', null, file.backups.map( ( backup ) => h( 'li', { key: backup.id },
							h( 'strong', null, date( backup.time ) ), h( 'span', { className: 'mm-muted' }, size( backup.size ) ),
							h( 'div', null,
								h( Button, { variant: 'link', onClick: () => api( 'GET', '/files/diff', { path: file.path, backup: backup.id } ).then( ( result ) => setDiff( { ...result, id: backup.id } ), ( e ) => setNote( { status: 'error', text: e.message } ) ) }, __( 'Compare', 'mimic-manager' ) ),
								! config.disabled && h( Button, { variant: 'link', disabled: busy, onClick: () => restore( backup.id ) }, __( 'Restore', 'mimic-manager' ) )
							)
						) ) )
					)
				),
				diff && h( Modal, { title: __( 'Compare with backup', 'mimic-manager' ), size: 'large', onRequestClose: () => setDiff( null ) },
					// The markup comes from wp_text_diff(), which escapes both files.
					diff.html ? h( 'div', { className: 'mm-diff', dangerouslySetInnerHTML: { __html: diff.html } } ) : h( 'p', null, __( 'This backup is the same as the saved file.', 'mimic-manager' ) )
				)
			),
			h( Layer )
		);
	}

	/**
	 * Sends a file in pieces.
	 */
	async function sendFile( file, path, replace, onProgress ) {
		const id = Array.from( window.crypto.getRandomValues( new Uint8Array( 16 ) ), ( byte ) => byte.toString( 16 ).padStart( 2, '0' ) ).join( '' );
		let offset = 0;
		do {
			const piece = file.slice( offset, offset + config.chunk );
			const body = new window.FormData();
			Object.entries( { id, path, offset, size: file.size, name: file.name, replace: replace ? 1 : 0 } ).forEach( ( [ key, value ] ) => body.append( key, value ) );
			body.append( 'piece', piece, 'piece' );
			await api( 'POST', '/files/upload', body );
			offset += piece.size;
			onProgress( offset );
		} while ( offset < file.size );
	}

	function ConflictDialog( { names, onChoose } ) {
		return h( Modal, { title: __( 'Some files already exist', 'mimic-manager' ), onRequestClose: () => onChoose( null ), className: 'mm-dialog' },
			h( 'ul', { className: 'mm-names' }, names.slice( 0, 8 ).map( ( name ) => h( 'li', { key: name }, name ) ), names.length > 8 && h( 'li', null, '…' ) ),
			h( 'p', null, __( 'Replacing keeps a backup of the old version.', 'mimic-manager' ) ),
			h( 'div', { className: 'mm-dialog-actions' },
				h( Button, { variant: 'tertiary', onClick: () => onChoose( null ) }, __( 'Cancel', 'mimic-manager' ) ),
				h( Button, { variant: 'secondary', onClick: () => onChoose( 'keep' ) }, __( 'Keep both', 'mimic-manager' ) ),
				h( Button, { variant: 'primary', onClick: () => onChoose( 'replace' ) }, __( 'Replace', 'mimic-manager' ) )
			)
		);
	}

	function LockButton( { until, onUnlock, onLock } ) {
		const [ , tick ] = useState( 0 );
		useEffect( () => {
			const timer = setInterval( () => tick( ( n ) => n + 1 ), 1000 );
			return () => clearInterval( timer );
		}, [] );
		const left = Math.max( 0, Math.round( ( until - Date.now() ) / 1000 ) );
		if ( config.disabled ) {
			return h( 'span', { className: 'mm-badge' }, __( 'Read-only: file changes are turned off in wp-config.php', 'mimic-manager' ) );
		}
		if ( ! left ) {
			return h( Button, { variant: 'secondary', icon: glyph( 'lock' ), onClick: onUnlock }, __( 'Unlock editing', 'mimic-manager' ) );
		}
		return h( Fragment, null,
			h( 'span', { className: 'mm-badge is-on' },
				/* translators: %s: time left as minutes:seconds. */
				sprintf( __( 'Editing unlocked, %s left', 'mimic-manager' ), Math.floor( left / 60 ) + ':' + String( left % 60 ).padStart( 2, '0' ) ) ),
			h( Button, { variant: 'secondary', onClick: onLock }, __( 'Lock now', 'mimic-manager' ) )
		);
	}

	function Browser( { guarded } ) {
		const [ path, setPath ] = useState( pathFromUrl );
		const [ selected, setSelected ] = useState( [] );
		const [ sort, setSort ] = useState( { by: 'name', down: false } );
		const [ rows, setRows ] = useState( PAGE_ROWS );
		const [ query, setQuery ] = useState( '' );
		const [ contents, setContents ] = useState( false );
		const [ dialog, setDialog ] = useState( null );
		const [ menu, setMenu ] = useState( null );
		const [ clipboard, setClipboard ] = useState( null );
		const [ uploads, setUploads ] = useState( [] );
		const [ dragging, setDragging ] = useState( false );
		const [ version, setVersion ] = useState( 0 );
		const picker = useRef();
		const search = useDelayed( query.trim() );
		const searching = search.length > 1;

		const list = useLoad( () => ( searching ? api( 'GET', '/files/search', { path, query: search, contents: contents ? 1 : 0 } ) : api( 'GET', '/files', { path } ) ), [ path, searching ? search : '', searching && contents ] );
		const items = useMemo( () => {
			const all = ( list.data && ( list.data.items || list.data.results ) ) || [];
			const value = { name: ( item ) => item.name.toLowerCase(), size: ( item ) => item.size, modified: ( item ) => item.modified, mode: ( item ) => item.mode }[ sort.by ];
			const order = ( a, b ) => ( sort.by === 'name' ? a.name.localeCompare( b.name, undefined, { numeric: true } ) : ( value( a ) > value( b ) ? 1 : value( a ) < value( b ) ? -1 : 0 ) );
			return [ ...all ].sort( ( a, b ) => ( b.dir - a.dir ) || ( sort.down ? -order( a, b ) : order( a, b ) ) );
		}, [ list.data, sort ] );
		const chosen = items.filter( ( item ) => selected.includes( item.path ) );

		useEffect( () => {
			const follow = () => {
				setPath( pathFromUrl() );
				setQuery( '' );
			};
			window.addEventListener( 'hashchange', follow );
			return () => window.removeEventListener( 'hashchange', follow );
		}, [] );
		useEffect( () => {
			setSelected( [] );
			setRows( PAGE_ROWS );
		}, [ path, search ] );

		const go = ( to ) => {
			window.location.hash = '/' + to.split( '/' ).map( encodeURIComponent ).join( '/' );
		};
		const refresh = () => {
			setSelected( [] );
			list.reload();
			setVersion( ( n ) => n + 1 );
		};
		const act = ( action ) => guarded( async () => {
			await action();
			refresh();
		} ).catch( fail );
		const close = () => setDialog( null );
		// Dialogs show their own errors, so these reject instead of raising a page notice.
		const submit = ( action ) => async ( value ) => {
			await guarded( () => action( value ) );
			close();
			refresh();
		};

		const open = ( item ) => {
			if ( item.outside ) {
				fail( new Error( __( 'This is a link to a place outside wp-content, so it cannot be opened here.', 'mimic-manager' ) ) );
			} else if ( item.protected ) {
				fail( new Error( __( 'This file is protected because it can hold passwords or server rules.', 'mimic-manager' ) ) );
			} else if ( item.dir ) {
				go( item.path );
			} else if ( IMAGE.test( item.name ) && extension( item.name ) !== 'svg' ) {
				setDialog( { type: 'image', item } );
			} else {
				setDialog( { type: 'editor', item } );
			}
		};

		const trash = ( list_ ) => act( async () => {
			const { ids } = await api( 'POST', '/files/trash', { items: list_.map( ( item ) => item.path ) } );
			/* translators: %d: number of items. */
			toast( sprintf( _n( '%d item moved to the trash.', '%d items moved to the trash.', ids.length, 'mimic-manager' ), ids.length ), [ {
				label: __( 'Undo', 'mimic-manager' ),
				onClick: () => act( () => api( 'POST', '/files/trash/restore', { ids } ) ),
			} ] );
		} );

		const place = ( action, paths ) => async ( target ) => {
			const result = await api( 'POST', '/files/' + action, { items: paths, path: target } );
			toast( action === 'move'
				/* translators: %d: number of items. */
				? sprintf( _n( '%d item moved.', '%d items moved.', result.done, 'mimic-manager' ), result.done )
				/* translators: %d: number of items. */
				: sprintf( _n( '%d item copied.', '%d items copied.', result.done, 'mimic-manager' ), result.done ) );
		};

		const paste = () => clipboard && act( async () => {
			await place( clipboard.action, clipboard.paths )( path );
			if ( clipboard.action === 'move' ) {
				setClipboard( null );
			}
		} );

		const upload = async ( files ) => {
			const taken = files.filter( ( file ) => items.some( ( item ) => item.name === file.name && ! item.dir ) ).map( ( file ) => file.name );
			let choice = 'keep';
			if ( taken.length ) {
				choice = await new Promise( ( resolve ) => setDialog( { type: 'conflict', names: taken, resolve } ) );
				close();
			}
			if ( ! choice ) {
				return;
			}
			try {
				let done = 0;
				for ( const file of files ) {
					const report = ( sent ) => setUploads( [ { name: file.name, sent, size: file.size, done, total: files.length } ] );
					// Guarded per file, so an unlock that runs out only restarts the current one.
					await guarded( () => {
						report( 0 );
						return sendFile( file, path, choice === 'replace', report );
					} );
					done++;
				}
				/* translators: %d: number of files. */
				toast( sprintf( _n( '%d file uploaded.', '%d files uploaded.', done, 'mimic-manager' ), done ) );
			} catch ( e ) {
				fail( e );
			}
			setUploads( [] );
			refresh();
		};
		useEffect( () => {
			const warn = ( event ) => uploads.length && event.preventDefault();
			window.addEventListener( 'beforeunload', warn );
			return () => window.removeEventListener( 'beforeunload', warn );
		}, [ uploads.length ] );

		const drop = ( event ) => {
			event.preventDefault();
			setDragging( false );
			const entries = Array.from( event.dataTransfer.items ).map( ( item ) => item.webkitGetAsEntry && item.webkitGetAsEntry() );
			if ( entries.some( ( entry ) => entry && entry.isDirectory ) ) {
				fail( new Error( __( 'Folders cannot be dropped here. Zip the folder, upload the ZIP, then extract it.', 'mimic-manager' ) ) );
				return;
			}
			const files = Array.from( event.dataTransfer.files );
			if ( files.length ) {
				upload( files );
			}
		};

		const keys = ( event ) => {
			if ( event.target.matches( 'input:not([type=checkbox]), textarea' ) || dialog ) {
				return;
			}
			const command = event.ctrlKey || event.metaKey;
			const key = event.key.toLowerCase();
			const usable = chosen.filter( openable );
			const handlers = {
				delete: () => ! command && chosen.length && trash( chosen ),
				f2: () => chosen.length === 1 && setDialog( { type: 'rename', item: chosen[ 0 ] } ),
				escape: () => setSelected( [] ),
				a: () => command && setSelected( items.map( ( item ) => item.path ) ),
				c: () => command && usable.length && ! String( window.getSelection() ) && setClipboard( { action: 'copy', paths: usable.map( ( item ) => item.path ) } ),
				x: () => command && usable.length && setClipboard( { action: 'move', paths: usable.map( ( item ) => item.path ) } ),
				v: () => command && clipboard && paste(),
			};
			if ( handlers[ key ] && handlers[ key ]() !== false && ( command || key === 'f2' ) && [ 'a', 'x', 'v', 'f2' ].includes( key ) ) {
				event.preventDefault();
			}
		};

		const canWrite = ! config.disabled;
		const actionsFor = ( targets ) => {
			const one = targets.length === 1 ? targets[ 0 ] : null;
			const ok = targets.every( openable );
			const free = targets.every( ( item ) => ! item.locked );
			const paths = targets.map( ( item ) => item.path );
			return [
				[
					one && ok && [ __( 'Open', 'mimic-manager' ), () => open( one ) ],
					one && ok && ! one.dir && extension( one.name ) === 'svg' && [ __( 'Preview', 'mimic-manager' ), () => setDialog( { type: 'image', item: one } ) ],
					ok && ( one && ! one.dir || config.zip ) && [ one && ! one.dir ? __( 'Download', 'mimic-manager' ) : __( 'Download as ZIP', 'mimic-manager' ), () => download( paths ) ],
				],
				canWrite && [
					one && ok && free && [ __( 'Rename', 'mimic-manager' ), () => setDialog( { type: 'rename', item: one } ) ],
					ok && [ __( 'Move or copy to…', 'mimic-manager' ), () => setDialog( { type: 'place', paths } ) ],
					ok && [ __( 'Duplicate', 'mimic-manager' ), () => act( () => api( 'POST', '/files/copy', { items: paths, path: parentOf( paths[ 0 ] ) } ) ) ],
					ok && config.zip && [ __( 'Compress to ZIP', 'mimic-manager' ), () => setDialog( { type: 'zip', paths, name: ( one ? one.name.replace( /\.[^.]+$/, '' ) : 'archive' ) + '.zip' } ) ],
					one && ok && config.zip && extension( one.name ) === 'zip' && [ __( 'Extract', 'mimic-manager' ), () => act( async () => {
						const result = await api( 'POST', '/files/extract', { path: one.path } );
						/* translators: 1: number of files, 2: folder name. */
						toast( sprintf( __( '%1$d files extracted to %2$s.', 'mimic-manager' ), result.count, result.name ) + ( result.skipped ? ' ' + sprintf(
							/* translators: %d: number of files. */
							_n( '%d protected file was left out.', '%d protected files were left out.', result.skipped, 'mimic-manager' ), result.skipped ) : '' ) );
					} ) ],
					one && ok && ! one.link && [ __( 'Permissions', 'mimic-manager' ), () => setDialog( { type: 'mode', item: one } ) ],
				],
				[
					one && ok && [ __( 'Details', 'mimic-manager' ), () => setDialog( { type: 'details', item: one } ) ],
					one && [ __( 'Copy path', 'mimic-manager' ), () => window.navigator.clipboard ? window.navigator.clipboard.writeText( 'wp-content/' + one.path ).then( () => toast( __( 'Path copied.', 'mimic-manager' ) ) ) : toast( 'wp-content/' + one.path ) ],
					searching && one && [ __( 'Show in folder', 'mimic-manager' ), () => { setQuery( '' ); go( parentOf( one.path ) ); } ],
				],
				canWrite && free && [ [ __( 'Move to trash', 'mimic-manager' ), () => trash( targets ), true ] ],
			].map( ( group ) => ( group || [] ).filter( Boolean ) ).filter( ( group ) => group.length );
		};

		const openMenu = ( item, anchor ) => {
			const targets = selected.includes( item.path ) ? chosen : [ item ];
			if ( targets.length === 1 ) {
				setSelected( [ item.path ] );
			}
			setMenu( { targets, anchor } );
		};
		const heading = ( by, label ) => h( 'th', { scope: 'col', className: 'mm-col-' + by, 'aria-sort': sort.by === by ? ( sort.down ? 'descending' : 'ascending' ) : undefined },
			h( 'button', { type: 'button', onClick: () => setSort( { by, down: sort.by === by && ! sort.down } ) }, label,
				sort.by === by && h( 'span', { className: 'dashicons dashicons-arrow-' + ( sort.down ? 'down' : 'up' ) } ) ) );
		const crumbs = path ? path.split( '/' ) : [];

		return h( 'div', { className: 'mm-browser' },
			h( 'nav', { className: 'mm-side', 'aria-label': __( 'Folders', 'mimic-manager' ) }, h( Tree, { current: path, onSelect: go, version } ) ),
			h( 'section', {
				className: 'mm-list' + ( dragging ? ' is-dragging' : '' ), onKeyDown: keys,
				onDragOver: canWrite ? ( event ) => { event.preventDefault(); setDragging( true ); } : undefined,
				onDragLeave: ( event ) => ! event.currentTarget.contains( event.relatedTarget ) && setDragging( false ),
				onDrop: canWrite ? drop : undefined,
			},
				h( 'div', { className: 'mm-bar' },
					h( 'nav', { className: 'mm-crumbs', 'aria-label': __( 'Current folder', 'mimic-manager' ) },
						h( 'button', { type: 'button', onClick: () => go( '' ) }, 'wp-content' ),
						crumbs.map( ( name, index ) => h( Fragment, { key: index }, h( 'span', { 'aria-hidden': true }, '/' ),
							h( 'button', { type: 'button', 'aria-current': index === crumbs.length - 1 ? 'location' : undefined, onClick: () => go( crumbs.slice( 0, index + 1 ).join( '/' ) ) }, name ) ) )
					),
					h( 'div', { className: 'mm-actions' },
						clipboard && canWrite && h( Button, { variant: 'secondary', onClick: paste },
							/* translators: %d: number of items. */
							sprintf( _n( 'Paste %d item', 'Paste %d items', clipboard.paths.length, 'mimic-manager' ), clipboard.paths.length ) ),
						canWrite && h( Fragment, null,
							h( 'input', { ref: picker, type: 'file', multiple: true, hidden: true, onChange: ( event ) => {
								const files = Array.from( event.target.files );
								event.target.value = '';
								if ( files.length ) {
									upload( files );
								}
							} } ),
							h( DropdownMenu, { icon: glyph( 'plus-alt2' ), text: __( 'New', 'mimic-manager' ), label: __( 'New', 'mimic-manager' ), toggleProps: { variant: 'secondary' }, controls: [
								{ title: __( 'File', 'mimic-manager' ), icon: glyph( 'media-default' ), onClick: () => setDialog( { type: 'create', dir: false } ) },
								{ title: __( 'Folder', 'mimic-manager' ), icon: glyph( 'category' ), onClick: () => setDialog( { type: 'create', dir: true } ) },
								{ title: __( 'Import from URL', 'mimic-manager' ), icon: glyph( 'admin-site' ), onClick: () => setDialog( { type: 'import' } ) },
							] } ),
							h( Button, { variant: 'primary', icon: glyph( 'upload' ), disabled: uploads.length > 0, onClick: () => picker.current.click() }, __( 'Upload', 'mimic-manager' ) )
						)
					)
				),
				h( 'div', { className: 'mm-bar mm-searchbar' },
					h( SearchControl, { label: __( 'Search this folder', 'mimic-manager' ), placeholder: __( 'Search this folder', 'mimic-manager' ), value: query, onChange: setQuery, __nextHasNoMarginBottom: true } ),
					h( CheckboxControl, { label: __( 'Look inside files', 'mimic-manager' ), checked: contents, onChange: setContents, __nextHasNoMarginBottom: true } ),
					chosen.length > 0 && h( 'div', { className: 'mm-selection' },
						/* translators: %d: number of items. */
						h( 'span', null, sprintf( _n( '%d selected', '%d selected', chosen.length, 'mimic-manager' ), chosen.length ) ),
						h( Button, { variant: 'secondary', size: 'compact', 'aria-haspopup': 'menu', onClick: ( event ) => setMenu( { targets: chosen, anchor: event.currentTarget } ) }, __( 'Actions', 'mimic-manager' ) ),
						h( Button, { variant: 'tertiary', size: 'compact', onClick: () => setSelected( [] ) }, __( 'Clear', 'mimic-manager' ) )
					)
				),
				uploads.map( ( job ) => h( 'div', { key: 'upload', className: 'mm-upload', role: 'status' },
					h( 'span', null, job.name, job.total > 1 && ` (${ job.done + 1 }/${ job.total })` ),
					h( 'progress', { max: job.size || 1, value: job.sent, 'aria-label': job.name } ),
					h( 'span', null, size( job.sent ) + ' / ' + size( job.size ) )
				) ),
				list.error && h( Notice, { status: 'error', isDismissible: false }, list.error, ' ', path && h( Button, { variant: 'link', onClick: () => go( '' ) }, __( 'Go to wp-content', 'mimic-manager' ) ) ),
				list.data && list.data.partial && h( Notice, { status: 'warning', isDismissible: false }, __( 'There are more matches than shown. Search a smaller folder or a longer word.', 'mimic-manager' ) ),
				h( 'div', { className: 'mm-scroll' + ( list.loading ? ' is-loading' : '' ), 'aria-busy': list.loading },
					items.length > 0 && h( 'table', { className: 'mm-table' },
						h( 'thead', null, h( 'tr', null,
							h( 'td', { className: 'mm-col-check' }, h( 'input', { type: 'checkbox', 'aria-label': __( 'Select all', 'mimic-manager' ), checked: chosen.length === items.length, onChange: ( event ) => setSelected( event.target.checked ? items.map( ( item ) => item.path ) : [] ) } ) ),
							heading( 'name', __( 'Name', 'mimic-manager' ) ), heading( 'size', __( 'Size', 'mimic-manager' ) ), heading( 'modified', __( 'Modified', 'mimic-manager' ) ), heading( 'mode', __( 'Mode', 'mimic-manager' ) ),
							h( 'td', { className: 'mm-col-menu' } )
						) ),
						h( 'tbody', null, items.slice( 0, rows ).map( ( item ) => h( 'tr', {
							key: item.path,
							className: ( selected.includes( item.path ) ? 'is-selected' : '' ) + ( openable( item ) ? '' : ' is-closed' ) + ( clipboard && clipboard.action === 'move' && clipboard.paths.includes( item.path ) ? ' is-cut' : '' ),
							onContextMenu: ( event ) => {
								event.preventDefault();
								const box = new window.DOMRect( event.clientX, event.clientY, 0, 0 );
								openMenu( item, { getBoundingClientRect: () => box, ownerDocument: document } );
							},
						},
							h( 'td', { className: 'mm-col-check' }, h( 'input', {
								type: 'checkbox', checked: selected.includes( item.path ),
								/* translators: %s: file name. */
								'aria-label': sprintf( __( 'Select %s', 'mimic-manager' ), item.name ),
								onChange: () => setSelected( selected.includes( item.path ) ? selected.filter( ( p ) => p !== item.path ) : [ ...selected, item.path ] ),
							} ) ),
							h( 'td', { className: 'mm-col-name' },
								h( 'button', { type: 'button', className: 'mm-name', onClick: () => open( item ) }, h( 'span', { className: 'dashicons dashicons-' + icon( item ) + ( item.dir ? ' is-folder' : '' ), 'aria-hidden': true } ), h( 'span', null, item.name ) ),
								item.protected && h( 'span', { className: 'mm-tag' }, __( 'Protected', 'mimic-manager' ) ),
								item.outside && h( 'span', { className: 'mm-tag' }, __( 'Outside link', 'mimic-manager' ) ),
								searching && h( 'div', { className: 'mm-muted' }, item.path, item.line && `:${ item.line }` ),
								item.excerpt && h( 'code', { className: 'mm-excerpt' }, item.excerpt )
							),
							h( 'td', { className: 'mm-col-size' }, item.dir ? '—' : size( item.size ) ),
							h( 'td', { className: 'mm-col-modified' }, item.modified ? date( item.modified ) : '—' ),
							h( 'td', { className: 'mm-col-mode' }, item.mode ),
							h( 'td', { className: 'mm-col-menu' }, h( Button, {
								icon: glyph( 'ellipsis' ), size: 'small', 'aria-haspopup': 'menu',
								/* translators: %s: file name. */
								label: sprintf( __( 'Actions for %s', 'mimic-manager' ), item.name ),
								onClick: ( event ) => openMenu( item, event.currentTarget ),
							} ) )
						) ) )
					),
					items.length > rows && h( Button, { variant: 'secondary', className: 'mm-more', onClick: () => setRows( rows + PAGE_ROWS ) },
						/* translators: %d: number of items not shown. */
						sprintf( __( 'Show more (%d left)', 'mimic-manager' ), items.length - rows ) ),
					! items.length && ( list.loading ? h( Spinner ) : ! list.error && h( 'div', { className: 'mm-empty' },
						h( 'p', null, searching ? __( 'Nothing matches your search.', 'mimic-manager' ) : __( 'This folder is empty.', 'mimic-manager' ) ),
						! searching && canWrite && h( 'p', { className: 'mm-muted' }, __( 'Drop files here to upload them.', 'mimic-manager' ) )
					) )
				)
			),
			menu && h( Popover, { anchor: menu.anchor, placement: 'bottom-start', onClose: () => setMenu( null ), focusOnMount: 'firstElement' },
				h( 'div', { className: 'mm-menu', role: 'menu' }, actionsFor( menu.targets ).map( ( group, index ) => h( MenuGroup, { key: index }, group.map( ( [ label, action, danger ] ) => h( MenuItem, {
					key: label, isDestructive: !! danger,
					onClick: () => {
						setMenu( null );
						action();
					},
				}, label ) ) ) ),
				menu.targets.length === 1 && menu.targets[ 0 ].locked && h( 'p', { className: 'mm-muted' }, menu.targets[ 0 ].locked )
				)
			),
			dialog && dialog.type === 'editor' && h( Editor, { item: dialog.item, guarded, onClose: () => { close(); list.reload(); } } ),
			dialog && dialog.type === 'image' && h( Modal, { title: dialog.item.name, onRequestClose: close, size: 'large' }, h( 'img', { className: 'mm-preview', src: dialog.item.url + '?' + dialog.item.modified, alt: dialog.item.name } ), h( 'p', { className: 'mm-muted' }, size( dialog.item.size ) ) ),
			dialog && dialog.type === 'conflict' && h( ConflictDialog, { names: dialog.names, onChoose: dialog.resolve } ),
			dialog && dialog.type === 'details' && h( DetailsDialog, { item: dialog.item, onClose: close } ),
			dialog && dialog.type === 'mode' && h( ModeDialog, { item: dialog.item, onClose: close, onSubmit: submit( ( mode ) => api( 'POST', '/files/chmod', { path: dialog.item.path, mode } ) ) } ),
			dialog && dialog.type === 'rename' && h( TextDialog, { title: __( 'Rename', 'mimic-manager' ), label: __( 'New name', 'mimic-manager' ), submit: __( 'Rename', 'mimic-manager' ), value: dialog.item.name, onClose: close, onSubmit: submit( ( name ) => api( 'POST', '/files/rename', { path: dialog.item.path, name } ) ) } ),
			dialog && dialog.type === 'create' && h( TextDialog, { title: dialog.dir ? __( 'New folder', 'mimic-manager' ) : __( 'New file', 'mimic-manager' ), label: __( 'Name', 'mimic-manager' ), submit: __( 'Create', 'mimic-manager' ), onClose: close, onSubmit: submit( ( name ) => api( 'POST', '/files/create', { path, name, dir: dialog.dir ? 1 : 0 } ) ) } ),
			dialog && dialog.type === 'import' && h( TextDialog, { title: __( 'Import from URL', 'mimic-manager' ), label: __( 'File address', 'mimic-manager' ), type: 'url', help: __( 'Your server downloads the file into this folder. Only file types allowed in the media library, up to 200 MB.', 'mimic-manager' ), submit: __( 'Import', 'mimic-manager' ), onClose: close, onSubmit: submit( ( url ) => api( 'POST', '/files/import', { url, path } ) ) } ),
			dialog && dialog.type === 'zip' && h( TextDialog, { title: __( 'Compress to ZIP', 'mimic-manager' ), label: __( 'Archive name', 'mimic-manager' ), submit: __( 'Compress', 'mimic-manager' ), value: dialog.name, onClose: close, onSubmit: submit( async ( name ) => {
				const result = await api( 'POST', '/files/compress', { items: dialog.paths, path, name } );
				/* translators: %s: archive name. */
				toast( sprintf( __( '%s created.', 'mimic-manager' ), result.name ) + ( result.skipped ? ' ' + sprintf(
					/* translators: %d: number of files. */
					_n( '%d protected file was left out.', '%d protected files were left out.', result.skipped, 'mimic-manager' ), result.skipped ) : '' ) );
			} ) } ),
			dialog && dialog.type === 'place' && h( PlaceDialog, { count: dialog.paths.length, start: path, onClose: close, onMove: submit( place( 'move', dialog.paths ) ), onCopy: submit( place( 'copy', dialog.paths ) ) } )
		);
	}

	function TrashView( { guarded } ) {
		const { data, loading, error, reload, setData } = useLoad( () => api( 'GET', '/files/trash' ), [] );
		const restore = ( item ) => guarded( async () => {
			const { paths } = await api( 'POST', '/files/trash/restore', { ids: [ item.id ] } );
			/* translators: %s: path. */
			toast( sprintf( __( 'Restored to %s.', 'mimic-manager' ), paths[ 0 ] ) );
			reload();
		} ).catch( fail );
		const destroy = async ( ids, message ) => {
			if ( await ask( __( 'Delete for good?', 'mimic-manager' ), message, __( 'Delete for good', 'mimic-manager' ) ) ) {
				guarded( async () => setData( await api( 'POST', '/files/trash/delete', { ids } ) ) ).catch( ( e ) => {
					fail( e );
					reload();
				} );
			}
		};
		if ( error ) {
			return h( Notice, { status: 'error', isDismissible: false }, error );
		}
		if ( loading && ! data ) {
			return h( Spinner );
		}
		const days = config.settings.trash_days;
		return h( 'div', { className: 'mm-card' },
			h( 'div', { className: 'mm-bar' },
				/* translators: %d: number of days. */
				h( 'p', { className: 'mm-muted' }, days ? sprintf( _n( 'Items are deleted for good after %d day.', 'Items are deleted for good after %d days.', days, 'mimic-manager' ), days ) : __( 'Items stay here until you delete them.', 'mimic-manager' ) ),
				data.length > 0 && ! config.disabled && h( Button, { variant: 'secondary', isDestructive: true, onClick: () => destroy( data.map( ( item ) => item.id ), __( 'Everything in the trash will be deleted. This cannot be undone.', 'mimic-manager' ) ) }, __( 'Empty trash', 'mimic-manager' ) )
			),
			data.length ? h( 'table', { className: 'mm-table' },
				h( 'thead', null, h( 'tr', null, h( 'th', { scope: 'col' }, __( 'Was at', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'Trashed', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'By', 'mimic-manager' ) ), h( 'td' ) ) ),
				h( 'tbody', null, data.map( ( item ) => h( 'tr', { key: item.id },
					h( 'td', { className: 'mm-col-name' }, h( 'span', { className: 'dashicons dashicons-' + ( item.dir ? 'category is-folder' : 'media-default' ), 'aria-hidden': true } ), ' ', item.path ),
					h( 'td', null, date( item.time ) ), h( 'td', null, item.user ),
					h( 'td', { className: 'mm-row-actions' }, ! config.disabled && h( Fragment, null,
						h( Button, { variant: 'link', onClick: () => restore( item ) }, __( 'Restore', 'mimic-manager' ) ),
						/* translators: %s: path. */
						h( Button, { variant: 'link', isDestructive: true, onClick: () => destroy( [ item.id ], sprintf( __( '%s will be deleted. This cannot be undone.', 'mimic-manager' ), item.path ) ) }, __( 'Delete for good', 'mimic-manager' ) )
					) )
				) ) )
			) : h( 'div', { className: 'mm-empty' }, h( 'p', null, __( 'The trash is empty.', 'mimic-manager' ) ) )
		);
	}

	function LogView() {
		const { data, error } = useLoad( () => api( 'GET', '/files/log' ), [] );
		const labels = {
			unlocked: __( 'Unlocked editing', 'mimic-manager' ), unlock_failed: __( 'Entered a wrong password', 'mimic-manager' ), saved: __( 'Saved', 'mimic-manager' ),
			created: __( 'Created', 'mimic-manager' ), renamed: __( 'Renamed', 'mimic-manager' ), moved: __( 'Moved', 'mimic-manager' ), copied: __( 'Copied', 'mimic-manager' ),
			trashed: __( 'Trashed', 'mimic-manager' ), restored: __( 'Restored from trash', 'mimic-manager' ), deleted: __( 'Deleted for good', 'mimic-manager' ),
			backup_restored: __( 'Restored a backup of', 'mimic-manager' ), chmod: __( 'Changed permissions of', 'mimic-manager' ), uploaded: __( 'Uploaded', 'mimic-manager' ),
			compressed: __( 'Compressed to', 'mimic-manager' ), extracted: __( 'Extracted', 'mimic-manager' ), reverted: __( 'Change undone after a fatal error', 'mimic-manager' ),
			legacy_move_failed: __( 'Could not move old data', 'mimic-manager' ),
		};
		if ( error ) {
			return h( Notice, { status: 'error', isDismissible: false }, error );
		}
		return h( 'div', { className: 'mm-card' }, ! data ? h( Spinner ) : ! data.length ? h( 'div', { className: 'mm-empty' }, h( 'p', null, __( 'File changes will be listed here.', 'mimic-manager' ) ) ) : h( 'table', { className: 'mm-table' },
			h( 'thead', null, h( 'tr', null, h( 'th', { scope: 'col' }, __( 'When', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'Who', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'What', 'mimic-manager' ) ) ) ),
			h( 'tbody', null, data.map( ( entry, index ) => h( 'tr', { key: index }, h( 'td', null, date( entry.time ) ), h( 'td', null, entry.user ), h( 'td', { className: 'mm-wrap' }, ( labels[ entry.action ] || entry.action ) + ' ' + entry.detail ) ) ) )
		) );
	}

	function App() {
		const [ view, setView ] = useState( 'files' );
		const [ until, setUntil ] = useState( Date.now() + config.unlocked * 1000 );
		const deadline = useRef( until );
		deadline.current = until;

		const requestUnlock = () => new Promise( ( resolve, reject ) => setPrompt( () => h( UnlockDialog, {
			onUnlock: ( seconds ) => {
				deadline.current = Date.now() + seconds * 1000;
				setUntil( deadline.current );
				setPrompt( null );
				resolve();
			},
			onClose: () => {
				setPrompt( null );
				reject( new Error( __( 'Editing is still locked, so nothing was changed.', 'mimic-manager' ) ) );
			},
		} ) ) );
		// Runs a change. When editing is locked, asks for the password first and then carries on.
		const guarded = async ( action ) => {
			if ( deadline.current <= Date.now() ) {
				await requestUnlock();
			}
			try {
				return await action();
			} catch ( e ) {
				if ( e.code !== 'mimic_manager_locked' ) {
					throw e;
				}
				setUntil( 0 );
				await requestUnlock();
				return action();
			}
		};
		const manualUnlock = () => requestUnlock().catch( () => {} );
		const tabs = [ [ 'files', __( 'Files', 'mimic-manager' ) ], [ 'trash', __( 'Trash', 'mimic-manager' ) ], [ 'log', __( 'Activity', 'mimic-manager' ) ] ];

		return h( Page, {
			title: __( 'File Manager', 'mimic-manager' ),
			actions: h( LockButton, { until, onUnlock: manualUnlock, onLock: () => api( 'POST', '/files/lock' ).then( () => setUntil( 0 ), fail ) } ),
		},
			h( 'div', { className: 'mm-tabs' }, tabs.map( ( [ id, label ] ) => h( 'button', { key: id, type: 'button', 'aria-pressed': view === id, onClick: () => setView( id ) }, label ) ) ),
			view === 'files' && h( Browser, { guarded } ),
			view === 'trash' && h( TrashView, { guarded } ),
			view === 'log' && h( LogView )
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
