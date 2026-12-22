import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-file-permissions');

export default function Page() {
  return (
    <Guide slug="wordpress-file-permissions">
      <p className="lead">Use 755 for folders and 644 for files. Protect <code>wp-config.php</code> more strictly, with 600, 440 or 400. Do not use 777. These are the values that fit most WordPress sites.</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Item</th><th scope="col">Permission</th><th scope="col">Meaning</th></tr></thead>
          <tbody>
            <tr><th scope="row">Folders</th><td><code>755</code> or <code>750</code></td><td>You can change them, others can only open them</td></tr>
            <tr><th scope="row">Files</th><td><code>644</code> or <code>640</code></td><td>You can change them, others can only read them</td></tr>
            <tr><th scope="row"><code>wp-config.php</code></th><td><code>600</code>, <code>440</code> or <code>400</code></td><td>Other accounts on the server cannot read it</td></tr>
          </tbody>
        </table>
      </div>
      <h2>What the numbers mean</h2>
      <p>The three digits stand for the owner, the group and everyone else. Each digit is a sum: 4 to read, 2 to write, 1 to run a file or open a folder. So 6 is read and write, 7 is everything, and 5 is read and open. That makes 644 “the owner can write, everyone can read”.</p>
      <h2>Why 777 is a bad idea</h2>
      <p>777 lets every account on the server change the file. On shared hosting that can include other customers. If a tutorial tells you to use 777, the real problem is almost always the owner of the file, not its permissions.</p>
      <h2>How to change them</h2>
      <p><strong>With SFTP or your host’s file manager:</strong> right-click the item and choose Permissions or Change Permissions.</p>
      <p><strong>With SSH,</strong> from the folder that holds WordPress:</p>
      <pre><code>{`find . -type d -exec chmod 755 {} \\;
find . -type f -exec chmod 644 {} \\;
chmod 600 wp-config.php`}</code></pre>
      <p>Check that you are in the right folder first: these commands change everything below it. If the site stops loading after the last line, PHP runs as a different user. Try 640 instead, or ask your host.</p>
      <p><strong>Inside WordPress:</strong> <a href="/">Mimic Manager</a> shows the permissions of everything in <code>wp-content</code> and lets you change them one item at a time. <code>wp-config.php</code> is out of its reach on purpose.</p>
      <h2>Permissions are right but WordPress still cannot write</h2>
      <p>If WordPress asks for FTP details when you update a plugin, or says “Could not create directory”, the files probably belong to another user than the one PHP runs as. This often happens after a move or after uploading as root. On your own server, change the owner:</p>
      <pre><code>{`chown -R www-data:www-data wp-content`}</code></pre>
      <p>The user is often <code>www-data</code> on Debian and Ubuntu, and differs elsewhere. On shared hosting, ask your host to fix the ownership.</p>
      <p>The official reference is WordPress’s own page on <a href="https://developer.wordpress.org/advanced-administration/server/file-permissions/">changing file permissions</a>.</p>
    </Guide>
  );
}
