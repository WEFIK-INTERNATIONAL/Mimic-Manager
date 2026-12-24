/**
 * File Manager screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, Fragment, useState, useEffect, useRef, useMemo } = wp.element;
	const { Button, CheckboxControl, DropdownMenu, MenuGroup, MenuItem, Modal, Notice, Popover, SearchControl, Spinner, TextControl } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const { icon, useStored, size, date, toast, fail, warn, ask, setPrompt, Layer, Page, useLoad, useDelayed } = ui;
	const config = window.mimicManager;

	const IMAGE = /\.(jpe?g|png|gif|webp|avif|svg|ico|bmp)$/i;
	const MODES = {
		php: 'application/x-httpd-php', phtml: 'application/x-httpd-php', inc: 'application/x-httpd-php',
		js: 'text/javascript', mjs: 'text/javascript', jsx: 'text/jsx', ts: 'text/typescript', json: 'application/json', map: 'application/json',
		css: 'text/css', scss: 'text/x-scss', less: 'text/x-less', html: 'text/html', htm: 'text/html', twig: 'text/html',
		xml: 'application/xml', svg: 'application/xml', md: 'text/x-markdown', yml: 'text/x-yaml', yaml: 'text/x-yaml', sh: 'text/x-sh',
	};
	const PAGE_ROWS = 500;

	const UNCHECKED = {
		unverified: () => __( 'Done, but the server could not load your site to check it. Open your site to make sure it works.', 'mimic-manager' ),
		already_broken: () => __( 'Done. Your site was already showing a fatal error before this change, and still is.', 'mimic-manager' ),
	};
	// Says so when a change to active code could not be checked. Saving and restoring a backup do that themselves.
	const api = async ( method, path, data ) => {
		const result = await ui.api( method, path, data );
		const { guard } = ( result && ( result.item || result ) ) || {};
		if ( UNCHECKED[ guard ] && ! [ '/files/content', '/files/restore-backup' ].includes( path ) ) {
			warn( UNCHECKED[ guard ]() );
		}
		return result;
	};

	const extension = ( name ) => ( name.includes( '.' ) ? name.split( '.' ).pop().toLowerCase() : '' );
	const parentOf = ( path ) => path.split( '/' ).slice( 0, -1 ).join( '/' );
	const pathFromUrl = () => decodeURIComponent( window.location.hash.replace( /^#\/?/, '' ) );
	const openable = ( item ) => ! item.outside && ! item.protected;

	function kind( item ) {
		const ext = extension( item.name );
		if ( item.outside || item.link ) {
			return 'link';
		}
		if ( item.protected ) {
			return 'lock';
		}
		if ( item.dir ) {
			return 'folder';
		}
		if ( IMAGE.test( item.name ) ) {
			return 'file-image';
		}
		if ( [ 'zip', 'gz', 'tar', 'tgz', 'rar', '7z' ].includes( ext ) ) {
			return 'file-archive';
		}
		if ( [ 'mp4', 'mov', 'webm', 'mp3', 'wav', 'ogg' ].includes( ext ) ) {
			return 'film';
		}
		return MODES[ ext ] ? 'file-code' : 'file';
	}

	const FileIcon = ( { item, large } ) => h( 'span', { className: 'mm-file is-' + kind( item ) + ( large ? ' is-large' : '' ) }, icon( kind( item ), large ? 36 : 18 ) );

	// Larger pictures would make a folder slow to open, so they get an icon.
	const hasThumb = ( item ) => ! item.dir && item.url && openable( item ) && IMAGE.test( item.name ) && item.size < 1.5 * 1024 * 1024;

	function Empty( { name, title, children } ) {
		return h( 'div', { className: 'mm-empty' }, h( 'span', { className: 'mm-empty-icon' }, icon( name, 28 ) ), h( 'p', null, title ), children );
	}

	/**
	 * Moves items to the trash and offers to undo it.
	 */
	async function trashItems( items, guarded, after ) {
		try {
			const { ids } = await guarded( () => api( 'POST', '/files/trash', { items: items.map( ( item ) => item.path ) } ) );
			/* translators: %d: number of items. */
			toast( sprintf( _n( '%d item moved to the trash.', '%d items moved to the trash.', ids.length, 'mimic-manager' ), ids.length ), [ {
				label: __( 'Undo', 'mimic-manager' ),
				onClick: () => guarded( () => api( 'POST', '/files/trash/restore', { ids } ) ).then( after, fail ),
			} ] );
		} catch ( e ) {
			fail( e );
			// Backing out of the password changed nothing, so the selection stays.
			if ( e.cancelled ) {
				return;
			}
		}
		after();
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

	function BackupList( { backups, busy, onCompare, onRestore } ) {
		return h( 'ul', { className: 'mm-backups' }, backups.map( ( backup ) => h( 'li', { key: backup.id },
			h( 'strong', null, date( backup.time ) ), h( 'span', { className: 'mm-muted' }, size( backup.size ) ),
			h( 'div', null,
				onCompare && h( Button, { variant: 'link', onClick: () => onCompare( backup.id ) }, __( 'Compare', 'mimic-manager' ) ),
				! config.disabled && h( Button, { variant: 'link', disabled: busy, onClick: () => onRestore( backup.id ) }, __( 'Restore', 'mimic-manager' ) )
			)
		) ) );
	}

	function DetailsDialog( { item, onRestore, onClose } ) {
		const { data, error } = useLoad( () => api( 'GET', '/files/details', { path: item.path } ), [] );
		const [ busy, setBusy ] = useState( false );
		const [ problem, setProblem ] = useState( '' );
		const restore = ( id ) => {
			setBusy( true );
			setProblem( '' );
			onRestore( id ).catch( ( e ) => {
				setProblem( e.message );
				setBusy( false );
			} );
		};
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
			( error || problem ) && h( Notice, { status: 'error', isDismissible: false }, error || problem ),
			h( 'dl', { className: 'mm-details' }, rows.map( ( [ name, value ] ) => h( Fragment, { key: name }, h( 'dt', null, name ), h( 'dd', null, value ) ) ) ),
			! data && ! error && h( Spinner ),
			! item.dir && item.url && h( 'p', null, h( 'a', { href: item.url, target: '_blank', rel: 'noreferrer' }, __( 'Open public address', 'mimic-manager' ) ) ),
			data && data.backups && data.backups.length > 0 && h( Fragment, null,
				h( 'h3', null, __( 'Backups', 'mimic-manager' ) ),
				h( BackupList, { backups: data.backups, busy, onRestore: restore } )
			)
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
				}, icon( open[ path ] ? 'chevron-down' : 'chevron-right', 14 ) ),
				h( 'button', { type: 'button', className: 'mm-tree-name', 'aria-current': path === current ? 'true' : undefined, onClick: () => onSelect( path ) }, h( 'span', { className: 'mm-file is-folder' }, icon( path === current ? 'folder-open' : 'folder', 16 ) ), name )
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

	// Says how many protected files a ZIP operation left out.
	const leftOut = ( count ) => ( count ? ' ' + sprintf(
		/* translators: %d: number of files. */
		_n( '%d protected file was left out.', '%d protected files were left out.', count, 'mimic-manager' ), count ) : '' );

	const GUARD_NOTE = {
		passed: () => __( 'Saved. Your site was loaded afterwards and still works.', 'mimic-manager' ),
		unverified: () => __( 'Saved, but the server could not load your site to check it. Open your site to make sure it works.', 'mimic-manager' ),
		already_broken: () => __( 'Saved. Your site was already showing a fatal error before this change, and still is.', 'mimic-manager' ),
		not_needed: () => __( 'Saved.', 'mimic-manager' ),
	};
	const RESTORED = () => __( 'Backup restored. The version it replaced was backed up too.', 'mimic-manager' );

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
				const { guard } = await api( 'POST', '/files/restore-backup', { path: file.path, backup: id } );
				const result = await api( 'GET', '/files/content', { path: file.path } );
				setFile( result );
				setDiff( null );
				if ( mirror.current ) {
					mirror.current.setValue( result.content );
				} else {
					area.current.value = result.content;
				}
				setDirty( false );
				setNote( [ 'passed', 'not_needed' ].includes( guard ) ? { status: 'success', text: RESTORED() } : { status: 'warning', text: GUARD_NOTE[ guard ]() } );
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
						h( BackupList, { backups: file.backups, busy, onRestore: restore, onCompare: ( backup ) => api( 'GET', '/files/diff', { path: file.path, backup } ).then( setDiff, ( e ) => setNote( { status: 'error', text: e.message } ) ) } )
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
			h( 'p', null, __( 'Replacing keeps a backup of the old version. You can restore it from the details of the file.', 'mimic-manager' ) ),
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
			return h( 'span', { className: 'mm-badge' }, icon( 'lock', 14 ), __( 'Read-only: file changes are turned off in wp-config.php', 'mimic-manager' ) );
		}
		if ( ! left ) {
			return h( Button, { variant: 'secondary', icon: icon( 'lock' ), onClick: onUnlock }, __( 'Unlock editing', 'mimic-manager' ) );
		}
		return h( Fragment, null,
			h( 'span', { className: 'mm-badge is-on' }, icon( 'lock-open', 14 ),
				/* translators: %s: time left as minutes:seconds. */
				sprintf( __( 'Editing unlocked, %s left', 'mimic-manager' ), Math.floor( left / 60 ) + ':' + String( left % 60 ).padStart( 2, '0' ) ) ),
			h( Button, { variant: 'secondary', onClick: onLock }, __( 'Lock now', 'mimic-manager' ) )
		);
	}

	function KeysDialog( { onClose } ) {
		const command = /Mac|iPhone|iPad/.test( window.navigator.platform ) ? '⌘' : 'Ctrl';
		const rows = [
			[ [ '/' ], __( 'Search this folder', 'mimic-manager' ) ], [ [ command, 'A' ], __( 'Select all', 'mimic-manager' ) ], [ [ command, 'C' ], __( 'Copy', 'mimic-manager' ) ],
			[ [ command, 'X' ], __( 'Cut', 'mimic-manager' ) ], [ [ command, 'V' ], __( 'Paste', 'mimic-manager' ) ], [ [ 'F2' ], __( 'Rename', 'mimic-manager' ) ],
			[ [ 'Delete' ], __( 'Move to trash', 'mimic-manager' ) ], [ [ 'Esc' ], __( 'Clear selection', 'mimic-manager' ) ], [ [ command, 'S' ], __( 'Save file', 'mimic-manager' ) ], [ [ '?' ], __( 'Show this list', 'mimic-manager' ) ],
		];
		return h( Dialog, { title: __( 'Keyboard shortcuts', 'mimic-manager' ), onClose }, h( 'dl', { className: 'mm-keys' }, rows.map( ( [ keys, label ] ) => h( 'div', { key: label }, h( 'dt', null, label ), h( 'dd', null, keys.map( ( key ) => h( 'kbd', { key }, key ) ) ) ) ) ) );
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
		const [ layout, setLayout ] = useStored( 'layout', 'list' );
		const [ pins, setPins ] = useStored( 'pins', [] );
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

		const trash = ( targets ) => trashItems( targets, guarded, refresh );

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
			// Says why at once, instead of asking for the password and refusing afterwards.
			const free = () => {
				const held = chosen.find( ( item ) => item.locked );
				if ( held ) {
					fail( new Error( held.name + ': ' + held.locked ) );
				}
				return ! held;
			};
			const handlers = {
				delete: () => ! command && chosen.length && free() && trash( chosen ),
				f2: () => usable.length === 1 && chosen.length === 1 && free() && setDialog( { type: 'rename', item: chosen[ 0 ] } ),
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

		useEffect( () => {
			const shortcuts = ( event ) => {
				if ( dialog || menu || event.ctrlKey || event.metaKey || event.altKey || event.target.closest( 'input, textarea, select, [role=dialog]' ) ) {
					return;
				}
				if ( event.key === '/' ) {
					event.preventDefault();
					document.querySelector( '.mm-searchbar input[type=search]' ).focus();
				} else if ( event.key === '?' ) {
					setDialog( { type: 'keys' } );
				}
			};
			document.addEventListener( 'keydown', shortcuts );
			return () => document.removeEventListener( 'keydown', shortcuts );
		}, [ dialog, menu ] );

		const canWrite = ! config.disabled;
		const zipName = ( targets ) => ( targets.length === 1 ? targets[ 0 ].name.replace( /\.[^.]+$/, '' ) : 'archive' ) + '.zip';
		const actionsFor = ( targets ) => {
			const one = targets.length === 1 ? targets[ 0 ] : null;
			const ok = targets.every( openable );
			const free = targets.every( ( item ) => ! item.locked );
			const paths = targets.map( ( item ) => item.path );
			const pinned = one && pins.includes( one.path );
			// Each action: label, what it does, icon, whether it is destructive.
			return [
				[
					one && ok && [ __( 'Open', 'mimic-manager' ), () => open( one ), one.dir ? 'folder-open' : 'file' ],
					one && ok && ! one.dir && extension( one.name ) === 'svg' && [ __( 'Preview', 'mimic-manager' ), () => setDialog( { type: 'image', item: one } ), 'file-image' ],
					ok && ( ( one && ! one.dir ) || config.zip ) && [ one && ! one.dir ? __( 'Download', 'mimic-manager' ) : __( 'Download as ZIP', 'mimic-manager' ), () => download( paths ), 'download' ],
				],
				canWrite && [
					one && ok && free && [ __( 'Rename', 'mimic-manager' ), () => setDialog( { type: 'rename', item: one } ), 'pencil' ],
					ok && [ __( 'Move or copy to…', 'mimic-manager' ), () => setDialog( { type: 'place', paths } ), 'folder-input' ],
					ok && [ __( 'Duplicate', 'mimic-manager' ), () => act( () => api( 'POST', '/files/copy', { items: paths, path: parentOf( paths[ 0 ] ) } ) ), 'copy' ],
					ok && config.zip && [ __( 'Compress to ZIP', 'mimic-manager' ), () => setDialog( { type: 'zip', paths, name: zipName( targets ) } ), 'file-archive' ],
					one && ok && config.zip && extension( one.name ) === 'zip' && [ __( 'Extract', 'mimic-manager' ), () => act( async () => {
						const result = await api( 'POST', '/files/extract', { path: one.path } );
						/* translators: 1: number of files, 2: folder name. */
						toast( sprintf( __( '%1$d files extracted to %2$s.', 'mimic-manager' ), result.count, result.name ) + leftOut( result.skipped ) );
					} ), 'folder-open' ],
					one && ok && ! one.link && [ __( 'Permissions', 'mimic-manager' ), () => setDialog( { type: 'mode', item: one } ), 'shield-check' ],
				],
				[
					one && ok && one.dir && [ pinned ? __( 'Unpin', 'mimic-manager' ) : __( 'Pin to sidebar', 'mimic-manager' ), () => setPins( pinned ? pins.filter( ( pin ) => pin !== one.path ) : [ ...pins, one.path ] ), 'pin' ],
					one && ok && [ __( 'Details', 'mimic-manager' ), () => setDialog( { type: 'details', item: one } ), 'info' ],
					one && [ __( 'Copy path', 'mimic-manager' ), () => ( window.navigator.clipboard ? window.navigator.clipboard.writeText( 'wp-content/' + one.path ).then( () => toast( __( 'Path copied.', 'mimic-manager' ) ) ) : toast( 'wp-content/' + one.path ) ), 'link' ],
					searching && one && [ __( 'Show in folder', 'mimic-manager' ), () => {
						setQuery( '' );
						go( parentOf( one.path ) );
					}, 'folder' ],
				],
				canWrite && free && [ [ __( 'Move to trash', 'mimic-manager' ), () => trash( targets ), 'trash-2', true ] ],
			].map( ( group ) => ( group || [] ).filter( Boolean ) ).filter( ( group ) => group.length );
		};
		const canPlace = chosen.length > 0 && canWrite && chosen.every( openable );
		const toggle = ( item ) => setSelected( selected.includes( item.path ) ? selected.filter( ( path_ ) => path_ !== item.path ) : [ ...selected, item.path ] );
		const itemProps = ( item ) => ( {
			key: item.path,
			className: ( selected.includes( item.path ) ? 'is-selected' : '' ) + ( openable( item ) ? '' : ' is-closed' ) + ( clipboard && clipboard.action === 'move' && clipboard.paths.includes( item.path ) ? ' is-cut' : '' ),
			onContextMenu: ( event ) => {
				event.preventDefault();
				const box = new window.DOMRect( event.clientX, event.clientY, 0, 0 );
				openMenu( item, { getBoundingClientRect: () => box, ownerDocument: document } );
			},
		} );
		const itemCheck = ( item ) => h( 'input', {
			type: 'checkbox', checked: selected.includes( item.path ),
			/* translators: %s: file name. */
			'aria-label': sprintf( __( 'Select %s', 'mimic-manager' ), item.name ),
			onChange: () => toggle( item ),
		} );
		const itemMenu = ( item ) => h( Button, {
			icon: icon( 'ellipsis-vertical', 16 ), size: 'small', 'aria-haspopup': 'menu',
			/* translators: %s: file name. */
			label: sprintf( __( 'Actions for %s', 'mimic-manager' ), item.name ),
			onClick: ( event ) => openMenu( item, event.currentTarget ),
		} );

		const openMenu = ( item, anchor ) => {
			const targets = selected.includes( item.path ) ? chosen : [ item ];
			if ( targets.length === 1 ) {
				setSelected( [ item.path ] );
			}
			setMenu( { targets, anchor } );
		};
		const heading = ( by, label ) => h( 'th', { scope: 'col', className: 'mm-col-' + by, 'aria-sort': sort.by === by ? ( sort.down ? 'descending' : 'ascending' ) : undefined },
			h( 'button', { type: 'button', onClick: () => setSort( { by, down: sort.by === by && ! sort.down } ) }, label,
				sort.by === by && icon( sort.down ? 'chevron-down' : 'chevron-up', 14 ) ) );
		const crumbs = path ? path.split( '/' ) : [];

		return h( 'div', { className: 'mm-browser' },
			h( 'nav', { className: 'mm-side', 'aria-label': __( 'Folders', 'mimic-manager' ) },
				pins.length > 0 && h( 'div', { className: 'mm-pins' }, h( 'h2', null, __( 'Pinned', 'mimic-manager' ) ), pins.map( ( pin ) => h( 'button', { key: pin, type: 'button', title: pin, 'aria-current': pin === path ? 'true' : undefined, onClick: () => go( pin ) }, icon( 'pin', 14 ), pin.split( '/' ).pop() ) ) ),
				h( Tree, { current: path, onSelect: go, version } )
			),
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
							h( DropdownMenu, { icon: icon( 'plus' ), text: __( 'New', 'mimic-manager' ), label: __( 'New', 'mimic-manager' ), toggleProps: { variant: 'secondary' }, controls: [
								{ title: __( 'File', 'mimic-manager' ), icon: icon( 'file-plus' ), onClick: () => setDialog( { type: 'create', dir: false } ) },
								{ title: __( 'Folder', 'mimic-manager' ), icon: icon( 'folder-plus' ), onClick: () => setDialog( { type: 'create', dir: true } ) },
								{ title: __( 'Import from URL', 'mimic-manager' ), icon: icon( 'link' ), onClick: () => setDialog( { type: 'import' } ) },
							] } ),
							h( Button, { variant: 'primary', icon: icon( 'upload' ), disabled: uploads.length > 0, onClick: () => picker.current.click() }, __( 'Upload', 'mimic-manager' ) )
						)
					)
				),
				h( 'div', { className: 'mm-bar mm-searchbar' },
					h( SearchControl, { label: __( 'Search this folder', 'mimic-manager' ), placeholder: __( 'Search this folder', 'mimic-manager' ), value: query, onChange: setQuery, __nextHasNoMarginBottom: true } ),
					h( CheckboxControl, { label: __( 'Look inside files', 'mimic-manager' ), checked: contents, onChange: setContents, __nextHasNoMarginBottom: true } ),
					h( 'div', { className: 'mm-switch', role: 'group', 'aria-label': __( 'Layout', 'mimic-manager' ) }, [ [ 'list', __( 'List', 'mimic-manager' ), 'list' ], [ 'grid', __( 'Thumbnails', 'mimic-manager' ), 'layout-grid' ] ].map( ( [ id, label, name ] ) => h( Button, { key: id, label, icon: icon( name, 16 ), size: 'compact', 'aria-pressed': layout === id, onClick: () => setLayout( id ) } ) ) ),
					h( Button, { label: __( 'Keyboard shortcuts', 'mimic-manager' ), icon: icon( 'keyboard' ), size: 'compact', onClick: () => setDialog( { type: 'keys' } ) } )
				),
				uploads.map( ( job ) => h( 'div', { key: 'upload', className: 'mm-upload', role: 'status' },
					h( 'span', null, job.name, job.total > 1 && ` (${ job.done + 1 }/${ job.total })` ),
					h( 'progress', { max: job.size || 1, value: job.sent, 'aria-label': job.name } ),
					h( 'span', null, size( job.sent ) + ' / ' + size( job.size ) )
				) ),
				list.error && h( Notice, { status: 'error', isDismissible: false }, list.error, ' ', path && h( Button, { variant: 'link', onClick: () => go( '' ) }, __( 'Go to wp-content', 'mimic-manager' ) ) ),
				list.data && list.data.partial && h( Notice, { status: 'warning', isDismissible: false }, __( 'There are more matches than shown. Search a smaller folder or a longer word.', 'mimic-manager' ) ),
				h( 'div', { className: 'mm-scroll' + ( list.loading ? ' is-loading' : '' ), 'aria-busy': list.loading },
					items.length > 0 && layout !== 'grid' && h( 'table', { className: 'mm-table' },
						h( 'thead', null, h( 'tr', null,
							h( 'td', { className: 'mm-col-check' }, h( 'input', { type: 'checkbox', 'aria-label': __( 'Select all', 'mimic-manager' ), checked: chosen.length === items.length, onChange: ( event ) => setSelected( event.target.checked ? items.map( ( item ) => item.path ) : [] ) } ) ),
							heading( 'name', __( 'Name', 'mimic-manager' ) ), heading( 'size', __( 'Size', 'mimic-manager' ) ), heading( 'modified', __( 'Modified', 'mimic-manager' ) ), heading( 'mode', __( 'Mode', 'mimic-manager' ) ),
							h( 'td', { className: 'mm-col-menu' } )
						) ),
						h( 'tbody', null, items.slice( 0, rows ).map( ( item ) => h( 'tr', itemProps( item ),
							h( 'td', { className: 'mm-col-check' }, itemCheck( item ) ),
							h( 'td', { className: 'mm-col-name' },
								h( 'button', { type: 'button', className: 'mm-name', onClick: () => open( item ) }, h( FileIcon, { item } ), h( 'span', null, item.name ) ),
								item.protected && h( 'span', { className: 'mm-tag' }, __( 'Protected', 'mimic-manager' ) ),
								item.outside && h( 'span', { className: 'mm-tag' }, __( 'Outside link', 'mimic-manager' ) ),
								searching && h( 'div', { className: 'mm-muted' }, item.path, item.line && `:${ item.line }` ),
								item.excerpt && h( 'code', { className: 'mm-excerpt' }, item.excerpt )
							),
							h( 'td', { className: 'mm-col-size' }, item.dir ? '—' : size( item.size ) ),
							h( 'td', { className: 'mm-col-modified' }, item.modified ? date( item.modified ) : '—' ),
							h( 'td', { className: 'mm-col-mode' }, item.mode ),
							h( 'td', { className: 'mm-col-menu' }, itemMenu( item ) )
						) ) )
					),
					items.length > 0 && layout === 'grid' && h( 'ul', { className: 'mm-grid' }, items.slice( 0, rows ).map( ( item ) => h( 'li', itemProps( item ),
						h( 'button', { type: 'button', className: 'mm-tile', onClick: () => open( item ) },
							h( 'span', { className: 'mm-tile-view' }, hasThumb( item ) ? h( 'img', { src: item.url + '?' + item.modified, alt: '', loading: 'lazy' } ) : h( FileIcon, { item, large: true } ) ),
							h( 'span', { className: 'mm-tile-name' }, item.name ),
							h( 'span', { className: 'mm-muted' }, item.dir ? __( 'Folder', 'mimic-manager' ) : size( item.size ) )
						),
						itemCheck( item ), itemMenu( item )
					) ) ),
					items.length > rows && h( Button, { variant: 'secondary', className: 'mm-more', onClick: () => setRows( rows + PAGE_ROWS ) },
						/* translators: %d: number of items not shown. */
						sprintf( __( 'Show more (%d left)', 'mimic-manager' ), items.length - rows ) ),
					! items.length && ( list.loading ? h( 'div', { className: 'mm-skeleton', role: 'status' }, h( 'span', { className: 'screen-reader-text' }, __( 'Loading…', 'mimic-manager' ) ), [ 1, 2, 3, 4, 5, 6 ].map( ( n ) => h( 'span', { key: n } ) ) ) : ! list.error && ( searching
						? h( Empty, { name: 'search', title: __( 'Nothing matches your search.', 'mimic-manager' ) } )
						: h( Empty, { name: 'folder-open', title: __( 'This folder is empty.', 'mimic-manager' ) }, canWrite && h( 'p', { className: 'mm-muted' }, __( 'Drop files here to upload them.', 'mimic-manager' ) ) )
					) )
				),
				dragging && h( 'div', { className: 'mm-drop' }, icon( 'upload', 32 ), h( 'strong', null, __( 'Drop to upload', 'mimic-manager' ) ), h( 'span', null, 'wp-content/' + path ) ),
				chosen.length > 0 && h( 'div', { className: 'mm-selection', role: 'region', 'aria-label': __( 'Selected items', 'mimic-manager' ) },
					/* translators: %d: number of items. */
					h( 'strong', null, sprintf( _n( '%d selected', '%d selected', chosen.length, 'mimic-manager' ), chosen.length ) ),
					chosen.every( openable ) && config.zip && h( Button, { icon: icon( 'download', 16 ), onClick: () => download( chosen.map( ( item ) => item.path ) ) }, __( 'Download', 'mimic-manager' ) ),
					canPlace && h( Button, { icon: icon( 'folder-input', 16 ), onClick: () => setDialog( { type: 'place', paths: chosen.map( ( item ) => item.path ) } ) }, __( 'Move or copy', 'mimic-manager' ) ),
					canPlace && config.zip && h( Button, { icon: icon( 'file-archive', 16 ), onClick: () => setDialog( { type: 'zip', paths: chosen.map( ( item ) => item.path ), name: zipName( chosen ) } ) }, __( 'Compress', 'mimic-manager' ) ),
					canWrite && chosen.every( ( item ) => ! item.locked ) && h( Button, { icon: icon( 'trash-2', 16 ), onClick: () => trash( chosen ) }, __( 'Trash', 'mimic-manager' ) ),
					h( Button, { icon: icon( 'x', 16 ), label: __( 'Clear selection', 'mimic-manager' ), onClick: () => setSelected( [] ) } )
				)
			),
			menu && h( Popover, { anchor: menu.anchor, placement: 'bottom-start', onClose: () => setMenu( null ), focusOnMount: 'firstElement' },
				h( 'div', { className: 'mm-menu', role: 'menu' }, actionsFor( menu.targets ).map( ( group, index ) => h( MenuGroup, { key: index }, group.map( ( [ label, action, name, danger ] ) => h( MenuItem, {
					key: label, isDestructive: !! danger,
					onClick: () => {
						setMenu( null );
						action();
					},
				}, h( 'span', { className: 'mm-menu-row' }, icon( name, 16 ), label ) ) ) ) ),
				menu.targets.length === 1 && menu.targets[ 0 ].locked && h( 'p', { className: 'mm-muted' }, menu.targets[ 0 ].locked )
				)
			),
			dialog && dialog.type === 'keys' && h( KeysDialog, { onClose: close } ),
			dialog && dialog.type === 'editor' && h( Editor, { item: dialog.item, guarded, onClose: () => { close(); list.reload(); } } ),
			dialog && dialog.type === 'image' && h( Modal, { title: dialog.item.name, onRequestClose: close, size: 'large' }, h( 'img', { className: 'mm-preview', src: dialog.item.url + '?' + dialog.item.modified, alt: dialog.item.name } ), h( 'p', { className: 'mm-muted' }, size( dialog.item.size ) ) ),
			dialog && dialog.type === 'conflict' && h( ConflictDialog, { names: dialog.names, onChoose: dialog.resolve } ),
			dialog && dialog.type === 'details' && h( DetailsDialog, { item: dialog.item, onClose: close, onRestore: submit( async ( backup ) => {
				const { guard } = await api( 'POST', '/files/restore-backup', { path: dialog.item.path, backup } );
				if ( UNCHECKED[ guard ] ) {
					warn( UNCHECKED[ guard ]() );
				} else {
					toast( RESTORED() );
				}
			} ) } ),
			dialog && dialog.type === 'mode' && h( ModeDialog, { item: dialog.item, onClose: close, onSubmit: submit( ( mode ) => api( 'POST', '/files/chmod', { path: dialog.item.path, mode } ) ) } ),
			dialog && dialog.type === 'rename' && h( TextDialog, { title: __( 'Rename', 'mimic-manager' ), label: __( 'New name', 'mimic-manager' ), submit: __( 'Rename', 'mimic-manager' ), value: dialog.item.name, onClose: close, onSubmit: submit( ( name ) => api( 'POST', '/files/rename', { path: dialog.item.path, name } ) ) } ),
			dialog && dialog.type === 'create' && h( TextDialog, { title: dialog.dir ? __( 'New folder', 'mimic-manager' ) : __( 'New file', 'mimic-manager' ), label: __( 'Name', 'mimic-manager' ), submit: __( 'Create', 'mimic-manager' ), onClose: close, onSubmit: submit( ( name ) => api( 'POST', '/files/create', { path, name, dir: dialog.dir ? 1 : 0 } ) ) } ),
			dialog && dialog.type === 'import' && h( TextDialog, { title: __( 'Import from URL', 'mimic-manager' ), label: __( 'File address', 'mimic-manager' ), type: 'url', help: __( 'Your server downloads the file into this folder. Only file types allowed in the media library, up to 200 MB.', 'mimic-manager' ), submit: __( 'Import', 'mimic-manager' ), onClose: close, onSubmit: submit( ( url ) => api( 'POST', '/files/import', { url, path } ) ) } ),
			dialog && dialog.type === 'zip' && h( TextDialog, { title: __( 'Compress to ZIP', 'mimic-manager' ), label: __( 'Archive name', 'mimic-manager' ), submit: __( 'Compress', 'mimic-manager' ), value: dialog.name, onClose: close, onSubmit: submit( async ( name ) => {
				const result = await api( 'POST', '/files/compress', { items: dialog.paths, path, name } );
				/* translators: %s: archive name. */
				toast( sprintf( __( '%s created.', 'mimic-manager' ), result.name ) + leftOut( result.skipped ) );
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
					h( 'td', { className: 'mm-col-name' }, h( 'span', { className: 'mm-name' }, h( FileIcon, { item: { ...item, name: item.path } } ), item.path ) ),
					h( 'td', null, date( item.time ) ), h( 'td', null, item.user ),
					h( 'td', { className: 'mm-row-actions' }, ! config.disabled && h( Fragment, null,
						h( Button, { variant: 'link', onClick: () => restore( item ) }, __( 'Restore', 'mimic-manager' ) ),
						/* translators: %s: path. */
						h( Button, { variant: 'link', isDestructive: true, onClick: () => destroy( [ item.id ], sprintf( __( '%s will be deleted. This cannot be undone.', 'mimic-manager' ), item.path ) ) }, __( 'Delete for good', 'mimic-manager' ) )
					) )
				) ) )
			) : h( Empty, { name: 'trash-2', title: __( 'The trash is empty.', 'mimic-manager' ) } )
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
		return h( 'div', { className: 'mm-card' }, ! data ? h( Spinner ) : ! data.length ? h( Empty, { name: 'history', title: __( 'File changes will be listed here.', 'mimic-manager' ) } ) : h( 'table', { className: 'mm-table' },
			h( 'thead', null, h( 'tr', null, h( 'th', { scope: 'col' }, __( 'When', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'Who', 'mimic-manager' ) ), h( 'th', { scope: 'col' }, __( 'What', 'mimic-manager' ) ) ) ),
			h( 'tbody', null, data.map( ( entry, index ) => h( 'tr', { key: index }, h( 'td', null, date( entry.time ) ), h( 'td', null, entry.user ), h( 'td', { className: 'mm-wrap' }, ( labels[ entry.action ] || entry.action ) + ' ' + entry.detail ) ) ) )
		) );
	}

	function StorageView( { guarded, onOpen } ) {
		const { data, loading, error, reload } = useLoad( () => api( 'GET', '/files/usage' ), [] );
		if ( error ) {
			return h( Notice, { status: 'error', isDismissible: false }, error );
		}
		if ( ! data ) {
			return h( 'div', { className: 'mm-card mm-empty', role: 'status' }, h( Spinner ), h( 'p', null, __( 'Measuring wp-content…', 'mimic-manager' ) ) );
		}
		const share = ( bytes ) => ( data.total ? ( 100 * bytes ) / data.total : 0 );
		const percent = ( bytes ) => ( share( bytes ) > 0 && share( bytes ) < 1 ? '<1' : Math.round( share( bytes ) ) ) + '%';
		const reasons = {
			database: __( 'Database copy. Anyone who guesses its address may be able to download it.', 'mimic-manager' ),
			log: __( 'Log file. Safe to remove once you have read it.', 'mimic-manager' ),
			archive: __( 'Large archive, often a leftover backup or upload.', 'mimic-manager' ),
		};
		const Bars = ( { rows, title } ) => h( 'section', { className: 'mm-card' }, h( 'h2', null, title ), h( 'ul', { className: 'mm-bars' }, rows.map( ( row ) => h( 'li', { key: row.path },
			h( 'button', { type: 'button', onClick: () => onOpen( row.path ) }, row.path || __( 'Files directly in wp-content', 'mimic-manager' ) ),
			h( 'span', { className: 'mm-num' }, size( row.size ) ), h( 'span', { className: 'mm-num mm-muted' }, percent( row.size ) ),
			h( 'span', { className: 'mm-bar-track', 'aria-hidden': true }, h( 'span', { style: { width: Math.max( 0.5, share( row.size ) ) + '%' } } ) )
		) ) ) );
		const Files = ( { items, why } ) => h( 'ul', { className: 'mm-files' }, items.map( ( item ) => h( 'li', { key: item.path },
			h( FileIcon, { item } ),
			h( 'div', null, h( 'button', { type: 'button', onClick: () => onOpen( parentOf( item.path ) ) }, item.path ), why && h( 'p', { className: 'mm-muted' }, reasons[ item.reason ] ) ),
			h( 'span', { className: 'mm-num' }, size( item.size ) ),
			! config.disabled && ! item.locked && h( Button, { size: 'compact', icon: icon( 'trash-2', 16 ),
				/* translators: %s: file name. */
				label: sprintf( __( 'Move %s to the trash', 'mimic-manager' ), item.name ), onClick: () => trashItems( [ item ], guarded, reload ) } )
		) ) );
		return h( 'div', { className: 'mm-storage' + ( loading ? ' is-loading' : '' ) },
			data.partial && h( Notice, { status: 'warning', isDismissible: false }, __( 'This site is too large to measure completely in one go, so these numbers are too low.', 'mimic-manager' ) ),
			h( 'div', { className: 'mm-stats' },
				h( 'div', null, h( 'span', null, __( 'wp-content', 'mimic-manager' ) ), h( 'strong', null, size( data.total ) ) ),
				h( 'div', null, h( 'span', null, __( 'Files', 'mimic-manager' ) ), h( 'strong', null, data.files.toLocaleString() ) ),
				h( 'div', null, h( 'span', null, __( 'Trash and backups', 'mimic-manager' ) ), h( 'strong', null, size( data.private ) ) ),
				h( Button, { variant: 'secondary', icon: icon( 'refresh-cw', 16 ), isBusy: loading, disabled: loading, onClick: reload }, __( 'Measure again', 'mimic-manager' ) )
			),
			h( 'section', { className: 'mm-card' }, h( 'h2', null, __( 'Worth a look', 'mimic-manager' ) ), data.review.length
				? h( Files, { items: data.review, why: true } )
				: h( 'p', { className: 'mm-ok' }, icon( 'check' ), __( 'No leftover backups, database copies or log files were found.', 'mimic-manager' ) ) ),
			h( 'div', { className: 'mm-columns is-even' }, h( Bars, { rows: data.areas, title: __( 'By area', 'mimic-manager' ) } ), data.folders.length > 0 && h( Bars, { rows: data.folders, title: __( 'Largest folders', 'mimic-manager' ) } ) ),
			h( 'section', { className: 'mm-card' }, h( 'h2', null, __( 'Largest files', 'mimic-manager' ) ), h( Files, { items: data.largest } ) )
		);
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
				reject( Object.assign( new Error( __( 'Editing is still locked, so nothing was changed.', 'mimic-manager' ) ), { cancelled: true } ) );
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
		const tabs = [ [ 'files', __( 'Files', 'mimic-manager' ), 'folder' ], [ 'storage', __( 'Storage', 'mimic-manager' ), 'hard-drive' ], [ 'trash', __( 'Trash', 'mimic-manager' ), 'trash-2' ], [ 'log', __( 'Activity', 'mimic-manager' ), 'history' ] ];

		return h( Page, {
			title: __( 'File Manager', 'mimic-manager' ),
			tabs: h( 'div', { className: 'mm-tabs' }, tabs.map( ( [ id, label, name ] ) => h( 'button', { key: id, type: 'button', 'aria-pressed': view === id, onClick: () => setView( id ) }, icon( name, 16 ), label ) ) ),
			actions: h( LockButton, { until, onUnlock: manualUnlock, onLock: () => api( 'POST', '/files/lock' ).then( () => setUntil( 0 ), fail ) } ),
		},
			view === 'files' && h( Browser, { guarded } ),
			view === 'storage' && h( StorageView, { guarded, onOpen: ( path ) => {
				window.location.hash = '/' + path.split( '/' ).map( encodeURIComponent ).join( '/' );
				setView( 'files' );
			} } ),
			view === 'trash' && h( TrashView, { guarded } ),
			view === 'log' && h( LogView )
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
