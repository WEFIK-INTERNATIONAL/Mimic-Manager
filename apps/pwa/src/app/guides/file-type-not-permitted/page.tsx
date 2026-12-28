import { Guide, guideMetadata } from '../Guide';

export const metadata = guideMetadata('file-type-not-permitted');

export default function Page() {
  return (
    <Guide slug="file-type-not-permitted">
      <p className="lead">The Media Library accepts only the file types on a fixed list. SVG, JSON and font files are not on it. Older versions of WordPress say “Sorry, this file type is not permitted for security reasons.”, newer ones “Sorry, you are not allowed to upload this file type.” Both mean the same.</p>
      <h2>What is on the list</h2>
      <div className="table">
        <table>
          <thead><tr><th scope="col">Kind</th><th scope="col">Accepted, among others</th></tr></thead>
          <tbody>
            <tr><th scope="row">Images</th><td>jpg, png, gif, webp, avif, heic, bmp, tiff, ico</td></tr>
            <tr><th scope="row">Documents</th><td>pdf, docx, xlsx, pptx, odt, ods, pages, numbers, txt, csv</td></tr>
            <tr><th scope="row">Sound</th><td>mp3, m4a, wav, ogg, flac</td></tr>
            <tr><th scope="row">Video</th><td>mp4, mov, webm, avi, mkv, wmv</td></tr>
            <tr><th scope="row">Archives</th><td>zip, tar, gz, rar, 7z</td></tr>
          </tbody>
        </table>
      </div>
      <p>Not on it: svg, json, xml, ttf, woff, woff2, sql, php, exe and many more. In a network of sites, the network administrator can shorten the list under Settings.</p>
      <h2>The type is on the list, but WordPress refuses the file</h2>
      <p>WordPress also looks inside the file. A PDF that was renamed to <code>.jpg</code> is refused. Open the file in the program it belongs to, and save it again in the format its name promises.</p>
      <h2>Allow one more type</h2>
      <p>Put this into a small plugin of your own, or into the <code>functions.php</code> of your <a href="/guides/wordpress-child-theme">child theme</a>:</p>
      <pre><code>{`add_filter( 'upload_mimes', function ( $types ) {
	$types['svg']  = 'image/svg+xml';
	$types['json'] = 'application/json';
	return $types;
} );`}</code></pre>
      <p>We tried both lines with WordPress 7.2. Add only what you need. An SVG can contain scripts that run on your site when somebody opens it, so allow it only if you trust everyone who can upload, or use a plugin that cleans SVG files.</p>
      <p>Stay away from <code>ALLOW_UNFILTERED_UPLOADS</code>. It lets administrators upload everything, PHP programs included, and is easily forgotten in <code>wp-config.php</code>.</p>
      <h2>Fonts have a place of their own</h2>
      <p>Upload fonts under Appearance, Fonts. That needs no code, and the font is then offered in the editor.</p>
      <h2>When a link to the file is enough</h2>
      <p>The list applies to the Media Library only. If you just want to offer a download, put the file into <code>wp-content/uploads</code> with SFTP or a file manager, and link to <code>yoursite.com/wp-content/uploads/…</code></p>
      <p><a href="/">Mimic Manager</a> does this from the dashboard, after asking for your password. It accepts every type except files that should never be public, such as database dumps and private keys. The file does not appear in the Media Library, because WordPress has no record of it.</p>
    </Guide>
  );
}
