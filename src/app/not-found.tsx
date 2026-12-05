import type { Metadata } from 'next';

import { KeyLink } from '@/site/shell';
import { SITE_NAME } from '@/site/site';

export const metadata: Metadata = { title: `Page not found · ${SITE_NAME}` };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[880px]">
      <h1 className="text-[36px] font-medium leading-[44px] tracking-[-0.025em]">Page not found</h1>
      <p className="mt-2 text-base text-soft">There is no page at this address.</p>
      <div className="mt-8">
        <KeyLink href="/parts/" look={{ variant: 'primary', size: 'large' }}>
          See parts
        </KeyLink>
      </div>
    </div>
  );
}
