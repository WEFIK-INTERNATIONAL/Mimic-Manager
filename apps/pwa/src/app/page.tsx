import Image from 'next/image';
import { DOWNLOAD, REPO, SITE_URL, SUMMARY, VERSION } from '../site';
import files from '../images/files.webp';
import images from '../images/images.webp';
import logo from '../images/logo.webp';
import seo from '../images/seo.webp';
import storage from '../images/storage.webp';
import thumbnails from '../images/thumbnails.webp';
import undone from '../images/undone.webp';
import { Demo } from './Demo';
import { Undo } from './Undo';

const SAFETY = [
  ['Locked until you need it', 'Look around freely. Changing anything asks for your password, then stays unlocked for 15 minutes, only for you and only in that browser.'],
  ['A backup before every overwrite', 'Compare any earlier version of a file with the current one, line by line, and put it back.'],
  ['A trash that works', 'Deleted files and whole folders can be restored for 30 days, or as long as you choose.'],
  ['Secrets stay closed', 'wp-config, .htaccess, database dumps and private keys cannot be opened, copied or downloaded.']
] as const;

const QUESTIONS = [
  ['Is it really free?', 'Yes. There is no paid version, no account, no ads and no tracking. The code is open source under the GPL.'],
  ['What do I need?', 'WordPress 6.4 or newer and PHP 8.0 or newer. You have to be an administrator, and on a multisite network a network administrator.'],
  ['Is it in the WordPress plugin directory?', 'Not yet. Until it is, you install it by uploading the ZIP, and update it the same way: upload the new ZIP and choose “Replace current with uploaded”.'],
  ['Can it edit WordPress core or wp-config.php?', 'No. It works inside wp-content only. A mistake in those files can take a whole site down, so they are out of reach on purpose.'],
  ['Will the automatic undo work on my host?', 'It needs a server that can request its own pages, which most can. If yours cannot, your change is still saved and backed up, and you are told that it was not checked.'],
  ['What happens if I remove it?', 'Your files stay as they are. Trash, backups and settings stay too, unless you choose to delete them with the plugin.']
] as const;

const data = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Mimic Manager',
  description: SUMMARY,
  url: SITE_URL,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'WordPress 6.4 or newer',
  softwareVersion: VERSION,
  downloadUrl: DOWNLOAD,
  license: 'https://www.gnu.org/licenses/gpl-2.0.html',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  author: { '@type': 'Organization', name: 'Wefik', url: 'https://www.wefik.in' }
};

const WIDE = '(max-width: 1240px) 100vw, 1200px';
const HALF = '(max-width: 960px) 100vw, 720px';

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="/">
          <Image src={logo} alt="" width={32} height={32} priority />
          Mimic Manager
        </a>
        <nav aria-label="Main">
          <a href="#safety">Safety</a>
          <a href="#demo">Live demo</a>
          <a href="#questions">Questions</a>
          <a href={REPO}>GitHub</a>
        </nav>
        <a className="button is-small" href={DOWNLOAD}>Download</a>
      </header>

      <main id="main">
        <section className="hero">
          <div>
            <h1>Edit WordPress files without breaking your site</h1>
            <p className="lead">Mimic Manager is a free file manager for WordPress. If a PHP change takes your site down, it puts the old version back by itself.</p>
            <div className="actions">
              <a className="button" href={DOWNLOAD}>Download free</a>
              <a className="button is-quiet" href="#demo">Try it in your browser</a>
            </div>
            <p className="fine">For WordPress 6.4 and newer. No account needed.</p>
          </div>
          <Undo />
        </section>

        <section className="shot">
          <Image src={files} alt="The file manager with a folder tree, a list of theme files, and actions for two selected files" sizes={WIDE} priority />
        </section>

        <section id="safety" className="block">
          <h2>Built for the moment something goes wrong</h2>
          <dl className="safety">
            {SAFETY.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <figure className="shot is-inset">
            <Image src={undone} alt="The editor after a bad save. A message says the change caused a fatal error, so it was undone and the site is still running." sizes={WIDE} />
            <figcaption>A real save on a real server. The last line calls a function that does not exist.</figcaption>
          </figure>
        </section>

        <section className="split">
          <div>
            <h2>Find out what is filling up your hosting</h2>
            <p>The Storage view adds up every folder, lists your largest files, and points out what people forget: old backups, database copies and log files. Move them to the trash right there.</p>
          </div>
          <Image src={storage} alt="The Storage view showing total size, leftover files worth a look, and the largest folders" sizes={HALF} />
        </section>

        <section className="split is-flipped">
          <div>
            <h2>Everything you expect, without the upload limit</h2>
            <p>Large files are sent in pieces, so your host’s upload limit does not stop you. Move, copy, rename, zip and extract. Search by name or by the text inside files. Browse photos as thumbnails, pin the folders you use most, and keep your hands on the keyboard.</p>
          </div>
          <Image src={thumbnails} alt="A folder of photos shown as thumbnails" sizes={HALF} />
        </section>

        <section id="demo" className="demo">
          <div className="demo-intro">
            <h2>Use the real plugin, right here</h2>
            <p>This is not a video. It starts a complete WordPress with Mimic Manager inside your browser.</p>
            <ol>
              <li>Open <code>plugins/bakery-hours/bakery-hours.php</code>, delete a semicolon and press Save.</li>
              <li>Go to Storage and find the leftover backup.</li>
              <li>Trash a file, then press Undo.</li>
            </ol>
            <p>When it asks for a password, enter <code>password</code>.</p>
            <p className="fine">The demo cannot show the automatic undo, because a site inside a browser cannot request its own pages. On your server it can.</p>
          </div>
          <Demo />
        </section>

        <section className="block">
          <h2>Four more jobs it takes off your hands</h2>
          <div className="extras">
            <article>
              <Image src={images} alt="The Images screen with savings per image and alt text fields" sizes={HALF} />
              <h3>Lighter images</h3>
              <p>Makes WebP copies of your JPEG and PNG images, thumbnails included, and shows them to visitors. Originals are never touched.</p>
            </article>
            <article>
              <Image src={seo} alt="The SEO screen with a live search result preview next to the title and description fields" sizes={HALF} />
              <h3>Search descriptions</h3>
              <p>Lists pages without one and previews the result while you type. Works with Yoast SEO, Rank Math and SEOPress, or on its own.</p>
            </article>
            <article className="is-text">
              <h3>A quicker front end</h3>
              <p>Switch off scripts your visitors do not need. Your home page is loaded after each change and compared with before.</p>
            </article>
            <article className="is-text">
              <h3>Pages rebuilt as blocks</h3>
              <p>Turn the text, images and structure of a page you own into blocks you can edit, from its address or pasted HTML.</p>
            </article>
          </div>
        </section>

        <section id="questions" className="block questions">
          <h2>Questions</h2>
          <div>
            {QUESTIONS.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="close">
          <Image src={logo} alt="" width={120} height={120} />
          <h2>Install it in a minute</h2>
          <p>Download the ZIP, then upload it in WordPress under Plugins, Add New Plugin, Upload Plugin.</p>
          <a className="button" href={DOWNLOAD}>Download free</a>
        </section>
      </main>

      <footer className="foot">
        <p>Created by <a href="https://www.genioussonu.me">SK Sahinur Islam</a>. A <a href="https://www.wefik.in">Wefik</a> product.</p>
        <nav aria-label="Project">
          <a href={`${REPO}/releases`}>Releases</a>
          <a href={`${REPO}/issues`}>Report a problem</a>
          <a href={`${REPO}/security/policy`}>Security</a>
        </nav>
      </footer>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </>
  );
}
