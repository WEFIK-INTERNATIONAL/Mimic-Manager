import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-maintenance-mode');

export default function Page() {
  return (
    <Guide slug="wordpress-maintenance-mode">
      <p className="lead">During an update, WordPress puts a file named <code>.maintenance</code> into its main folder. As long as it counts, everybody sees “Briefly unavailable for scheduled maintenance. Check back in a minute.”, you included. If the update is interrupted, the file stays behind.</p>
      <h2>First, wait ten minutes</h2>
      <p>WordPress ignores the file once it is older than ten minutes. If you just lost the connection during an update, the site comes back by itself. We checked this with WordPress 7.2. Do not start another update meanwhile.</p>
      <h2>No time? Delete the file</h2>
      <ol>
        <li>Open your host’s file manager, or connect with SFTP.</li>
        <li>Go to the folder that contains <code>wp-config.php</code>.</li>
        <li>Show hidden files, because names that start with a dot are hidden. In cPanel this is under Settings, in FileZilla under Server, “Force showing hidden files”.</li>
        <li>Delete <code>.maintenance</code> and load your site again.</li>
      </ol>
      <p>With SSH, go to the same folder and run:</p>
      <pre><code>rm .maintenance</code></pre>
      <p>No plugin can do this for you, because the dashboard shows the same message. That includes our own file manager, which also leaves files outside <code>wp-content</code> alone on purpose.</p>
      <h2>Still there after ten minutes?</h2>
      <p>Then the message usually comes from somewhere else:</p>
      <ul>
        <li><strong>A stored copy.</strong> Your cache plugin, host or CDN saved the message and keeps showing it. Open your site in a private window with <code>?new=1</code> at the end of the address. If it works there, clear the cache.</li>
        <li><strong>A file that never gets old.</strong> Look inside <code>.maintenance</code>. WordPress writes a fixed number, such as <code>$upgrading = 1766572800;</code>. Some scripts write <code>time()</code> instead, which is always now. Delete the file.</li>
        <li><strong>Another switch.</strong> “Coming soon” plugins and some hosts have a maintenance page of their own. It normally looks different.</li>
      </ul>
      <h2>Afterwards, finish the update</h2>
      <p>Open Dashboard, Updates and run the interrupted update again. If a plugin was only half replaced, your site may now show a critical error instead. Then follow <a href="/guides/wordpress-critical-error">how to fix a critical error</a>.</p>
      <h2>How to avoid it</h2>
      <p>Update a few plugins at a time, and keep the page open until it says that everything is done. Check that you have free disk space, because an update needs room for the old and the new version.</p>
      <h2>Show your own message</h2>
      <p>If there is a file named <code>maintenance.php</code> in <code>wp-content</code>, WordPress shows it instead of its own message:</p>
      <pre><code>{`<?php
status_header( 503 );
header( 'Retry-After: 600' );
?>
<!doctype html>
<title>Back in a few minutes</title>
<h1>We are updating our site</h1>
<p>Please come back in a few minutes.</p>`}</code></pre>
      <p>It appears only while an update is running. The number 503 tells search engines to come back later instead of storing the page. WordPress 7.2 sends it by itself, older versions need the first four lines. You can create the file with SFTP or, inside the dashboard, with <a href="/">Mimic Manager</a>.</p>
    </Guide>
  );
}
