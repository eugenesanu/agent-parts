import { notFound } from 'next/navigation';

import { PART_COPY } from '@/site/part-copy';
import { PartPage } from '@/site/part-page';
import { shareCard, shareMeta } from '@/site/share';
import { SHELVES } from '@/site/shelves';
import { installLine, SITE_BLURB } from '@/site/site';
import { readPart, SLUGS } from '@/site/sources';

export const dynamicParams = false;

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = shareCard(slug);
  // A part added since the share pictures were last drawn keeps the site's own picture until they are drawn again.
  if (!card) {
    const name = SHELVES.flatMap((shelf) => shelf.items).find((item) => item.slug === slug)?.name;
    return shareMeta({ title: name, description: PART_COPY[slug]?.blurb ?? SITE_BLURB, path: `/${slug}/` });
  }
  // The words are the page's own, so they stay true when a part's words change and its picture is not drawn again.
  const description = PART_COPY[slug]?.blurb ?? card.blurb ?? SITE_BLURB;
  return shareMeta({ title: card.name, description, path: `/${slug}/`, card: slug });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const part = await readPart(slug);
  if (!part) notFound();
  return (
    <PartPage
      key={slug}
      slug={slug}
      copy={PART_COPY[slug]}
      files={part.files}
      prompt={part.prompt}
      install={installLine(slug)}
    />
  );
}
