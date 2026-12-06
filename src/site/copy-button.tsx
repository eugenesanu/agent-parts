'use client';

import { CopyButton as KitCopyButton, type CopyButtonProps } from '@/parts/kit/ui';

/** The site's copy keys are the kit's own: the same key, the same gap, the same turn into a check. */
export function CopyButton({
  text,
  label,
  size = 'small',
}: Pick<CopyButtonProps, 'text' | 'size'> & { label: string }) {
  return <KitCopyButton text={text} label={label} size={size} />;
}
