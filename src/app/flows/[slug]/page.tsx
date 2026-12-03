import { notFound } from 'next/navigation';

import { FlowPage } from '@/site/flow-page';
import { flowHref, FLOWS } from '@/site/flows';
import { shareMeta } from '@/site/share';

export const dynamicParams = false;

export function generateStaticParams() {
  return FLOWS.map((flow) => ({ slug: flow.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const flow = FLOWS.find((item) => item.slug === slug);
  if (!flow) return {};
  return shareMeta({ title: flow.name, description: flow.blurb, path: flowHref(slug), card: slug, kind: 'flow' });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!FLOWS.some((flow) => flow.slug === slug)) notFound();
  return <FlowPage key={slug} slug={slug} />;
}
