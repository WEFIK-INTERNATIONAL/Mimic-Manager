import type { MetadataRoute } from 'next';
import { SITE_URL } from '../site';
import { GUIDES, GUIDE_SLUGS } from './guides/guides';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/guides` },
    ...GUIDE_SLUGS.map((slug) => ({ url: `${SITE_URL}/guides/${slug}`, lastModified: GUIDES[slug].updated }))
  ];
}
