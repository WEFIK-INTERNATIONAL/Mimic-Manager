import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DOWNLOAD, ORGANIZATION, SITE_URL } from '../../site';
import { JsonLd, Shell } from '../Shell';
import { GUIDES, GUIDE_SLUGS, type GuideSlug } from './guides';

export function guideMetadata(slug: GuideSlug): Metadata {
  const { title, description, updated } = GUIDES[slug];
  const url = `/guides/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', url, siteName: 'Mimic Manager', title, description, modifiedTime: updated, images: '/opengraph-image.png' }
  };
}

export function Guide({ slug, children }: { slug: GuideSlug; children: ReactNode }) {
  const { title, description, updated } = GUIDES[slug];
  const url = `${SITE_URL}/guides/${slug}`;
  return (
    <Shell>
      <article className="guide">
        <nav aria-label="Breadcrumb"><a href="/">Mimic Manager</a> / <a href="/guides">Guides</a></nav>
        <h1>{title}</h1>
        <p className="fine">Updated <time dateTime={updated}>{new Date(updated).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })}</time> by Wefik, the makers of Mimic Manager</p>
        {children}
        <aside>
          <h2>Mimic Manager</h2>
          <p>A free WordPress file manager with a trash, automatic backups, and PHP changes that undo themselves if they break the site.</p>
          <div className="actions">
            <a className="button" href={DOWNLOAD}>Download free</a>
            <a className="button is-quiet" href="/#demo">Try it in your browser</a>
          </div>
        </aside>
        <h2>More guides</h2>
        <ul>
          {GUIDE_SLUGS.filter((other) => other !== slug).map((other) => (
            <li key={other}><a href={`/guides/${other}`}>{GUIDES[other].title}</a></li>
          ))}
        </ul>
      </article>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'TechArticle', headline: title, description, url, mainEntityOfPage: url, datePublished: updated, dateModified: updated, inLanguage: 'en', image: `${SITE_URL}/opengraph-image.png`, author: ORGANIZATION, publisher: ORGANIZATION },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Mimic Manager', item: SITE_URL },
                { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` },
                { '@type': 'ListItem', position: 3, name: title, item: url }
              ]
            }
          ]
        }}
      />
    </Shell>
  );
}
