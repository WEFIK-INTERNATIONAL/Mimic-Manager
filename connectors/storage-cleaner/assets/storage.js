/**
 * The screen of Wefik Storage Cleaner. Plain JavaScript on the libraries that come with WordPress, so there is no build step.
 */
( function ( wp ) {
	'use strict';

	const { createElement: h, Fragment, createRoot, useEffect, useRef, useState } = wp.element;
	const { Button, Modal, Notice, SnackbarList, Spinner } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const { dateI18n, getSettings } = wp.date;

	const api = ( method, path, data ) => wp.apiFetch( { method, path: '/wefik-storage-cleaner/v1' + path, data } );
	const sum = ( files ) => files.reduce( ( total, file ) => total + file.size, 0 );
	const date = ( seconds ) => dateI18n( getSettings().formats.date, seconds * 1000 );

	function size( bytes ) {
		const units = [ 'B', 'KB', 'MB', 'GB', 'TB' ];
		let unit = 0;
		while ( bytes >= 1024 && unit < units.length - 1 ) {
			bytes /= 1024;
			unit++;
		}
		return bytes.toLocaleString( undefined, { maximumFractionDigits: unit > 1 && bytes < 100 ? 1 : 0 } ) + ' ' + units[ unit ];
	}

	/**
	 * Name of a folder in wp-content.
	 */
	function label( area ) {
		const names = {
			'': __( 'Single files', 'wefik-storage-cleaner' ),
			uploads: __( 'Uploads', 'wefik-storage-cleaner' ),
			plugins: __( 'Plugins', 'wefik-storage-cleaner' ),
			themes: __( 'Themes', 'wefik-storage-cleaner' ),
			languages: __( 'Translations', 'wefik-storage-cleaner' ),
			':trash': __( 'Trash', 'wefik-storage-cleaner' ),
		};
		return names[ area.path ] || area.maker || area.path;
	}

	/**
	 * Why a file is on the list, and what to think of before it goes.
	 */
	function reason( file ) {
		if ( file.kind === 'log' ) {
			return __( 'Log file. You do not need it once the errors in it are solved.', 'wefik-storage-cleaner' );
		}
		if ( file.kind === 'database' ) {
			return __( 'Copy of a database. It can contain passwords and customer data.', 'wefik-storage-cleaner' );
		}
		/* translators: %s: name of a backup plugin. */
		const text = file.maker ? sprintf( __( 'Backup made by %s.', 'wefik-storage-cleaner' ), file.maker ) : __( 'Large archive, often an old backup. Make sure that no page of your site offers it for download.', 'wefik-storage-cleaner' );
		return file.newest ? text + ' ' + __( 'It is the newest one there. Keep it, unless you have a copy somewhere else, not on this hosting.', 'wefik-storage-cleaner' ) : text;
	}

	function Overview( { report, loading, onLoad } ) {
		const areas = report.areas.slice( 0, 5 );
		if ( report.areas.length > 5 ) {
			areas.push( { path: __( 'Everything else', 'wefik-storage-cleaner' ), size: sum( report.areas.slice( 5 ) ) } );
		}
		return h( 'section', { className: 'wsc-card' },
			h( 'div', { className: 'wsc-head' },
				h( 'p', { className: 'wsc-total' },
					h( 'strong', null, size( report.total ) ),
					/* translators: %s: number of files. */
					h( 'span', null, sprintf( _n( 'in wp-content, in %s file', 'in wp-content, in %s files', report.files, 'wefik-storage-cleaner' ), report.files.toLocaleString() ) )
				),
				h( Button, { variant: 'secondary', isBusy: loading, disabled: loading, onClick: onLoad }, loading ? __( 'Measuring…', 'wefik-storage-cleaner' ) : __( 'Measure again', 'wefik-storage-cleaner' ) )
			),
			h( 'div', { className: 'wsc-bar', 'aria-hidden': true }, areas.map( ( area ) => h( 'span', { key: area.path, style: { flexGrow: area.size } } ) ) ),
			h( 'ul', { className: 'wsc-legend' }, areas.map( ( area ) => h( 'li', { key: area.path }, label( area ), h( 'strong', null, size( area.size ) ) ) ) )
		);
	}

	function Leftovers( { files, busy, onMove } ) {
		const [ chosen, setChosen ] = useState( [] );
		const picked = files.filter( ( file ) => chosen.includes( file.path ) );
		const all = picked.length === files.length;
		return h( 'section', { className: 'wsc-card', 'aria-labelledby': 'wsc-leftovers' },
			h( 'h2', { id: 'wsc-leftovers', tabIndex: -1 }, __( 'Worth a look', 'wefik-storage-cleaner' ), files.length > 0 && h( 'span', null, size( sum( files ) ) ) ),
			! files.length ? h( 'p', null, __( 'Nothing to do. There are no old backups, database copies or large log files.', 'wefik-storage-cleaner' ) ) : h( Fragment, null,
				h( 'p', null, __( 'Choose what you do not need. Everything goes to the trash first, so you can undo it.', 'wefik-storage-cleaner' ) ),
				h( 'table', { className: 'wsc-files' },
					h( 'thead', null, h( 'tr', null,
						h( 'td', null, h( 'input', { type: 'checkbox', checked: all, disabled: busy, 'aria-label': __( 'Choose all files', 'wefik-storage-cleaner' ), onChange: () => setChosen( all ? [] : files.map( ( file ) => file.path ) ) } ) ),
						h( 'th', { scope: 'col' }, __( 'File', 'wefik-storage-cleaner' ) ),
						h( 'th', { scope: 'col' }, __( 'Changed', 'wefik-storage-cleaner' ) ),
						h( 'th', { scope: 'col' }, __( 'Size', 'wefik-storage-cleaner' ) )
					) ),
					h( 'tbody', null, files.map( ( file, index ) => h( 'tr', { key: file.path, className: chosen.includes( file.path ) ? 'is-chosen' : '' },
						h( 'td', null, h( 'input', { type: 'checkbox', id: 'wsc-' + index, checked: chosen.includes( file.path ), disabled: busy, onChange: () => setChosen( chosen.includes( file.path ) ? chosen.filter( ( path ) => path !== file.path ) : [ ...chosen, file.path ] ) } ) ),
						h( 'th', { scope: 'row' }, h( 'label', { htmlFor: 'wsc-' + index }, file.path ), h( 'p', null, reason( file ) ) ),
						h( 'td', null, date( file.time ) ),
						h( 'td', null, size( file.size ) )
					) ) )
				),
				h( 'p', null, h( Button, { variant: 'primary', isBusy: busy, disabled: busy || ! picked.length, onClick: () => onMove( picked ).then( () => setChosen( [] ) ) }, picked.length
					/* translators: 1: number of files, 2: their size. */
					? sprintf( _n( 'Move %1$d file to the trash (%2$s)', 'Move %1$d files to the trash (%2$s)', picked.length, 'wefik-storage-cleaner' ), picked.length, size( sum( picked ) ) )
					: __( 'Move to the trash', 'wefik-storage-cleaner' ) ) )
			)
		);
	}

	function Trash( { files, days, busy, onRestore, onDelete } ) {
		return files.length > 0 && h( 'section', { className: 'wsc-card', 'aria-labelledby': 'wsc-trash' },
			h( 'h2', { id: 'wsc-trash' }, __( 'Trash', 'wefik-storage-cleaner' ), h( 'span', null, size( sum( files ) ) ) ),
			/* translators: %d: number of days. */
			h( 'p', null, sprintf( _n( 'These files still take up space. They are deleted for good after %d day, or now if you empty the trash.', 'These files still take up space. They are deleted for good after %d days, or now if you empty the trash.', days, 'wefik-storage-cleaner' ), days ) ),
			h( 'table', { className: 'wsc-files wsc-trash' },
				h( 'thead', null, h( 'tr', null,
					h( 'th', { scope: 'col' }, __( 'File', 'wefik-storage-cleaner' ) ),
					h( 'th', { scope: 'col' }, __( 'Size', 'wefik-storage-cleaner' ) ),
					h( 'th', { scope: 'col' }, h( 'span', { className: 'screen-reader-text' }, __( 'Actions', 'wefik-storage-cleaner' ) ) )
				) ),
				h( 'tbody', null, files.map( ( file ) => h( 'tr', { key: file.id },
					h( 'th', { scope: 'row' }, file.path, h( 'p', null, file.user
						/* translators: 1: date, 2: user name. */
						? sprintf( __( 'Moved here on %1$s by %2$s', 'wefik-storage-cleaner' ), date( file.time ), file.user )
						/* translators: %s: date. */
						: sprintf( __( 'Moved here on %s. Its old place is not known any more, so it goes back to the uploads folder.', 'wefik-storage-cleaner' ), date( file.time ) ) ) ),
					h( 'td', null, size( file.size ) ),
					h( 'td', null,
						/* translators: %s: path of a file. */
						h( Button, { variant: 'link', disabled: busy, 'aria-label': sprintf( __( 'Restore %s', 'wefik-storage-cleaner' ), file.path ), onClick: () => onRestore( [ file ] ) }, __( 'Restore', 'wefik-storage-cleaner' ) ),
						/* translators: %s: path of a file. */
						h( Button, { variant: 'link', isDestructive: true, disabled: busy, 'aria-label': sprintf( __( 'Delete %s for good', 'wefik-storage-cleaner' ), file.path ), onClick: () => onDelete( [ file ] ) }, __( 'Delete', 'wefik-storage-cleaner' ) )
					)
				) ) )
			),
			h( 'p', null, h( Button, { variant: 'secondary', isDestructive: true, disabled: busy, onClick: () => onDelete( files ) }, __( 'Empty trash', 'wefik-storage-cleaner' ) ) )
		);
	}

	function Largest( { report } ) {
		const most = report.folders.length ? report.folders[ 0 ].size : 1;
		return h( 'div', { className: 'wsc-columns' },
			h( 'section', { className: 'wsc-card' },
				h( 'h2', null, __( 'Largest other files', 'wefik-storage-cleaner' ) ),
				h( 'p', null, __( 'They belong to your site, so this plugin does not touch them.', 'wefik-storage-cleaner' ) ),
				! report.largest.length && h( 'p', null, __( 'No other file is larger than 1 MB.', 'wefik-storage-cleaner' ) ),
				h( 'ul', { className: 'wsc-list' }, report.largest.slice( 0, 10 ).map( ( file ) => h( 'li', { key: file.path },
					/* translators: %s: path of a file. */
					file.media ? h( 'a', { href: file.media, 'aria-label': sprintf( __( 'Show %s in the Media Library', 'wefik-storage-cleaner' ), file.path ) }, file.path ) : h( 'span', null, file.path ),
					h( 'strong', null, size( file.size ) )
				) ) )
			),
			h( 'section', { className: 'wsc-card' },
				h( 'h2', null, __( 'Largest folders', 'wefik-storage-cleaner' ) ),
				! report.folders.length && h( 'p', null, __( 'No folder is larger than 1 MB.', 'wefik-storage-cleaner' ) ),
				h( 'ul', { className: 'wsc-list' }, report.folders.map( ( folder ) => h( 'li', { key: folder.path },
					h( 'span', null, folder.path ),
					h( 'strong', null, size( folder.size ) ),
					h( 'i', { 'aria-hidden': true, style: { width: ( 100 * folder.size ) / most + '%' } } )
				) ) )
			)
		);
	}

	function App() {
		const [ report, setReport ] = useState( null );
		const [ trash, setTrash ] = useState( [] );
		const [ loading, setLoading ] = useState( false );
		const [ busy, setBusy ] = useState( false );
		const [ error, setError ] = useState( '' );
		const [ toasts, setToasts ] = useState( [] );
		const [ doomed, setDoomed ] = useState( [] );
		const turn = useRef( 0 );

		// Measures everything. An answer that is older than the last change is dropped.
		async function load() {
			const mine = ++turn.current;
			setLoading( true );
			try {
				const [ next, items ] = await Promise.all( [ api( 'GET', '/report' ), api( 'GET', '/trash' ) ] );
				if ( mine === turn.current ) {
					setReport( next );
					setTrash( items );
				}
			} catch ( e ) {
				setError( e.message );
			}
			if ( mine === turn.current ) {
				setLoading( false );
			}
		}
		useEffect( () => {
			load();
		}, [] );

		// One request per file. What has worked stays done, even if another file fails.
		async function each( files, request ) {
			const done = [];
			let problem = '';
			setBusy( true );
			turn.current++;
			for ( const file of files ) {
				try {
					done.push( await request( file ) );
				} catch ( e ) {
					problem = e.message;
				}
			}
			setError( problem );
			setBusy( false );
			load();
			return done;
		}

		const again = () => {
			setError( '' );
			load();
		};

		const say = ( content, actions ) => setToasts( [ { id: String( Date.now() ), content, actions: actions || [] } ] );

		async function restore( files ) {
			const back = await each( files, ( file ) => api( 'POST', '/trash/' + file.id ) );
			if ( back.length ) {
				setTrash( ( old ) => old.filter( ( item ) => ! files.some( ( file ) => file.id === item.id ) ) );
				say( back.length === 1
					/* translators: %s: path of a file. */
					? sprintf( __( 'Restored to %s', 'wefik-storage-cleaner' ), back[ 0 ].path )
					/* translators: %d: number of files. */
					: sprintf( _n( '%d file restored.', '%d files restored.', back.length, 'wefik-storage-cleaner' ), back.length ) );
			}
		}

		async function move( files ) {
			const moved = await each( files, ( file ) => api( 'POST', '/trash', { path: file.path } ) );
			if ( moved.length ) {
				setReport( ( old ) => ( { ...old, leftovers: old.leftovers.filter( ( file ) => ! moved.some( ( item ) => item.path === file.path ) ) } ) );
				setTrash( ( old ) => [ ...moved, ...old ] );
				/* translators: %d: number of files. */
				say( sprintf( _n( '%d file moved to the trash.', '%d files moved to the trash.', moved.length, 'wefik-storage-cleaner' ), moved.length ), [ { label: __( 'Undo', 'wefik-storage-cleaner' ), onClick: () => restore( moved ) } ] );
				document.getElementById( 'wsc-leftovers' ).focus();
			}
		}

		async function destroy( files ) {
			setDoomed( [] );
			const gone = await each( files, ( file ) => api( 'DELETE', '/trash/' + file.id ).then( () => file ) );
			if ( gone.length ) {
				setTrash( ( old ) => old.filter( ( item ) => ! gone.includes( item ) ) );
				/* translators: %s: size. */
				say( sprintf( __( 'Deleted for good. %s are free again.', 'wefik-storage-cleaner' ), size( sum( gone ) ) ) );
			}
		}

		return h( Fragment, null,
			error && h( Notice, { status: 'error', onRemove: () => setError( '' ) }, error ),
			! report && loading && h( 'div', { className: 'wsc-card wsc-wait', role: 'status' }, h( Spinner ), __( 'Measuring your files. On a large site this takes a few seconds.', 'wefik-storage-cleaner' ) ),
			! report && ! loading && h( Button, { variant: 'secondary', onClick: again }, __( 'Try again', 'wefik-storage-cleaner' ) ),
			report && h( Fragment, null,
				report.partial && h( Notice, { status: 'warning', isDismissible: false }, __( 'Your site has more files than the server could count in one go. The numbers are too low, and there may be more to clean up. The control panel of your hosting shows the full size.', 'wefik-storage-cleaner' ) ),
				h( Overview, { report, loading, onLoad: again } ),
				h( Leftovers, { files: report.leftovers, busy, onMove: move } ),
				h( Trash, { files: trash, days: report.days, busy, onRestore: restore, onDelete: setDoomed } ),
				h( Largest, { report } )
			),
			doomed.length > 0 && h( Modal, { title: __( 'Delete for good?', 'wefik-storage-cleaner' ), size: 'small', onRequestClose: () => setDoomed( [] ) },
				h( 'p', null, doomed.length === 1
					/* translators: 1: path of a file, 2: its size. */
					? sprintf( __( '%1$s (%2$s) will be deleted. You cannot undo this.', 'wefik-storage-cleaner' ), doomed[ 0 ].path, size( doomed[ 0 ].size ) )
					/* translators: 1: number of files, 2: their size. */
					: sprintf( __( '%1$d files (%2$s) will be deleted. You cannot undo this.', 'wefik-storage-cleaner' ), doomed.length, size( sum( doomed ) ) ) ),
				h( 'div', { className: 'wsc-buttons' },
					h( Button, { variant: 'tertiary', onClick: () => setDoomed( [] ) }, __( 'Cancel', 'wefik-storage-cleaner' ) ),
					h( Button, { variant: 'primary', isDestructive: true, onClick: () => destroy( doomed ) }, __( 'Delete for good', 'wefik-storage-cleaner' ) )
				)
			),
			h( SnackbarList, { className: 'wsc-toasts', notices: toasts, onRemove: ( id ) => setToasts( ( old ) => old.filter( ( toast ) => toast.id !== id ) ) } )
		);
	}

	createRoot( document.getElementById( 'wefik-storage-cleaner' ) ).render( h( App ) );
} )( window.wp );
