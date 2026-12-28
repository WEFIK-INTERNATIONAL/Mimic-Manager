import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wp-content-folder');

export default function Page() {
  return (
    <Guide slug="wp-content-folder">
      <p className="lead">Everything that makes your site yours, apart from the text in the database, is in <code>wp-content</code>: plugins, themes and uploads. It sits next to <code>wp-admin</code> and <code>wp-includes</code>, which belong to WordPress and are replaced with every update.</p>
      <h2>What is inside</h2>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Item</th><th scope="col">What it holds</th></tr></thead>
          <tbody>
            <tr><th scope="row"><code>plugins</code></th><td>One folder for each plugin, active or not</td></tr>
            <tr><th scope="row"><code>themes</code></th><td>One folder for each theme</td></tr>
            <tr><th scope="row"><code>uploads</code></th><td>Your images and documents, sorted by year and month, with every thumbnail size</td></tr>
            <tr><th scope="row"><code>mu-plugins</code></th><td>Plugins that are always on. Often added by your host</td></tr>
            <tr><th scope="row"><code>languages</code></th><td>Translations</td></tr>
            <tr><th scope="row"><code>cache</code></th><td>Temporary files from a cache plugin</td></tr>
            <tr><th scope="row"><code>upgrade</code></th><td>A work folder that updates use</td></tr>
            <tr><th scope="row"><code>debug.log</code></th><td><a href="/guides/wordpress-error-log">Errors</a>, if debugging was ever switched on</td></tr>
          </tbody>
        </table>
      </div>
      <h2>What is around it</h2>
      <p>The folder that holds <code>wp-content</code> is the root directory of your site, often called <code>public_html</code>. A normal WordPress installation has this in it:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Item</th><th scope="col">What it is</th><th scope="col">May you change it?</th></tr></thead>
          <tbody>
            <tr><th scope="row"><code>wp-content</code></th><td>Everything that is yours</td><td>Yes, with a backup</td></tr>
            <tr><th scope="row"><code>wp-admin</code></th><td>The dashboard</td><td>No. Updates replace it</td></tr>
            <tr><th scope="row"><code>wp-includes</code></th><td>The program behind WordPress</td><td>No. Updates replace it</td></tr>
            <tr><th scope="row"><code>wp-config.php</code></th><td>The database password and basic settings</td><td>With care. A typing error takes the site down</td></tr>
            <tr><th scope="row"><code>.htaccess</code></th><td>Rules for the Apache web server, such as for permalinks</td><td>With care. It is hidden, and missing on nginx</td></tr>
            <tr><th scope="row"><code>index.php</code>, <code>wp-login.php</code> and other files</th><td>Entrances to WordPress</td><td>No. Updates replace them</td></tr>
          </tbody>
        </table>
      </div>
      <h2>Four ways to open it</h2>
      <ol>
        <li><strong>Your host’s file manager.</strong> Sign in to your hosting account, open File Manager, then <code>public_html</code> or the folder named after your domain, then <code>wp-content</code>.</li>
        <li><strong>SFTP.</strong> Use a program such as FileZilla or Cyberduck with the details from your host. This also works when your site is down.</li>
        <li><strong>SSH.</strong> <code>cd</code> into the site’s folder, if your plan allows it.</li>
        <li><strong>Inside WordPress.</strong> WordPress has no file browser of its own, so you need a plugin. <a href="/">Mimic Manager</a> opens directly in <code>wp-content</code>, asks for your password before any change, and keeps deleted files in a trash.</li>
      </ol>
      <p>None of them does everything:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Way</th><th scope="col">Works when the site is down</th><th scope="col">Trash or old versions</th><th scope="col">Reaches</th></tr></thead>
          <tbody>
            <tr><th scope="row">Host’s file manager</th><td>Yes</td><td>Some have a trash</td><td>Your whole account</td></tr>
            <tr><th scope="row">SFTP or SSH</th><td>Yes</td><td>No</td><td>Your whole account</td></tr>
            <tr><th scope="row">Mimic Manager</th><td>No</td><td>Both</td><td><code>wp-content</code></td></tr>
          </tbody>
        </table>
      </div>
      <p>Opening <code>yoursite.com/wp-content/</code> in a browser shows an empty page. That is normal and keeps the list of your files private.</p>
      <h2>Find out what is taking up space</h2>
      <p>With SSH, this lists the largest folders:</p>
      <pre><code>{`du -h --max-depth=2 wp-content | sort -rh | head -20`}</code></pre>
      <p>Without SSH, the Storage view in Mimic Manager lists the largest folders and files, and points out leftover backups, database copies and logs. If your account is full already, see <a href="/guides/wordpress-disk-space-full">what to do when your hosting is full</a>.</p>
      <h2>What you can delete</h2>
      <ul>
        <li><strong>Usually safe:</strong> the contents of <code>cache</code>, <code>debug.log</code>, and old backups once you have a copy somewhere else. Clear caches from the cache plugin when you can.</li>
        <li><strong>Through WordPress only:</strong> unused plugins and themes. Delete them on their own screens so their settings are cleaned up too. Keep one default theme as a fallback.</li>
        <li><strong>Leave alone:</strong> thumbnails and older folders in <code>uploads</code>. Pages may still use them. Delete images in the Media Library instead.</li>
      </ul>
      <p>Backups left in <code>uploads</code> are more than wasted space. A database copy with a name that is easy to guess can be downloaded by anyone.</p>
    </Guide>
  );
}
