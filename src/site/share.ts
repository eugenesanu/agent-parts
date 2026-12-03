import type { Metadata } from 'next';

import cards from './share.json';
import { SITE_NAME } from './site';

/** What scripts/og-images.mjs drew: each part's name and one-line description, with its picture in public/og. */
const CARDS: Record<string, { name: string; blurb?: string }> = cards;

export const shareCard = (slug: string) => (slug in CARDS ? CARDS[slug] : undefined);

interface Share {
  /** Left out on the home page, whose title is the site's name alone. */
  title?: string;
  description: string;
  /** The page's address on the site, "/undo-window/". */
  path: string;
  /** Whose picture to show. A page with none of its own shows the site's. */
  card?: string;
  /** What the card's picture shows, for its alt text. */
  kind?: 'part' | 'flow';
}

/** A page's title and description, and the card a link to it gets on X, LinkedIn, Slack or in a message. */
export function shareMeta({ title, description, path, card, kind = 'part' }: Share): Metadata {
  const own = !!card && !!shareCard(card);
  const image = {
    url: `/og/${own ? card : 'home'}.jpg`,
    width: 2400,
    height: 1260,
    alt: own && title ? `${title}, a ${kind} of ${SITE_NAME}` : SITE_NAME,
  };
  return {
    title: title ? `${title} · ${SITE_NAME}` : SITE_NAME,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: title ?? SITE_NAME,
      description,
      url: path,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: title ?? SITE_NAME, description, images: [image] },
  };
}
