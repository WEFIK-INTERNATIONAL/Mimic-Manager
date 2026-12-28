import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('failed-to-write-file-to-disk');

export default function Page() {
  return (
    <Guide slug="failed-to-write-file-to-disk">
      <p className="lead">This message comes from PHP, before WordPress gets to see your file. PHP puts every upload into a temporary folder first. If it cannot, usually because the disk or your account is full, the upload ends right there.</p>
      <p>Many tutorials tell you to change the permissions of the <code>uploads</code> folder. That is a different problem with a different message. We caused each of these errors on a test server with WordPress 7.2:</p>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Message</th><th scope="col">What is wrong</th></tr></thead>
          <tbody>
            <tr><th scope="row">Failed to write file to disk.</th><td>The temporary folder is full, or PHP is not allowed to write there</td></tr>
            <tr><th scope="row">Missing a temporary folder.</th><td>PHP is told to use a temporary folder that does not exist</td></tr>
            <tr><th scope="row">The uploaded file could not be moved to wp-content/uploads/…</th><td>The uploads folder is not writable, and here <a href="/guides/wordpress-file-permissions">permissions</a> do help. Or there is no space left in it: then an empty file with the name of your upload stays behind</td></tr>
            <tr><th scope="row">The uploaded file exceeds the upload_max_filesize directive in php.ini.</th><td>The file is larger than your server allows. <a href="/guides/wordpress-upload-limit">Raise the limit</a></td></tr>
            <tr><th scope="row">The link you followed has expired.</th><td>The whole request is larger than allowed. <a href="/guides/link-you-followed-has-expired">See what to do</a></td></tr>
          </tbody>
        </table>
      </div>
      <h2>1. See whether your space is used up</h2>
      <p>Open your hosting account and look for disk usage. Look at the number of files too, often called inodes or file usage. An account can be full while there is space left, because it holds too many small files.</p>
      <p>With SSH, the first command shows free space, the second free file entries:</p>
      <pre><code>{`df -h
df -i`}</code></pre>
      <p>On shared hosting these show the whole server, not your share of it. Trust the control panel there.</p>
      <h2>2. Make room</h2>
      <p>The usual suspects are old backups that a plugin left on the server, log files, caches and email. Delete a backup only when you have a copy somewhere else.</p>
      <pre><code>{`du -h --max-depth=2 wp-content | sort -rh | head -20`}</code></pre>
      <p>Without SSH, the Storage view in <a href="/">Mimic Manager</a> lists the largest folders and files in <code>wp-content</code>, and points out leftover backups, database copies and logs. If the disk is so full that WordPress cannot install a plugin either, free some space in your hosting account first.</p>
      <p>Files in a trash still use space until you empty it. Leave the many image sizes in <code>uploads</code> alone, because your pages use them. The whole list is in <a href="/guides/wordpress-disk-space-full">what you can delete when your hosting is full</a>.</p>
      <h2>3. There is enough space?</h2>
      <p>Then the temporary folder has a limit of its own. On many servers it is a small separate disk, and other programs fill it as well. You cannot see that from WordPress. Send your host this:</p>
      <pre><code>{`PHP reports upload error 7 (UPLOAD_ERR_CANT_WRITE).
Please check the free space and the permissions
of the folder in upload_tmp_dir.`}</code></pre>
      <p>On your own server, look for <code>upload_tmp_dir</code> in <code>php.ini</code>. If it is empty, PHP uses the system’s folder, usually <code>/tmp</code>. Clear it, or choose a folder with more room, and restart PHP.</p>
      <p>Setting <code>WP_TEMP_DIR</code> in <code>wp-config.php</code> does not help. WordPress uses it for its own downloads, such as updates. Your upload fails before WordPress is asked.</p>
      <h2>Until it is fixed</h2>
      <p>Upload the file with SFTP. It does not go through PHP’s temporary folder. It still needs free space in your account.</p>
    </Guide>
  );
}
