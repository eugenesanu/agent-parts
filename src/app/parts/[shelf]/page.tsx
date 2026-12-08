import { notFound } from 'next/navigation';

import { shareMeta } from '@/site/share';
import { ShelfPage } from '@/site/shelf-page';
import { shelfHref, SHELVES } from '@/site/shelves';

export const dynamicParams = false;

export function generateStaticParams() {
  return SHELVES.map((shelf) => ({ shelf: shelf.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ shelf: string }> }) {
  const { shelf: slug } = await params;
  const shelf = SHELVES.find((item) => item.slug === slug);
  if (!shelf) return {};
  return shareMeta({ title: `${shelf.name} parts`, description: shelf.blurb, path: shelfHref(shelf) });
}

export default async function Page({ params }: { params: Promise<{ shelf: string }> }) {
  const { shelf: slug } = await params;
  if (!SHELVES.some((shelf) => shelf.slug === slug)) notFound();
  return <ShelfPage key={slug} slug={slug} />;
}
