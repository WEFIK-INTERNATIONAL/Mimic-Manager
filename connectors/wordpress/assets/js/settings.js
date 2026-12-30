/**
 * Settings screen.
 */
( function ( wp, ui ) {
	'use strict';

	const { createElement: h, useState } = wp.element;
	const { Button, RangeControl, TextControl, ToggleControl } = wp.components;
	const { __ } = wp.i18n;
	const { api, toast, fail, Page } = ui;
	const config = window.mimicManager;

	function App() {
		const [ saved, setSaved ] = useState( config.settings );
		const [ form, setForm ] = useState( config.settings );
		const [ busy, setBusy ] = useState( false );
		const changed = Object.keys( form ).some( ( key ) => form[ key ] !== saved[ key ] );
		const set = ( key ) => ( value ) => setForm( { ...form, [ key ]: value } );
		const toggle = ( key, label, help ) => h( ToggleControl, { label, help, checked: form[ key ], onChange: set( key ), __nextHasNoMarginBottom: true } );
		const number = ( key, label, help, min, max ) => h( TextControl, { type: 'number', className: 'mm-number', label, help, min, max, value: form[ key ], onChange: ( value ) => set( key )( value === '' ? '' : Number( value ) ), __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } );
		const save = async ( event ) => {
			event.preventDefault();
			setBusy( true );
			try {
				const result = await api( 'POST', '/settings', form );
				setSaved( result );
				setForm( result );
				toast( __( 'Settings saved.', 'mimic-manager' ) );
			} catch ( e ) {
				fail( e );
			}
			setBusy( false );
		};

		return h( Page, { title: __( 'Settings', 'mimic-manager' ) },
			h( 'form', { onSubmit: save },
				config.files && h( 'section', { className: 'mm-card mm-setting' },
					h( 'h2', null, __( 'File Manager', 'mimic-manager' ) ),
					toggle( 'crash_guard', __( 'Undo changes that break the site', 'mimic-manager' ), __( 'After you change PHP in an active plugin or theme, your site is loaded. If it shows a fatal error, the old version is put back.', 'mimic-manager' ) ),
					number( 'trash_days', __( 'Days to keep trashed items', 'mimic-manager' ), __( 'Enter 0 to keep them until you delete them.', 'mimic-manager' ), 0, 365 ),
					number( 'backups_per_file', __( 'Backups to keep for each file', 'mimic-manager' ), '', 1, 100 )
				),
				h( 'section', { className: 'mm-card mm-setting' },
					h( 'h2', null, __( 'Images', 'mimic-manager' ) ),
					toggle( 'webp_auto', __( 'Convert new uploads', 'mimic-manager' ), __( 'Makes WebP copies when you upload a JPEG or PNG.', 'mimic-manager' ) ),
					toggle( 'webp_deliver', __( 'Show WebP copies to visitors', 'mimic-manager' ), __( 'Turn this off to serve only the originals. The copies stay.', 'mimic-manager' ) ),
					h( RangeControl, { label: __( 'WebP quality', 'mimic-manager' ), help: __( 'Lower means smaller files. Applies to images converted from now on.', 'mimic-manager' ), min: 40, max: 100, value: form.webp_quality, onChange: set( 'webp_quality' ), __nextHasNoMarginBottom: true, __next40pxDefaultSize: true } )
				),
				h( 'section', { className: 'mm-card mm-setting' },
					h( 'h2', null, __( 'SEO', 'mimic-manager' ) ),
					toggle( 'seo_output', __( 'Add saved titles and descriptions to pages', 'mimic-manager' ), __( 'Only used while no SEO plugin is active.', 'mimic-manager' ) )
				),
				config.files && h( 'section', { className: 'mm-card mm-setting' },
					h( 'h2', null, __( 'Updates', 'mimic-manager' ) ),
					toggle( 'update_check', __( 'Look for new versions', 'mimic-manager' ), __( 'Asks our website about twice a day, so that WordPress can offer updates. Nothing about your site is sent.', 'mimic-manager' ) )
				),
				h( 'section', { className: 'mm-card mm-setting' },
					h( 'h2', null, __( 'Removing the plugin', 'mimic-manager' ) ),
					toggle( 'delete_on_uninstall', __( 'Delete all data with the plugin', 'mimic-manager' ), __( 'Also deletes the trash, file backups and WebP copies. Your original images and files stay.', 'mimic-manager' ) )
				),
				h( Button, { variant: 'primary', type: 'submit', isBusy: busy, disabled: busy || ! changed }, __( 'Save settings', 'mimic-manager' ) ),
				h( 'p', { className: 'mm-muted' }, 'Mimic Manager ' + config.version )
			)
		);
	}

	ui.mount( App );
} )( window.wp, window.mimicManagerUI );
