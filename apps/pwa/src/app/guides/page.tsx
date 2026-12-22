import type { Metadata } from 'next';
import { Shell } from '../Shell';
import { GUIDES, GUIDE_SLUGS } from './guides';

const title = 'WordPress file guides: errors, uploads and permissions';
const description = 'Short, practical guides to WordPress files: fix a critical error, raise the upload limit, set file permissions, open wp-content and edit code safely.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/guides' },
  openGraph: { type: 'website', url: '/guides', siteName: 'Mimic Manager', title, description, images: '/opengraph-image.png' }
};

export default function Guides() {
  return (
    <Shell>
      <section className="guide">
        <h1>WordPress file guides</h1>
        <p className="lead">Help for the moments when you have to touch the files behind your site.</p>
        <ul className="guide-list">
          {GUIDE_SLUGS.map((slug) => (
            <li key={slug}>
              <h2><a href={`/guides/${slug}`}>{GUIDES[slug].title}</a></h2>
              <p>{GUIDES[slug].description}</p>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
