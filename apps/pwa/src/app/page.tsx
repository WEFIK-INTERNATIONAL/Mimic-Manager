import type { Metadata } from 'next';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { CONTACT, DOWNLOAD, ORGANIZATION, RELEASED, SITE_URL, SUMMARY, VERSION } from '../site';
import blocks from '../images/blocks.webp';
import files from '../images/files.webp';
import images from '../images/images.webp';
import seo from '../images/seo.webp';
import speed from '../images/speed.webp';
import storage from '../images/storage.webp';
import stage0 from '../images/stage-0.webp';
import stage1 from '../images/stage-1.webp';
import stage2 from '../images/stage-2.webp';
import stage3 from '../images/stage-3.webp';
import stage4 from '../images/stage-4.webp';
import thumbnails from '../images/thumbnails.webp';
import undone from '../images/undone.webp';
import { Demo } from './Demo';
import { Disk } from './Disk';
import { GUIDES, GUIDE_SLUGS } from './guides/guides';
import { Progress } from './Progress';
import { JsonLd, Shell } from './Shell';
import { Stage } from './Stage';

export const metadata: Metadata = { alternates: { canonical: '/' } };

/** Decides before the first paint whether the page is laid out for the 3D scene. Stage.tsx takes it back if the scene cannot run. */
const CHOOSE = `if('WebGL2RenderingContext'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&innerHeight>=480&&!(navigator.connection&&navigator.connection.saveData))document.documentElement.dataset.stage='3d'`;

const BEATS = [
  [stage1, 'A bad edit undoes itself', 'After you change PHP in an active plugin or theme, Mimic Manager loads your dashboard and your front page, also the way a visitor sees it. If one of them hits a fatal error, the old version goes back.'],
  [stage2, 'Every overwrite keeps a backup', 'Compare earlier versions of your code line by line, and put any of them back. Photos and other files can be put back as well. The last 20 versions of each file are kept, unless you choose another number.'],
  [stage3, 'Deleted is not gone', 'Files and whole folders wait in the trash for 30 days, or as long as you like. Restoring puts them back where they were.'],
  [stage4, 'Locked until you need it', 'Look around freely. Changing a file asks for your password. Editing then stays unlocked for 15 minutes, only for you and only in that browser.']
] as const;

const JOBS = [
  ['Browse', thumbnails, 'A folder of photos shown as thumbnails', 'Move, copy, rename, zip and extract. Search by name or by the text inside files. See photos as thumbnails, pin the folders you use most, and keep your hands on the keyboard.'],
  ['Images', images, 'The Images screen with savings per image and alt text fields', 'Makes smaller WebP copies of your JPEG and PNG images, thumbnails included, and shows them to visitors. Originals are never changed. You can also add missing alt text from one list.'],
  ['Speed', speed, 'The Speed screen with switches and a before and after check of the home page', 'Switch off scripts your visitors do not need. Your home page is loaded after each change and compared with before. If it answers with a server error, the change is undone.'],
  ['Search', seo, 'The SEO screen with a live search result preview next to the title and description fields', 'Lists pages without a search description and shows the result while you type. Works with Yoast SEO, Rank Math and SEOPress, or on its own.'],
  ['Blocks', blocks, 'The UI Replicator screen after converting a page into blocks', 'Rebuilds the text, images and structure of a page you own as blocks you can edit, from its address or from pasted HTML.']
] as const;

const SECRETS = ['wp-config.php', '.htaccess', 'database.sql', 'private.key'];

const RULES = [
  ['Administrators only', 'On a network of sites, only network administrators can open the file manager.'],
  ['Your password before a file changes', 'The server checks it. Five wrong tries lock it for 15 minutes.'],
  ['Nothing outside wp-content', 'WordPress itself is out of reach, and so is the rest of your server.'],
  ['No contact with other servers', 'Unless you enter an address to import from. No account, no tracking.']
] as const;

const LIMITS = [
  'It checks your front page and dashboard after a change, not every page.',
  'It needs a server that can load its own pages. If yours cannot, you are told that your change was not checked. The backup is there either way.',
  'When WordPress cannot start at all, no plugin can help. Keep your hosting login.'
];

const QUESTIONS = [
  ['Is it really free?', 'Yes. There is no paid version, no account, no ads and no tracking. It is licensed under the GPL.'],
  ['How is it different from other file managers?', 'It loads your site after a PHP change and takes the change back if it broke something. It keeps a copy of every file it overwrites, puts deleted files in a trash, and asks for your password before it changes any of them.'],
  ['How do I update it?', 'It is not in the WordPress plugin directory yet, so updates do not arrive by themselves. Compare the version on this page with yours, upload the new ZIP and choose “Replace current with uploaded”.'],
  ['Can it edit WordPress core or wp-config.php?', 'No. It works inside wp-content only. A mistake in those files can take a whole site down, so they are out of reach on purpose.'],
  ['Will the automatic undo work on my host?', 'It needs a server that can request its own pages, which most can. If yours cannot, your change is still saved and backed up, and you are told that it was not checked.'],
  ['What happens if I remove it?', 'Your files stay as they are. Trash, backups and settings stay too, unless you choose to delete them with the plugin.']
] as const;

const data = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: 'Mimic Manager', url: SITE_URL, inLanguage: 'en', publisher: ORGANIZATION },
    {
      '@type': 'SoftwareApplication',
      name: 'Mimic Manager',
      description: SUMMARY,
      url: SITE_URL,
      sameAs: 'https://www.wefik.in/products/mimic-manager',
      image: `${SITE_URL}/opengraph-image.png`,
      screenshot: [files, undone, storage, thumbnails].map(({ src }) => SITE_URL + src),
      featureList: ['PHP changes that undo themselves after a fatal error', 'A backup before every overwrite', 'Trash for files and folders', 'Password before a file changes', 'Uploads larger than the server limit', 'Overview of what fills up the hosting'],
      applicationCategory: 'DeveloperApplication',
      applicationSubCategory: 'WordPress plugin',
      operatingSystem: 'Any',
      softwareRequirements: 'WordPress 6.4 and PHP 8.0 or newer',
      softwareVersion: VERSION,
      dateModified: RELEASED,
      downloadUrl: SITE_URL + DOWNLOAD,
      license: 'https://www.gnu.org/licenses/gpl-2.0.html',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: ORGANIZATION
    }
  ]
};

const SLICES = Array.from({ length: 16 }, (_, i) => i);
const HALF = '(max-width: 900px) 90vw, 900px';

export default function Home() {
  return (
    <Shell>
      <script dangerouslySetInnerHTML={{ __html: CHOOSE }} />
      <Stage />

      {BEATS.map(([still, title, text], i) => (
        <section key={title} className={i % 2 ? 'beat is-right' : 'beat'} data-beat>
          <div className="beat-text">
            <h2>{title}</h2>
            <p className="lead">{text}</p>
          </div>
          <Image className="beat-still" src={still} alt="" sizes={HALF} />
        </section>
      ))}

      <section className="flight" data-flight>
        <span id="demo" className="flight-end" />
        <div className="flight-pin" data-pin>
          <div className="flight-head">
            <h2>Use the real plugin, right here</h2>
            <p>This is not a video. The button starts a complete WordPress with Mimic Manager inside your browser.</p>
          </div>
          <Demo />
        </div>
      </section>

      <section className="after dark">
        <div className="wrap tries">
          <div>
            <h3>Three things to try</h3>
            <ol>
              <li>Open <code>plugins/bakery-hours/bakery-hours.php</code>, delete a semicolon and press Save.</li>
              <li>Go to Storage and find the leftover backup.</li>
              <li>Trash a file, then press Undo.</li>
            </ol>
          </div>
          <div>
            <p>When it asks for a password, enter <code>password</code>.</p>
            <p>The demo cannot show the automatic undo, because a site inside a browser cannot request its own pages. On your server it can. This is what it looks like there:</p>
          </div>
        </div>
        <figure className="wrap proof">
          <div className="framed">
            <Image src={undone} alt="The editor after a bad save. A message says the change caused a fatal error, so it was undone and the site is still running." sizes="(max-width: 1240px) 94vw, 1180px" />
          </div>
          <figcaption>A real save on a real server. The last line calls a function that does not exist.</figcaption>
        </figure>
      </section>

      <section className="white storage">
        <div className="wrap">
          <div className="split">
            <h2>Find out what is filling up your hosting</h2>
            <p className="lead">The Storage view measures every folder and points out what people forget: old backups, database copies and log files. Try it on this example site.</p>
          </div>
          <Disk />
        </div>
      </section>

      <section className="orange upload">
        <div className="wrap split">
          <h2>Files of any size go through</h2>
          <p className="lead">Large files travel in pieces that fit under your host’s upload limit. The server puts them back together.</p>
        </div>
        <div className="pipe" data-progress role="img" aria-label="A large video file is cut into slices that pass through a small opening marked upload limit, and is whole again on the other side.">
          {SLICES.map((i) => (
            <i key={i} style={{ '--i': i } as CSSProperties}>
              <b>wedding<br />video<br />.mp4</b>
            </i>
          ))}
          <span className="gate"><b>upload limit</b></span>
        </div>
      </section>

      <section className="white jobs">
        <div className="wrap">
          <h2>Everything else it does</h2>
          <div className="spines">
            {JOBS.map(([name, picture, alt, text], i) => (
              <details key={name} name="jobs" open={i === 0}>
                <summary><span>{name}</span></summary>
                <div className="spine-body">
                  <p>{text}</p>
                  <Image src={picture} alt={alt} sizes={HALF} />
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="protection" className="dark protection">
        <div className="wrap">
          <h2>What protects your site</h2>
          <div className="secrets" data-progress>
            <p>These never open, not even for you: wp-config files, .htaccess and other dotfiles, database dumps and private keys. They cannot be copied or downloaded either.</p>
            <ul>
              {SECRETS.map((name) => (
                <li key={name}><span>{name}</span></li>
              ))}
            </ul>
          </div>
          <dl className="rules">
            {RULES.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <div className="limits">
            <h3>Where it stops</h3>
            <ul>
              {LIMITS.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
            <p>Found a security problem? <a href={CONTACT}>Tell us</a>, and please do not post it in public first.</p>
          </div>
        </div>
      </section>

      <section id="install" className="white install">
        <div className="wrap split">
          <h2>Install it in three steps</h2>
          <div>
            <ol className="steps">
              <li><a href={DOWNLOAD}>Download the ZIP</a>.</li>
              <li>In WordPress, open Plugins, Add New Plugin, Upload Plugin, and choose the ZIP.</li>
              <li>Activate it and open Mimic Manager in the menu.</li>
            </ol>
            <p className="fine">
              Version {VERSION}, released <time dateTime={RELEASED}>{new Date(RELEASED).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })}</time>. Needs WordPress 6.4 and PHP 8.0 or newer. Tested up to WordPress 7.2.
            </p>
          </div>
        </div>
        <div id="questions" className="wrap split">
          <h2>Questions</h2>
          <div className="questions">
            {QUESTIONS.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
        <div className="wrap split">
          <h2>Guides to WordPress files</h2>
          <ul className="guide-links">
            {GUIDE_SLUGS.map((slug) => (
              <li key={slug}><a href={`/guides/${slug}`}>{GUIDES[slug].title}</a></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="finale" data-finale>
        <div className="finale-copy">
          <h2>Give WordPress an undo button</h2>
          <div className="actions">
            <a className="button" href={DOWNLOAD}>Download free</a>
            <a className="button is-white" href="#demo">Try it first</a>
          </div>
        </div>
        <Image className="still" src={stage0} alt="" sizes={HALF} />
      </section>
      <Progress />
      <JsonLd data={data} />
    </Shell>
  );
}
