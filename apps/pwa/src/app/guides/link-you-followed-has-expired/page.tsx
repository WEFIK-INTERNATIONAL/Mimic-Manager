import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('link-you-followed-has-expired');

export default function Page() {
  return (
    <Guide slug="link-you-followed-has-expired">
      <p className="lead">If this appears after you upload a plugin or theme, nothing is wrong with the link. Your file is larger than the server accepts in one request. PHP then drops the whole form, including the security code that WordPress expects with it. Without the code, WordPress believes the link is old.</p>
      <p>The setting behind it is <code>post_max_size</code>. On a test server with WordPress 7.2 we set it to 2 MB and uploaded a plugin of 3 MB: the message appeared. With 8 MB the same plugin was installed, even with the time limit for PHP at one second. So raising <code>max_execution_time</code>, which many tutorials recommend, does not cure this message.</p>
      <h2>The quick way: go around the form</h2>
      <ol>
        <li>Unzip the file on your computer.</li>
        <li>Copy the folder with SFTP or your host’s file manager into <code>wp-content/plugins</code>, or <code>wp-content/themes</code> for a theme.</li>
        <li>Activate it in WordPress as usual.</li>
      </ol>
      <p>Is there another ZIP inside? Theme shops often pack the theme together with documentation and extras. The one you need is the inner ZIP, and it may be small enough for the normal upload.</p>
      <h2>The lasting way: raise the limit</h2>
      <p>Set <code>post_max_size</code> and <code>upload_max_filesize</code> to more than the size of your file. Most hosts have fields for them in the control panel. All the ways to do it are in <a href="/guides/wordpress-upload-limit">how to increase the maximum upload file size</a>.</p>
      <p>If only the second value is too small, WordPress shows a clearer message: “The uploaded file exceeds the upload_max_filesize directive in php.ini.”</p>
      <h2>Without touching the server</h2>
      <p>An uploader that cuts the file into pieces never reaches the limit. <a href="/">Mimic Manager</a> does that inside the dashboard: open <code>plugins</code> or <code>themes</code>, upload the ZIP, extract it, and activate the plugin or theme on its usual screen.</p>
      <h2>You did not upload anything?</h2>
      <p>WordPress adds a security code to every link and form that changes something. It is valid for a day at most and belongs to your login. That gives you three more reasons for the message:</p>
      <ul>
        <li><strong>The page was open for too long,</strong> or you signed out and in again in another tab. Go back, reload the page and repeat the last step.</li>
        <li><strong>A cache serves old copies of dashboard pages.</strong> Exclude <code>/wp-admin/</code> in your cache plugin, at your host and in your CDN.</li>
        <li><strong>One plugin builds its links wrongly.</strong> If only one button is affected, tell the author of that plugin.</li>
      </ul>
    </Guide>
  );
}
