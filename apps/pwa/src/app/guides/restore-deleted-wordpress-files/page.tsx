import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('restore-deleted-wordpress-files');

export default function Page() {
  return (
    <Guide slug="restore-deleted-wordpress-files">
      <p className="lead">Most deleted WordPress files can be replaced, because they are the same on every site. Plugins, themes and WordPress itself can be installed again, and their settings are still in the database. Only your own uploads and your own code need a trash or a backup.</p>
      <p>Look for a trash first. Your host’s file manager may have one. In cPanel it is called View Trash. SFTP has none, so what you delete there is gone at once.</p>
      <h2>What happens, and what helps</h2>
      <p>We took each of these away from a test site with WordPress 7.2:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">What is gone</th><th scope="col">What you see</th><th scope="col">What brings it back</th></tr></thead>
          <tbody>
            <tr><th scope="row">The folder of a plugin</th><td>The site runs without it. The Plugins screen says “Plugin file does not exist.”</td><td><a href="#plugin">Installing it again</a></td></tr>
            <tr><th scope="row">The folder of the active theme</th><td>An empty white page. The Themes screen says “The active theme is broken. Reverting to the default theme.”</td><td><a href="#theme">Installing it again</a></td></tr>
            <tr><th scope="row"><code>.htaccess</code></th><td>The home page works. Every other page says “Not Found”</td><td><a href="#htaccess">Saving the permalinks</a></td></tr>
            <tr><th scope="row"><code>wp-config.php</code></th><td>The setup page of WordPress, for every visitor</td><td><a href="#wp-config">Putting it back, at once</a></td></tr>
            <tr><th scope="row">A file in <code>wp-includes</code></th><td>“There has been a critical error on this website.”</td><td><a href="#wordpress">Installing WordPress again</a></td></tr>
            <tr><th scope="row">A picture</th><td>A gap on the page</td><td><a href="#uploads">A backup or your own copy</a></td></tr>
          </tbody>
        </table>
      </div>
      <p>A site can look fine for a while after a file is gone, because PHP keeps code in its memory. That does not mean that the file was not needed.</p>
      <h2 id="plugin">A plugin</h2>
      <ol>
        <li>Open Plugins, Add Plugin, and install the same plugin again. If you bought it, upload its ZIP.</li>
        <li>Activate it. WordPress switches a plugin off when you open the Plugins screen and its files are missing.</li>
      </ol>
      <p>In our test the plugin had its settings back right away. They are in the database, not in the folder. It is different if you chose Delete on the Plugins screen: many plugins then remove their settings too, and only a backup returns those.</p>
      <h2 id="theme">A theme</h2>
      <p>Open Appearance, Themes. That is where WordPress notices the loss and switches to a default theme, so visitors see your pages again. Then install your theme and activate it. Its settings come back as well. Changes to the theme’s own files do not, which is why they belong in a <a href="/guides/wordpress-child-theme">child theme</a>.</p>
      <h2 id="htaccess">.htaccess</h2>
      <p>Open Settings, Permalinks, and choose Save Changes without changing anything. WordPress writes its part of the file again. Rules that you, your host or a security plugin had added are not in it. The file only matters on Apache and LiteSpeed servers. With nginx there is none.</p>
      <h2 id="wp-config">wp-config.php</h2>
      <p>This one is urgent. Without the file, WordPress believes that it is new and shows its setup page to everyone who opens your address. A stranger could fill it in and connect your site to a database of their own.</p>
      <ol>
        <li>Put the file back from the trash or a backup. Then everything is as before.</li>
        <li>No copy? Copy <code>wp-config-sample.php</code>, rename the copy to <code>wp-config.php</code>, and fill in the name, user, password and host of your database. They are in your hosting account.</li>
        <li>Set <code>$table_prefix</code> to the beginning of your table names, which phpMyAdmin shows. If one is called <code>shop_posts</code>, the prefix is <code>shop_</code>. With a wrong prefix, WordPress offers to install a new site. Do not accept.</li>
      </ol>
      <p>Your pages, posts and users are in the database. They are still there.</p>
      <h2 id="wordpress">Files of WordPress itself</h2>
      <p>If the dashboard still opens, go to Dashboard, Updates, and choose the button “Re-install version”, followed by your version.</p>
      <p>If it does not, download the same version from the <a href="https://wordpress.org/download/releases/">list of releases</a>. Your version is written in <code>wp-includes/version.php</code>. Upload the folders <code>wp-admin</code> and <code>wp-includes</code> and the files next to them with SFTP. Leave out <code>wp-content</code>, so that your own themes, plugins and pictures stay as they are.</p>
      <h2 id="uploads">Pictures and other uploads</h2>
      <p>These exist only on your site. Take them from a backup, or upload your own copy into the same folder with the same name. The Media Library has no trash: “Delete permanently” removes a picture and all its sizes.</p>
      <p>If the original is there and only the smaller sizes are missing, WP-CLI makes them again:</p>
      <pre><code>wp media regenerate --only-missing</code></pre>
      <h2>No copy anywhere?</h2>
      <p>Ask your host the same day. Many keep backups for a few days, even if you never ordered any. Ask for the one folder you need. Restoring the whole site would also take back newer orders, comments and posts.</p>
      <h2>Next time: a trash for your files</h2>
      <p><a href="/">Mimic Manager</a> gives <code>wp-content</code> a trash. Files and whole folders wait there for 30 days, or as long as you like, and Restore puts them back where they were. If something new has the same name by then, both stay. It asks for your password before it deletes, and takes a deletion back if it breaks your front page or dashboard.</p>
      <p>It has to be installed before the accident. It cannot help with <code>.htaccess</code>, <code>wp-config.php</code> or WordPress itself, because it never touches them. To go back to an earlier version of something that still exists, see <a href="/guides/undo-changes-in-wordpress">how to undo changes in WordPress</a>.</p>
    </Guide>
  );
}
