import type { Metadata } from 'next';
import { SITE_URL } from '../../site';
import { JsonLd, Shell } from '../Shell';
import { GROUPS, GUIDES, GUIDE_SLUGS } from './guides';

const title = 'WordPress file guides: errors, uploads and undo';
const description = 'Short, tested guides to WordPress files: get out of a critical error, fix failed uploads, undo a change, make a child theme and set file permissions.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/guides' },
  openGraph: { type: 'website', url: '/guides', siteName: 'Mimic Manager', title, description, images: '/opengraph-image.png' }
};

const data = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'CollectionPage', name: title, description, url: `${SITE_URL}/guides`, inLanguage: 'en', mainEntity: { '@type': 'ItemList', itemListElement: GUIDE_SLUGS.map((slug, i) => ({ '@type': 'ListItem', position: i + 1, name: GUIDES[slug].title, url: `${SITE_URL}/guides/${slug}` })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Mimic Manager', item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` }] }
  ]
};

export default function Guides() {
  return (
    <Shell>
      <section className="guide">
        <h1>WordPress file guides</h1>
        <p className="lead">Help for the moments when you have to touch the files behind your site. We cause each problem on a test site first, so what you read here is what really happens.</p>
        {GROUPS.map((group) => (
          <div key={group}>
            <h2>{group}</h2>
            <ul className="guide-list">
              {GUIDE_SLUGS.filter((slug) => GUIDES[slug].group === group).map((slug) => (
                <li key={slug}>
                  <h3><a href={`/guides/${slug}`}>{GUIDES[slug].title}</a></h3>
                  <p>{GUIDES[slug].description}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <JsonLd data={data} />
    </Shell>
  );
}
