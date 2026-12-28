import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-critical-error');

export default function Page() {
  return (
    <Guide slug="wordpress-critical-error">
      <p className="lead">This message, and the older white screen of death, mean the same thing: PHP stopped because of a fatal error. Your posts and images are still there. In most cases a plugin, a theme or a recent code change is the cause, and turning it off brings the site back.</p>
      <p>Does your site say “Briefly unavailable for scheduled maintenance” instead? That is <a href="/guides/wordpress-maintenance-mode">maintenance mode</a>, and easier to fix.</p>
      <h2>If you just edited a file</h2>
      <p>Undo that edit first. Open the file with your host’s file manager or SFTP and put the old text back. If you do not have the old text, download the same version of the plugin or theme from where you got it and copy the original file over yours.</p>
      <h2>1. Look for the recovery email</h2>
      <p>WordPress sends a message titled “Your Site is Experiencing a Technical Issue” to the administration email address. It names the plugin or theme that failed and contains a link to recovery mode. In recovery mode the broken plugin is paused for you only, so you can sign in and deactivate it.</p>
      <p>No email? Check the spam folder. Many servers cannot send mail reliably, so do not wait for it.</p>
      <h2>2. Turn off plugins without the dashboard</h2>
      <ol>
        <li>Open your site’s files with your host’s file manager or SFTP.</li>
        <li>In <code>wp-content</code>, rename the folder <code>plugins</code> to <code>plugins.hold</code>.</li>
        <li>Load your site. If it works, a plugin was the cause.</li>
        <li>Open the Plugins screen in WordPress once, then rename the folder back to <code>plugins</code>.</li>
        <li>Activate the plugins one at a time until the error returns. The last one is the culprit.</li>
      </ol>
      <p>If the email or the log already names a plugin, rename only that plugin’s folder.</p>
      <h2>3. Rule out the theme</h2>
      <p>Rename your theme’s folder in <code>wp-content/themes</code>. Then open Appearance, Themes in the dashboard: WordPress switches to a default theme such as Twenty Twenty-Five, if one is installed. If the site loads now, the problem is in your theme.</p>
      <h2>4. Read the actual error</h2>
      <p>Add these lines to <code>wp-config.php</code>, above the line that says “stop editing”. If one of them is already there, change it instead of adding it twice.</p>
      <pre><code>{`define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );`}</code></pre>
      <p>Load the broken page again and open <code>wp-content/debug.log</code>. Look for the newest “PHP Fatal error”. It ends with the file and line number. The folder in that path tells you which plugin or theme it is.</p>
      <p>When you are done, set <code>WP_DEBUG</code> back to <code>false</code> and delete the log. On many servers anyone can read it. How to read the entries, and how to keep the log private, is in <a href="/guides/wordpress-error-log">the WordPress error log</a>.</p>
      <h2>5. If the log says memory is exhausted</h2>
      <p>“Allowed memory size exhausted” means PHP ran out of memory. Raise the limit in <code>wp-config.php</code>:</p>
      <pre><code>{`define( 'WP_MEMORY_LIMIT', '256M' );`}</code></pre>
      <p>Your host can set a lower ceiling. If nothing changes, ask them.</p>
      <h2>If nothing helps</h2>
      <p>Restore the last backup from your host or backup plugin, or send your host the line from the log. With that line they can usually help much faster.</p>
      <h2>How to avoid it next time</h2>
      <p>Edit on a staging copy when you can. When you have to change a live site, <a href="/">Mimic Manager</a> loads the site after you save PHP in an active plugin or theme, and puts the old version back if the change caused a fatal error. It has to be installed before things break, and it checks your front page and dashboard, not every page. More on this in <a href="/guides/edit-wordpress-files">how to edit WordPress files safely</a>.</p>
    </Guide>
  );
}
