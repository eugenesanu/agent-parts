import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** A page named page.dev.tsx is drawn by the dev server only: a build never sees it, so it is not on the live site. */
export default function config(phase: string): NextConfig {
  return {
    output: 'export',
    images: { unoptimized: true },
    trailingSlash: true,
    devIndicators: false,
    pageExtensions: phase === PHASE_DEVELOPMENT_SERVER ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  };
}
