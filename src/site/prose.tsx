import type { ReactNode } from 'react';

/** A link inside running text. */
export const TEXT_LINK =
  'text-ink underline decoration-white/25 decoration-1 underline-offset-[3px] transition-colors hover:decoration-white';

/** A file, a folder or a word of code named inside running text. */
export function Mono({ children }: { children: ReactNode }) {
  return <code className="rounded-[6px] bg-chip px-1.5 py-0.5 font-mono text-[0.86em] text-ink">{children}</code>;
}
