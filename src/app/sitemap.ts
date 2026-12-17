import type { MetadataRoute } from 'next';

import { FLOWS, flowHref } from '@/site/flows';
import { shelfHref, SHELVES } from '@/site/shelves';
import { SITE_URL } from '@/site/site';
import { SLUGS } from '@/site/sources';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/parts/',
    ...SHELVES.map(shelfHref),
    '/about/',
    '/introduction/',
    '/installation/',
    '/skill/',
    '/design-system/',
    ...SLUGS.map((slug) => `/${slug}/`),
    ...FLOWS.map((flow) => flowHref(flow.slug)),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
