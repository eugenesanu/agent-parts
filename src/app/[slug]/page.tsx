import { notFound } from 'next/navigation';

import { PartPage } from '@/site/part-page';
import { shareCard, shareMeta } from '@/site/share';
import { installLine, SITE_BLURB } from '@/site/site';
import { readPart, SLUGS } from '@/site/sources';

export const dynamicParams = false;

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = shareCard(slug);
  // A part added since the share pictures were last drawn keeps the site's own card until they are drawn again.
  if (!card) return {};
  return shareMeta({ title: card.name, description: card.blurb ?? SITE_BLURB, path: `/${slug}/`, card: slug });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const part = await readPart(slug);
  if (!part) notFound();
  return <PartPage key={slug} slug={slug} files={part.files} prompt={part.prompt} install={installLine(slug)} />;
}
