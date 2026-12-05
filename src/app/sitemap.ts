import type { MetadataRoute } from 'next';

import { FLOWS, flowHref } from '@/site/flows';
import { SITE_URL } from '@/site/site';
import { SLUGS } from '@/site/sources';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/parts/',
    '/about/',
    '/introduction/',
    '/installation/',
    '/design-system/',
    ...SLUGS.map((slug) => `/${slug}/`),
    ...FLOWS.map((flow) => flowHref(flow.slug)),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
