import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('edit-wordpress-files');

export default function Page() {
  return (
    <Guide slug="edit-wordpress-files">
      <p className="lead">One missing semicolon in a PHP file can take a whole site down. Before you edit, make sure you can put the old version back, and that you are changing the right file.</p>
      <h2>First, check whether you need to edit a file at all</h2>
      <ul>
        <li><strong>Only the look:</strong> use Additional CSS in the Customizer or the Site Editor.</li>
        <li><strong>A small PHP snippet:</strong> a small plugin of your own or a snippets plugin is easier to switch off than a line in <code>functions.php</code>.</li>
        <li><strong>A theme file:</strong> make a child theme. The next update of the theme replaces everything you changed in it.</li>
        <li><strong>A plugin file:</strong> avoid it for the same reason. Look for a setting or a hook first.</li>
      </ul>
      <h2>Where the Theme File Editor is</h2>
      <p>With a classic theme it is under Appearance, Theme File Editor. With a block theme it is under Tools, and so is the Plugin File Editor. If it is missing everywhere, one of these is the reason:</p>
      <ul>
        <li><code>wp-config.php</code> contains <code>DISALLOW_FILE_EDIT</code> or <code>DISALLOW_FILE_MODS</code>. Hosts and security plugins often add them.</li>
        <li>You are not an administrator.</li>
        <li>The site is part of a multisite network. There the editor is in the network admin.</li>
      </ul>
      <p>The built-in editor checks PHP changes to active code and reverts them after a fatal error. It keeps no earlier versions, though. If a change works but turns out to be wrong, there is nothing to go back to. It also cannot upload, rename or move files.</p>
      <h2>A safe way to make the change</h2>
      <ol>
        <li>Try it on a staging copy if your host offers one.</li>
        <li>Download the file, or copy its contents, before you touch it.</li>
        <li>Keep SFTP or your host’s file manager open in another tab. You will need it if the dashboard goes down.</li>
        <li>Change one thing, save, and look at the site in a private window.</li>
        <li>Write down what you changed and why.</li>
      </ol>
      <h2>How to undo a change in WordPress</h2>
      <ul>
        <li><strong>Posts and pages:</strong> open Revisions in the editor’s sidebar and restore an earlier one.</li>
        <li><strong>Templates and styles in a block theme:</strong> the Site Editor keeps revisions of styles and can reset a template.</li>
        <li><strong>Theme and plugin files:</strong> WordPress keeps no history. You need your own copy, a backup, or a file manager that keeps earlier versions.</li>
      </ul>
      <p>If the site is already down, follow <a href="/guides/wordpress-critical-error">how to fix a critical error</a>.</p>
      <h2>“Unable to communicate back with site to check for fatal errors”</h2>
      <p>The built-in editor shows this when your server cannot load its own pages, so WordPress cannot test the change and reverts it. A firewall, a password on the whole site or a security plugin is a common cause. Site Health usually reports a failed “loopback request” as well. Your host can fix that. Until then, edit the file with SFTP.</p>
      <h2>Doing it with Mimic Manager</h2>
      <p><a href="/">Mimic Manager</a> does the careful part for you. It backs up a file before every overwrite, refuses PHP with syntax errors, and restores the old version if the front page or dashboard hits a fatal error after a save. You can compare any earlier version with the current file. It works inside <code>wp-content</code> only and also respects <code>DISALLOW_FILE_EDIT</code>.</p>
    </Guide>
  );
}
