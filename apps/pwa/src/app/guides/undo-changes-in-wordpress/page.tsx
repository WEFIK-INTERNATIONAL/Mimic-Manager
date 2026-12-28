import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('undo-changes-in-wordpress');

export default function Page() {
  return (
    <Guide slug="undo-changes-in-wordpress">
      <p className="lead">WordPress has no single undo button. What you can take back, and where, depends on what you changed. Find your case in the table, then follow the steps below.</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">You changed</th><th scope="col">Take it back with</th><th scope="col">Possible for</th></tr></thead>
          <tbody>
            <tr><th scope="row">Text you are writing now</th><td>The Undo arrow at the top of the editor, or Ctrl+Z</td><td>Until you leave the editor</td></tr>
            <tr><th scope="row">A saved page or post</th><td>Revisions</td><td>As long as the page exists, unless your host limits it</td></tr>
            <tr><th scope="row">A deleted page, post or comment</th><td>Trash</td><td>30 days</td></tr>
            <tr><th scope="row">Colours and fonts of a block theme</th><td>Revisions under Styles</td><td>As long as the theme is in use</td></tr>
            <tr><th scope="row">A template of a block theme</th><td>Reset, back to the theme’s own version</td><td>Always</td></tr>
            <tr><th scope="row">A plugin update</th><td>The older version from WordPress.org</td><td>Always</td></tr>
            <tr><th scope="row">A theme or plugin file</th><td>Your own copy. WordPress keeps none</td><td>As long as you keep it</td></tr>
            <tr><th scope="row">A deleted plugin, theme or other file</th><td>Installing it again, a trash or a backup. <a href="/guides/restore-deleted-wordpress-files">See your case</a></td><td>Depends on the file</td></tr>
            <tr><th scope="row">A setting, a deleted image</th><td>A backup of the site</td><td>As long as you keep it</td></tr>
          </tbody>
        </table>
      </div>
      <h2>Restore an earlier version of a page or post</h2>
      <ol>
        <li>Open the page in the editor. In the sidebar, on the Page or Post tab, choose the number next to Revisions.</li>
        <li>Drag the slider at the top to an earlier date. New text is green, removed text is red.</li>
        <li>Choose Restore.</li>
      </ol>
      <p>That is how WordPress 7.2 does it. Older versions open a separate screen, where the button is called “Restore This Revision”.</p>
      <p>No Revisions in the sidebar? Then the page was saved only once, or somebody switched them off with <code>WP_POST_REVISIONS</code> in <code>wp-config.php</code>.</p>
      <h2>Bring back a deleted page</h2>
      <p>Open Pages or Posts and choose Trash above the list. Restore brings the page back as a draft, so publish it again. WordPress empties the trash after 30 days.</p>
      <p>Images are different. The Media Library has no trash: “Delete permanently” means what it says.</p>
      <h2>Undo a change to the design</h2>
      <p>With a block theme, open Appearance, Editor, Styles. The Revisions button lists every state of your colours and fonts that you saved. To go back to the look the theme came with, open the menu with the three dots and choose Reset styles.</p>
      <p>For a template, open Templates, then the actions menu of the template you changed, and choose Reset. This removes all your changes to it, not only the last one.</p>
      <h2>Go back to an older version of a plugin</h2>
      <ol>
        <li>Open the plugin’s page on WordPress.org, choose Advanced View, and download the version you had under Previous Versions.</li>
        <li>In WordPress, open Plugins, Add Plugin, Upload Plugin, and choose that ZIP.</li>
        <li>WordPress sees that the plugin is already there. Choose “Replace current with uploaded”.</li>
      </ol>
      <p>Make a backup first. If the new version has changed the database, the old one may not cope with it. Then switch off automatic updates for this plugin, or the same update returns overnight.</p>
      <h2>Undo a change to a theme or plugin file</h2>
      <p>This is the gap. The built-in Theme File Editor and Plugin File Editor take a change back only when it causes a fatal error right away. They keep no earlier version. If your change works but turns out to be wrong, you need the old text from somewhere else: your own copy, the original ZIP, or a backup.</p>
      <p><a href="/">Mimic Manager</a> closes this gap. It copies every file before it overwrites it, shows you the differences, and puts any of the last 20 versions back. Deleted files wait in a trash for 30 days. It works inside <code>wp-content</code> and has to be installed before the change. How to change files with less risk is in <a href="/guides/edit-wordpress-files">how to edit WordPress files safely</a>.</p>
      <h2>Undo everything at once</h2>
      <p>When too much has changed, restore a backup from your host or backup plugin. It replaces the whole site, so everything newer is lost as well: orders, comments and posts. Look at the time of the backup before you start, and save a copy of the current state first.</p>
      <h2>What cannot be undone</h2>
      <p>Settings have no history. The same goes for an emptied trash, an image deleted from the Media Library, and data that a plugin removes when you delete it. Only a backup brings these back, so make one before a big change.</p>
    </Guide>
  );
}
