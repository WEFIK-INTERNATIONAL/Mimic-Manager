import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('wordpress-upload-limit');

export default function Page() {
  return (
    <Guide slug="wordpress-upload-limit">
      <p className="lead">WordPress does not set this limit. PHP does, on your server. You can see the current value under Media, Add Media File: “Maximum upload file size”. Two PHP settings control it, and both must be larger than your file.</p>
      <ul>
        <li><code>upload_max_filesize</code>: the largest single file.</li>
        <li><code>post_max_size</code>: the largest whole request. It has to be larger than <code>upload_max_filesize</code>.</li>
      </ul>
      <p>If a file is larger than the first one, you see “The uploaded file exceeds the upload_max_filesize directive in php.ini.” If it is larger than the second one, WordPress says <a href="/guides/link-you-followed-has-expired">“The link you followed has expired.”</a></p>
      <h2>1. Use your host’s control panel</h2>
      <p>This is the safest way. In cPanel, look for “MultiPHP INI Editor” or “Select PHP Version”. Other panels usually keep it under PHP settings. Raise both values and save.</p>
      <h2>2. Add a .user.ini file</h2>
      <p>This works where PHP runs as CGI or FastCGI, which includes PHP-FPM. Create a file named <code>.user.ini</code> in the folder that holds <code>wp-config.php</code>:</p>
      <pre><code>{`upload_max_filesize = 128M
post_max_size = 136M
memory_limit = 256M`}</code></pre>
      <p>PHP re-reads this file every five minutes by default, so wait before you decide that it did not work.</p>
      <h2>3. Use .htaccess on Apache with mod_php</h2>
      <pre><code>{`php_value upload_max_filesize 128M
php_value post_max_size 136M`}</code></pre>
      <p>If your site shows a 500 error after this, your server does not run PHP this way. Remove the lines and the site is back.</p>
      <h2>4. Edit php.ini on your own server</h2>
      <p>Change the same two values in <code>php.ini</code> and restart PHP. Site Health, Info, Server in WordPress shows the values in use.</p>
      <h2>Still blocked? Check these</h2>
      <ul>
        <li><strong>“Failed to write file to disk”</strong> has nothing to do with this limit. <a href="/guides/failed-to-write-file-to-disk">Your disk or the temporary folder is full.</a></li>
        <li><strong>“413 Request Entity Too Large”</strong> comes from the web server, not PHP. On nginx, raise <code>client_max_body_size</code>.</li>
        <li><strong>Multisite</strong> has its own limit under Network Admin, Settings, “Max upload file size”.</li>
        <li><strong>A proxy or CDN</strong> in front of your site can have a limit too.</li>
        <li><strong>Code in functions.php</strong> that calls <code>ini_set</code> for these values does nothing. PHP has already received the file by then.</li>
      </ul>
      <h2>Upload a large file without changing the limit</h2>
      <p>SFTP is not affected by PHP’s limits. Neither is an uploader that sends the file in pieces, which is what <a href="/">Mimic Manager</a> does. Use it for a plugin or theme ZIP, which you can extract in place, or for a video you want to link to.</p>
      <p>A file you put in <code>uploads</code> this way does not appear in the Media Library by itself, because WordPress has no record of it. If you need it there, raise the limit instead.</p>
    </Guide>
  );
}
