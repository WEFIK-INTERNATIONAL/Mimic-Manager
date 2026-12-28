import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-child-theme');

export default function Page() {
  return (
    <Guide slug="wordpress-child-theme">
      <p className="lead">A child theme keeps your changes in a folder of its own. The next update replaces the files of the theme, not yours. You need one folder and one file, or two files if you want to add CSS.</p>
      <h2>Do you need one at all?</h2>
      <p>With a block theme, often not. Colours, fonts, templates and Additional CSS that you change in the Site Editor are stored in the database and survive updates. A PHP snippet is better off in a small plugin, because there it also survives a change of theme.</p>
      <p>You need a child theme to change the files of a theme: a template of a classic theme, a template part in code, or CSS that you want to keep in a file.</p>
      <h2>1. Make the folder</h2>
      <p>In <code>wp-content/themes</code>, make a folder with the name of the theme and <code>-child</code> at the end. Our example uses Ipsum, the default theme of WordPress 7.2, so the folder is <code>ipsum-child</code>.</p>
      <h2>2. Add style.css</h2>
      <pre><code>{`/*
Theme Name: Ipsum Child
Template: ipsum
*/

/* Your CSS goes here. */`}</code></pre>
      <p>The name after <code>Template:</code> has to be the exact name of the other theme’s folder. With this one file the child theme already works.</p>
      <h2>3. Load your CSS</h2>
      <p>Ipsum and Twenty Twenty-Five load only their own stylesheet. CSS in the <code>style.css</code> of the child does nothing until you load it. Add a <code>functions.php</code> next to it:</p>
      <pre><code>{`<?php
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'child', get_stylesheet_uri() );
} );`}</code></pre>
      <p>Some themes do it the other way round: your CSS works at once, but the design of the original theme is gone. Then load the original stylesheet instead:</p>
      <pre><code>{`<?php
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'parent', get_parent_theme_file_uri( 'style.css' ) );
}, 5 );`}</code></pre>
      <h2>4. Activate it</h2>
      <p>Open Appearance, Themes and activate the child theme. In a classic theme, menus, widgets and the logo are saved for each theme separately, so check them after the switch.</p>
      <h2>Change a template</h2>
      <p>Copy the file from the original theme to the same place in the child theme and edit the copy, for example <code>footer.php</code>, or <code>parts/footer.html</code> in a block theme. WordPress uses yours.</p>
      <p><code>functions.php</code> is the exception. Both files run, so never copy the original one. The same functions would exist twice, and that is a fatal error.</p>
      <h2>“The parent theme is missing”</h2>
      <p>If your child theme appears under Broken Themes with this message, the name after <code>Template:</code> does not match the folder. Compare them letter by letter.</p>
      <h2>Without FTP</h2>
      <p>WordPress itself cannot create a folder. <a href="/">Mimic Manager</a> can: open <code>wp-content/themes</code> in the dashboard, make the folder and the files, and paste the code. If a mistake in the <code>functions.php</code> of the active theme takes the site down, it puts the old version back. For more on that, see <a href="/guides/edit-wordpress-files">how to edit WordPress files safely</a>.</p>
    </Guide>
  );
}
