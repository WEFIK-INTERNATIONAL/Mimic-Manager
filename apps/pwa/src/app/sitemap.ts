import type { MetadataRoute } from 'next';
import { SITE_URL, UPDATED } from '../site';
import { GUIDES, GUIDE_SLUGS } from './guides/guides';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, lastModified: UPDATED },
    { url: `${SITE_URL}/guides`, lastModified: GUIDE_SLUGS.map((slug) => GUIDES[slug].updated).sort().at(-1) },
    ...GUIDE_SLUGS.map((slug) => ({ url: `${SITE_URL}/guides/${slug}`, lastModified: GUIDES[slug].updated }))
  ];
}
