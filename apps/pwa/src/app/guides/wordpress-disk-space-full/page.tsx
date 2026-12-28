import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-disk-space-full');

export default function Page() {
  return (
    <Guide slug="wordpress-disk-space-full">
      <p className="lead">A full hosting account is often full of leftovers, not of pages: old backups, database copies and log files. Find the largest files first. Save the backups somewhere else, then delete them here. Leave the many image sizes in <code>uploads</code> alone.</p>
      <h2>What a full disk looks like</h2>
      <p>WordPress does not tell you that the disk is full. We filled up the disk of a test site with WordPress 7.2, and this is what it said instead:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">You do this</th><th scope="col">WordPress says</th></tr></thead>
          <tbody>
            <tr><th scope="row">Open the site or sign in</th><td>Nothing. Both still work</td></tr>
            <tr><th scope="row">Upload a photo or a plugin</th><td>“The uploaded file could not be moved to wp-content/uploads/…”</td></tr>
            <tr><th scope="row">Save a long post</th><td>“Could not update post in the database.”</td></tr>
            <tr><th scope="row">Open any page after that</th><td>“Error establishing a database connection”</td></tr>
          </tbody>
        </table>
      </div>
      <p>The message about uploads is the same one that you get for wrong permissions. Look into the folder: when the disk is full, empty files with the names of your photos stay behind.</p>
      <p>The last two appear when the database is on the full disk as well. Ours ran out of space in the middle of a change and stopped, and the whole site was down. So make room soon, even if everything still looks fine.</p>
      <h2>1. Find out what is large</h2>
      <ul>
        <li><strong>In WordPress:</strong> open Tools, Site Health, Info, then Directories and Sizes. You see how large your uploads, themes, plugins and database are, but not which files are the large ones.</li>
        <li><strong>In your hosting account:</strong> look for disk usage. It also counts email, other sites, and backups that are kept in your account.</li>
        <li><strong>With a plugin:</strong> the Storage view in <a href="/">Mimic Manager</a> lists the largest folders and files in <code>wp-content</code>.</li>
        <li><strong>With SSH:</strong> the first command lists the largest folders, the second every file over 100 MB.</li>
      </ul>
      <pre><code>{`du -h --max-depth=2 . | sort -rh | head -20
find . -type f -size +100M -exec ls -lh {} +`}</code></pre>
      <h2>2. What you can delete</h2>
      <div className="table">
        <table>
          <thead><tr><th scope="col">What</th><th scope="col">Where it usually is</th><th scope="col">Delete it?</th></tr></thead>
          <tbody>
            <tr><th scope="row">Old backups: <code>.zip</code>, <code>.tar.gz</code>, <code>.wpress</code></th><td>In <code>wp-content</code>, in <code>uploads</code>, or in a folder of your backup plugin</td><td>Yes, once you have a copy somewhere else</td></tr>
            <tr><th scope="row">Database copies: <code>.sql</code>, <code>.sql.gz</code></th><td>The same places</td><td>Yes, once you have a copy somewhere else. Do it soon: whoever guesses the address may be able to download it</td></tr>
            <tr><th scope="row"><code>debug.log</code>, <code>error_log</code></th><td>In <code>wp-content</code>, in the main folder and in <code>wp-admin</code></td><td>Yes, <a href="/guides/wordpress-error-log">after reading them</a></td></tr>
            <tr><th scope="row">Cache</th><td><code>wp-content/cache</code></td><td>Yes, with the cache plugin. It fills up again</td></tr>
            <tr><th scope="row">Themes and plugins you do not use</th><td>Their own screens in WordPress</td><td>Yes, there. Keep one default theme</td></tr>
            <tr><th scope="row"><code>upgrade-temp-backup</code></th><td><code>wp-content</code></td><td>No need. WordPress clears it by itself</td></tr>
            <tr><th scope="row"><code>photo-300x225.jpg</code> and other image sizes</th><td><code>uploads</code></td><td>No. Your pages use them</td></tr>
          </tbody>
        </table>
      </div>
      <p>To get rid of a picture, open it in the Media Library and choose “Delete permanently”. That removes all its sizes at once. Pictures have no trash, so there is no way back.</p>
      <h2>Why pictures take more space than you think</h2>
      <p>WordPress keeps your original and adds smaller versions. We uploaded the same photo in three sizes:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Width of the photo</th><th scope="col">Its size</th><th scope="col">On the disk afterwards</th></tr></thead>
          <tbody>
            <tr><th scope="row">4000 pixels</th><td>3.0 MB</td><td>8 files, 4.6 MB</td></tr>
            <tr><th scope="row">2560 pixels</th><td>1.1 MB</td><td>7 files, 1.9 MB</td></tr>
            <tr><th scope="row">1600 pixels</th><td>0.4 MB</td><td>6 files, 0.7 MB</td></tr>
          </tbody>
        </table>
      </div>
      <p>WordPress shows a version with at most 2560 pixels on the longer side. A larger original stays on the disk and nobody sees it, so make photos smaller before you upload them.</p>
      <p>Plugins that make WebP copies need extra room. With Mimic Manager it was another 1.1 MB for the largest photo. Pages load faster that way, but the disk gets fuller.</p>
      <h2>Deleted, but the account is still full?</h2>
      <ul>
        <li><strong>The trash:</strong> what you delete still takes up space until you empty the trash. That goes for your host’s file manager and for Mimic Manager.</li>
        <li><strong>Too many files:</strong> many accounts also limit the number of files, often called inodes. Caches and image sizes use up that one.</li>
        <li><strong>Email:</strong> mailboxes are often part of the same account.</li>
        <li><strong>Old numbers:</strong> some control panels only count a few times a day.</li>
      </ul>
      <h2>Keep it from filling up again</h2>
      <ul>
        <li>Tell your backup plugin to keep only a few copies, and to store them outside your hosting account. A backup on the same server is lost together with the server.</li>
        <li>Switch debugging off when you are done. The log has no size limit.</li>
        <li>Upload photos with at most 2560 pixels on the longer side.</li>
      </ul>
      <h2>Doing it with Mimic Manager</h2>
      <p>The Storage view measures every folder in <code>wp-content</code> and points out database copies, log files and large archives. Looking is free. Deleting asks for your password and puts the file in the trash first, so empty the trash to get the space back.</p>
      <p>It sees <code>wp-content</code> only. For backups in the main folder of your site, use your hosting account or SFTP. Do the same when the disk is so full that WordPress cannot install a plugin: make a little room there first.</p>
    </Guide>
  );
}
