'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { ChevronLeft, Info } from 'lucide-react';

import { OnboardingFlow } from '@/flows/onboarding/flow';
import { FLOWS } from './flows';
import { SiteLink } from './shell';
import { SidePanel } from './side-panel';

/** Each flow draws its own page. It gets the two ends of the strip over it: the way back, and what opens the notes. */
const STAGES: Record<string, (ends: { lead: ReactNode; aside: ReactNode }) => ReactNode> = {
  'onboarding-that-fills-itself': (ends) => <OnboardingFlow {...ends} />,
};

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-[13px] font-medium text-ink">{title}</h3>
      <div className="mt-2 text-sm leading-6 text-soft">{children}</div>
    </section>
  );
}

export function FlowPage({ slug }: { slug: string }) {
  const flow = FLOWS.find((item) => item.slug === slug);
  const [about, setAbout] = useState(false);
  const close = useCallback(() => setAbout(false), []);
  if (!flow) return null;

  return (
    <>
      <main id="main">
        {STAGES[slug]?.({
          lead: (
            <>
              <SiteLink href="/parts/" className="site-chip" aria-label="Back to all parts">
                <ChevronLeft aria-hidden />
                <span className="hidden sm:inline">All parts</span>
              </SiteLink>
              <h1 className="sr-only text-[13px] font-medium text-soft md:not-sr-only md:truncate">{flow.name}</h1>
            </>
          ),
          aside: (
            <button type="button" className="site-chip" aria-label="About this flow" onClick={() => setAbout(true)}>
              <Info aria-hidden />
              <span className="hidden sm:inline">About this flow</span>
            </button>
          ),
        })}
      </main>

      <SidePanel open={about} onClose={close} title={flow.name} sub={flow.blurb}>
        <h3 className="text-[15px] font-semibold leading-6 text-ink">Why it is built this way</h3>

        <div className="mt-5 space-y-8">
          <Block title="The number it is built to move">
            <p>Time from first connect to first approved finding.</p>
            <p className="mt-3">Two more to watch:</p>
            <ul className="mt-2 space-y-2">
              <li>Share who connect a second tool in their first week.</li>
              <li>Share who act on While you were away.</li>
            </ul>
          </Block>
          <Block title="Three experiments">
            <ul className="space-y-3">
              <li>One tool first, against picking all tools up front.</li>
              <li>Findings one at a time, against all of them in one inbox.</li>
              <li>The autonomy question at the end of the first session, against at the first return visit.</li>
            </ul>
          </Block>
          <Block title="The Agent switch">
            <p>
              When a person’s own agent sets the product up, onboarding is no longer a tour. The agent connects, reads
              and sorts on its own, from outside the product. What is left for the person is a short list of decisions
              and, later, a note of what changed while they were away. The product’s job is to keep those decisions
              small, clear and easy to take back, and to say who did what. The story and the content stay the same;
              only who presses the keys changes.
            </p>
          </Block>
        </div>
      </SidePanel>
    </>
  );
}
