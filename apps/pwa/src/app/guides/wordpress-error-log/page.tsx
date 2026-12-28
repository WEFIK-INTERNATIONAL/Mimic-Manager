import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-error-log');

export default function Page() {
  return (
    <Guide slug="wordpress-error-log">
      <p className="lead">WordPress keeps no error log until you ask for one. Three lines in <code>wp-config.php</code> switch it on. From then on, errors are written to <code>wp-content/debug.log</code>.</p>
      <h2>Turn the log on</h2>
      <p>Open <code>wp-config.php</code> with your host’s file manager or SFTP and add this above the line that says “stop editing”. If a line with <code>WP_DEBUG</code> is already there, change it instead of adding a second one.</p>
      <pre><code>{`define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );`}</code></pre>
      <p>Do not leave out the last line. Without it, errors also appear on your pages, where every visitor can read them.</p>
      <h2>Find the log</h2>
      <p>The file is <code>debug.log</code> in <code>wp-content</code>. It is created with the first error, so load the page that fails. If there is still no file:</p>
      <ul>
        <li>Check that the lines are above “stop editing” and that <code>WP_DEBUG</code> is <code>true</code>.</li>
        <li>Check that PHP may write to <code>wp-content</code>. The right values are in <a href="/guides/wordpress-file-permissions">WordPress file permissions</a>.</li>
        <li>Look for “Error log” in your hosting account, or for files named <code>error_log</code> in the folders of your site. Some hosts collect errors there instead.</li>
      </ul>
      <h2>Read it</h2>
      <pre><code>{`[24-Dec-2026 09:14:03 UTC] PHP Fatal error:  Uncaught Error:
Call to undefined function bakery_hours() in
/home/you/public_html/wp-content/plugins/bakery-hours/bakery-hours.php:12`}</code></pre>
      <p>Start at the end: line 12 of <code>bakery-hours.php</code> in the plugin <code>bakery-hours</code>. That is where PHP gave up. The newest entries are at the bottom of the file.</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Word</th><th scope="col">Meaning</th><th scope="col">What to do</th></tr></thead>
          <tbody>
            <tr><th scope="row">Fatal error, Parse error</th><td>PHP stopped, and the page is broken</td><td>Undo the last change, or deactivate the plugin in the path</td></tr>
            <tr><th scope="row">Warning</th><td>Something failed, but the page went on</td><td>Look into it if something is missing on the page</td></tr>
            <tr><th scope="row">Notice, Deprecated</th><td>Untidy or outdated code that still works</td><td>Nothing urgent. Update the plugin or tell its author</td></tr>
          </tbody>
        </table>
      </div>
      <p>If your site is down right now, go straight to <a href="/guides/wordpress-critical-error">how to fix a critical error</a>.</p>
      <h2>Keep it private and small</h2>
      <p>On many servers anyone can open <code>yoursite.com/wp-content/debug.log</code>. It shows the paths on your server and sometimes more. If you want to keep the log on, move it out of the public folder by writing a path instead of <code>true</code>:</p>
      <pre><code>{`define( 'WP_DEBUG_LOG', '/home/you/logs/wordpress.log' );`}</code></pre>
      <p>The file never gets shorter by itself and can grow to several gigabytes, until it <a href="/guides/wordpress-disk-space-full">fills up your hosting</a>. When you are done, set <code>WP_DEBUG</code> back to <code>false</code> and delete the log. WordPress starts a new one when it needs it.</p>
      <h2>Read it without FTP</h2>
      <p><a href="/">Mimic Manager</a> opens a <code>debug.log</code> of up to 2 MB in the dashboard. Larger ones can be downloaded or deleted there, and the Storage view points out logs that take up space. Switching the log on still happens in <code>wp-config.php</code>, which the plugin leaves alone on purpose.</p>
    </Guide>
  );
}
