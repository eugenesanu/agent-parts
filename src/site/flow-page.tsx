'use client';

import { useCallback, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeftRight,
  ArrowRight,
  BellRing,
  Bot,
  CheckCheck,
  ChevronLeft,
  Crosshair,
  FlaskConical,
  Gauge,
  GraduationCap,
  Inbox,
  Info,
  Layers,
  Link2,
  ListChecks,
  MapPin,
  MessageSquareText,
  Mic,
  MousePointer2,
  Move,
  Pencil,
  Plug,
  Rocket,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { FLOWS } from './flows';
import { SiteLink } from './shell';
import { SHELVES } from './shelves';
import { SidePanel } from './side-panel';

// Loaded apart, so a flow's page fetches only its own app.
const OnboardingFlow = dynamic(() => import('@/flows/onboarding/flow').then((mod) => mod.OnboardingFlow));
const PlanCheckFlow = dynamic(() => import('@/flows/plan-check/flow').then((mod) => mod.PlanCheckFlow));
const HireFlow = dynamic(() => import('@/flows/hire/flow').then((mod) => mod.HireFlow));

/** Each flow draws its own page. It gets the two ends of the strip over it: the way back, and what opens the notes. */
const STAGES: Record<string, (ends: { lead: ReactNode; aside: ReactNode }) => ReactNode> = {
  'onboarding-that-fills-itself': (ends) => <OnboardingFlow {...ends} />,
  'plan-check-beside-the-drawing': (ends) => <PlanCheckFlow {...ends} />,
  'hire-an-agent': (ends) => <HireFlow {...ends} />,
};

/** Why each flow is built the way it is: the notes its "About this flow" panel opens on. */
const NOTES: Record<string, ReactNode> = {
  'onboarding-that-fills-itself': (
    <>
      <Block title="The number it is built to move">
        <Goal from="First connect" to="First approved finding" />
        <Watch
          items={[
            { icon: Link2, text: 'A second tool in the first week' },
            { icon: Inbox, text: 'Acts on While you were away' },
          ]}
        />
      </Block>
      <Block title="Three experiments">
        <Tests
          items={[
            { icon: Plug, name: 'Tools', a: 'One first', b: 'all up front' },
            { icon: Layers, name: 'Findings', a: 'One at a time', b: 'one inbox' },
            { icon: Gauge, name: 'Autonomy question', a: 'End of first session', b: 'first return' },
          ]}
        />
      </Block>
      <Block title="The Agent switch">
        <Points
          lead="Same story, same content. Only who presses the keys changes."
          items={[
            { icon: Bot, text: 'The person’s own agent sets the product up.' },
            { icon: ListChecks, text: 'The person gets a short list of decisions.' },
            { icon: BellRing, text: 'Later, a note of what changed while away.' },
            { icon: Undo2, text: 'Every decision is small and easy to undo.' },
            { icon: Users, text: 'It always says who did what.' },
          ]}
        />
      </Block>
    </>
  ),
  'plan-check-beside-the-drawing': (
    <>
      <Block title="The number it is built to move">
        <Goal from="Plan set opened" to="Notes sent" />
        <Watch
          items={[
            { icon: ArrowLeftRight, text: 'Verdicts a reviewer changes' },
            { icon: CheckCheck, text: 'Notes settled in one round' },
          ]}
        />
      </Block>
      <Block title="Three experiments">
        <Tests
          items={[
            { icon: MapPin, name: 'Pins', a: 'Flagged rules only', b: 'every rule' },
            { icon: Move, name: 'Drawing', a: 'Glides to the rule', b: 'moved by hand' },
            { icon: MessageSquareText, name: 'Notes', a: 'Drafted on each flag', b: 'written by hand' },
          ]}
        />
      </Block>
      <Block title="Why the drawing sits beside the list">
        <Points
          lead="The list is the way in. The drawing is the proof."
          items={[
            { icon: Crosshair, text: 'Every verdict points to its place on the sheet.' },
            { icon: MousePointer2, text: 'Point at a rule and its place lights up.' },
            { icon: Ruler, text: 'Open it and the drawing goes there, measured.' },
            { icon: Pencil, text: 'A miss takes one press and one line to fix.' },
          ]}
        />
      </Block>
      <Block title="Built from">
        <PartLinks items={[{ icon: ListChecks, slug: 'checklist-review' }]} />
      </Block>
    </>
  ),
  'hire-an-agent': (
    <>
      <Block title="The number it is built to move">
        <Goal from="Brief sent" to="Agent live" />
        <Watch
          items={[
            { icon: GraduationCap, text: 'Rules saved during the trial' },
            { icon: Undo2, text: 'Agents paused in their first week' },
          ]}
        />
      </Block>
      <Block title="Three experiments">
        <Tests
          items={[
            { icon: Mic, name: 'Brief', a: 'Spoken', b: 'typed' },
            { icon: FlaskConical, name: 'Trial', a: 'Real requests', b: 'made-up ones' },
            { icon: Gauge, name: 'Limits', a: 'Dial and fader', b: 'one preset' },
          ]}
        />
      </Block>
      <Block title="Why the trial comes before the start">
        <Points
          lead="Nobody reads a settings page. They read five real answers."
          items={[
            { icon: MessageSquareText, text: 'The agent reads the job back before anything else.' },
            { icon: ShieldCheck, text: 'Limits are set before it touches a request.' },
            { icon: Pencil, text: 'One wrong answer becomes a rule, not a setting.' },
            { icon: Rocket, text: 'Starting it is one press. So is pausing it.' },
          ]}
        />
      </Block>
      <Block title="Built from">
        <PartLinks
          items={[
            { icon: Mic, slug: 'talk-to-type' },
            { icon: MessageSquareText, slug: 'clarifying-question' },
            { icon: Plug, slug: 'connect-a-source' },
            { icon: Gauge, slug: 'autonomy-dial' },
            { icon: SlidersHorizontal, slug: 'confidence-threshold' },
            { icon: FlaskConical, slug: 'sample-before-scale' },
            { icon: GraduationCap, slug: 'teach-a-rule' },
            { icon: ListChecks, slug: 'plan-that-ticks-off' },
          ]}
        />
      </Block>
    </>
  ),
};

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-[13px] font-medium text-ink">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Mark({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-white/[0.06] text-soft">
      <Icon aria-hidden className="size-3.5" strokeWidth={2} />
    </span>
  );
}

/** The one number, as the stretch of time it measures. */
function Goal({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[12px] bg-white/[0.04] px-3 py-2.5">
      <Mark icon={Timer} />
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm font-medium leading-6 text-ink">
        <span>{from}</span>
        <ArrowRight aria-hidden className="size-3.5 text-faint" />
        <span>{to}</span>
      </p>
    </div>
  );
}

function Watch({ items }: { items: { icon: LucideIcon; text: string }[] }) {
  return (
    <>
      <p className="mt-4 text-xs leading-5 text-faint">Also watch</p>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item.text} className="flex items-center gap-3 text-sm leading-6 text-soft">
            <Mark icon={item.icon} />
            {item.text}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Each experiment: what it tries, against what it is tried against. */
function Tests({ items }: { items: { icon: LucideIcon; name: string; a: string; b: string }[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name} className="flex items-start gap-3">
          <Mark icon={item.icon} />
          <div className="min-w-0 text-sm leading-[22px]">
            <p className="font-medium text-ink">{item.name}</p>
            <p className="text-soft">
              {item.a} <span className="px-0.5 text-faint">vs</span> {item.b}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const SHELF_ITEMS = SHELVES.flatMap((shelf) => shelf.items);

/** The parts a flow is built from, each a link to its own page. */
function PartLinks({ items }: { items: { icon: LucideIcon; slug: string }[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.slug}>
          <SiteLink
            href={`/${item.slug}/`}
            className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-sm leading-6 text-ink transition-colors hover:bg-white/[0.04]"
          >
            <Mark icon={item.icon} />
            <span className="min-w-0 flex-1">{SHELF_ITEMS.find((part) => part.slug === item.slug)?.name}</span>
            <ArrowRight aria-hidden className="size-3.5 text-faint" />
          </SiteLink>
        </li>
      ))}
    </ul>
  );
}

function Points({ lead, items }: { lead: string; items: { icon: LucideIcon; text: string }[] }) {
  return (
    <>
      <p className="text-sm leading-6 text-ink">{lead}</p>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item.text} className="flex items-center gap-3 text-sm leading-6 text-soft">
            <Mark icon={item.icon} />
            {item.text}
          </li>
        ))}
      </ul>
    </>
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
              <SiteLink href="/parts/" className="kit-chip" aria-label="Back to all parts">
                <ChevronLeft aria-hidden />
                <span className="hidden sm:inline">All parts</span>
              </SiteLink>
              <h1 className="sr-only text-[13px] font-medium text-soft md:not-sr-only md:truncate">{flow.name}</h1>
            </>
          ),
          aside: (
            <button type="button" className="kit-chip" aria-label="About this flow" onClick={() => setAbout(true)}>
              <Info aria-hidden />
              <span className="hidden sm:inline">About this flow</span>
            </button>
          ),
        })}
      </main>

      <SidePanel open={about} onClose={close} title={flow.name} sub={flow.blurb}>
        <h3 className="text-[15px] font-semibold leading-6 text-ink">Why it is built this way</h3>

        <div className="mt-5 space-y-8">{NOTES[slug]}</div>
      </SidePanel>
    </>
  );
}
