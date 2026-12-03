'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FoundForYou, type Finding, type FoundDoc, type Sync } from './found-for-you';
import { DocIcon, FolderIcon } from '@/parts/kit/icons';

const PERSONAS_DOC: FoundDoc = {
  id: 'personas-2026',
  name: 'Personas 2026',
  icon: <DocIcon />,
  place: 'Docs › Product › Research',
  edited: '3 days ago',
  editor: 'Priya Shah',
  quote:
    'Our core buyer is a research lead at a software company of 50 to 200 people. She runs about ten interviews a month.',
};

const ROADMAP_DOC: FoundDoc = {
  id: 'roadmap-h2',
  name: 'Product plan, H2',
  icon: <FolderIcon />,
  place: 'Drive › Product planning',
  edited: 'yesterday',
  editor: 'Tom Berg',
  quote: 'Q3: shared workspaces and a research inbox. Q4: open the API to partners and retire the old export.',
};

const PRICING_NEW: FoundDoc = {
  id: 'pricing-2026',
  name: 'Pricing 2026',
  icon: <DocIcon />,
  place: 'Docs › Sales',
  edited: '2 days ago',
  editor: 'Lena Ortiz',
  quote: 'Team plan: €45 per seat a month, billed yearly, from 1 April.',
  differs: ['€45', '1 April'],
};

const PRICING_OLD: FoundDoc = {
  id: 'sales-playbook',
  name: 'Sales playbook',
  icon: <FolderIcon />,
  place: 'Drive › Sales',
  edited: '5 months ago',
  editor: 'Marco Neri',
  quote: 'Team plan: €39 per seat a month, billed yearly, from 1 January.',
  differs: ['€39', '1 January'],
};

const NOTES_DOC: FoundDoc = {
  id: 'notes-march',
  name: 'Interview notes, March',
  icon: <FolderIcon />,
  place: 'Drive › Research',
  edited: 'last week',
  editor: 'Sam Okafor',
  quote: 'Four of six teams said findings get lost after the first readout. Two asked for a weekly digest.',
};

/** What a person can point the agent to when it found nothing. */
const LIBRARY: FoundDoc[] = [
  {
    id: 'offsite',
    name: 'Strategy offsite notes',
    icon: <FolderIcon />,
    place: 'Drive › Leadership',
    edited: '2 weeks ago',
    editor: 'Ana Ruiz',
    quote: 'Win mid-size research teams before we go after enterprise. Keep the free plan, capped at three projects.',
  },
  {
    id: 'bets',
    name: 'Company bets 2026',
    icon: <DocIcon />,
    place: 'Docs › Leadership',
    edited: 'last month',
    editor: 'Ana Ruiz',
    quote: 'Three bets this year: a research inbox, shared workspaces, and partners on the API.',
  },
  {
    id: 'board',
    name: 'Board update Q2',
    icon: <FolderIcon />,
    place: 'Drive › Finance',
    edited: '2 months ago',
    editor: 'Jonas Lind',
    quote: 'Revenue grew 18% on the quarter. Churn held at 2.1%. We hired four people in product.',
  },
  {
    id: 'goals',
    name: 'Q3 goals',
    icon: <DocIcon />,
    place: 'Docs › Product',
    edited: '3 weeks ago',
    editor: 'Tom Berg',
    quote: 'Ship shared workspaces to every team plan. Cut time to first insight to under a day.',
  },
  {
    id: 'scan',
    name: 'Competitor scan',
    icon: <DocIcon />,
    place: 'Docs › Research',
    edited: '4 weeks ago',
    editor: 'Priya Shah',
    quote: 'Most tools stop at the transcript. None of them link a finding back to the call it came from.',
  },
  {
    id: 'hiring',
    name: 'Hiring plan',
    icon: <FolderIcon />,
    place: 'Drive › People',
    edited: '2 weeks ago',
    editor: 'Mia Holm',
    quote: 'Two designers and one researcher by the end of Q3.',
  },
];

const PERSONAS: Finding = {
  id: 'personas',
  kind: 'Personas',
  docs: [PERSONAS_DOC],
  why: 'Newest of 3 docs about personas',
  status: 'open',
  read: true,
};
const ROADMAP: Finding = {
  id: 'roadmap',
  kind: 'Roadmap',
  docs: [ROADMAP_DOC],
  why: 'The one the product team links to most',
  status: 'open',
  read: true,
};
const PRICING: Finding = {
  id: 'pricing',
  kind: 'Pricing',
  docs: [PRICING_NEW, PRICING_OLD],
  status: 'open',
  read: true,
};
const STRATEGY: Finding = { id: 'strategy', kind: 'Strategy', docs: [], status: 'open', read: true };
const NOTES: Finding = {
  id: 'notes',
  kind: 'Interview notes',
  docs: [NOTES_DOC],
  why: 'Covers the most interviews',
  status: 'open',
  read: true,
};
const ORDER = [PERSONAS, ROADMAP, PRICING, STRATEGY, NOTES];

/** How long a choice shows before its finding folds to a line, and how long the agent reads a doc that rises in. */
const SYNC_MS = 560;
const SKIP_MS = 520;
const PICK_MS = 820;
const READ_MS = 900;

interface Frame {
  findings: Finding[];
}

const settled = (finding: Finding, change: Partial<Finding>): Finding => ({ ...finding, ...change, status: 'done' });
const PERSONAS_DONE = settled(PERSONAS, { use: PERSONAS_DOC.id, sync: 'follow' });
const ROADMAP_DONE = settled(ROADMAP, { use: ROADMAP_DOC.id, sync: 'copy' });
const PRICING_DONE = settled(PRICING, { use: PRICING_NEW.id });

const START: Frame = { findings: [PERSONAS] };

const STATES: Record<string, Frame> = {
  found: START,
  asking: { findings: [{ ...PERSONAS, status: 'asking' }] },
  synced: { findings: [PERSONAS_DONE, ROADMAP] },
  conflict: { findings: [PERSONAS_DONE, ROADMAP_DONE, PRICING] },
  none: { findings: [PERSONAS_DONE, ROADMAP_DONE, PRICING_DONE, STRATEGY] },
  searching: { findings: [PERSONAS_DONE, ROADMAP_DONE, PRICING_DONE, { ...STRATEGY, status: 'searching' }] },
};

export function FoundForYouDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "found", "asking", "synced", "conflict", "none", "searching". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "use" or "pick" presses the keys by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? START);
  }
  const now = useRef(frame);
  const timers = useRef<Map<string, number[]>>(new Map());

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const get = useCallback((id: string) => now.current.findings.find((finding) => finding.id === id), []);

  const change = useCallback(
    (id: string, patch: Partial<Finding>) =>
      put({
        ...now.current,
        findings: now.current.findings.map((finding) => (finding.id === id ? { ...finding, ...patch } : finding)),
      }),
    [put],
  );

  const stop = useCallback((id?: string) => {
    for (const [owner, list] of timers.current) {
      if (id && owner !== id) continue;
      list.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(owner);
    }
  }, []);

  const later = useCallback((owner: string, ms: number, run: () => void) => {
    const list = timers.current.get(owner) ?? [];
    list.push(window.setTimeout(run, ms));
    timers.current.set(owner, list);
  }, []);

  /** The agent reads a doc that has just come in: the skeleton holds its place until then. */
  const read = useCallback(
    (id: string) => {
      change(id, { read: false });
      later(id, READ_MS, () => change(id, { read: true }));
    },
    [change, later],
  );

  /** A finding folds to its line, and if it was the last one on show, the next rises in. */
  const finish = useCallback(
    (id: string) => {
      change(id, { status: 'done' });
      const list = now.current.findings;
      if (list[list.length - 1]?.id !== id || list.length >= ORDER.length) return;
      const next = ORDER[list.length];
      put({ ...now.current, findings: [...list, { ...next, status: 'open' }] });
      read(next.id);
    },
    [change, put, read],
  );

  /** A choice shows for a moment, then the finding folds. */
  const settle = useCallback(
    (id: string, patch: Partial<Finding>, ms: number) => {
      const finding = get(id);
      if (!finding) return;
      stop(id);
      change(id, { ...patch, status: 'closing' });
      later(id, ms, () => finish(id));
    },
    [change, finish, get, later, stop],
  );

  const use = useCallback((id: string) => change(id, { status: 'asking' }), [change]);
  const sync = useCallback(
    (id: string, how: Sync) => settle(id, { use: get(id)?.docs[0]?.id, sync: how, skipped: false }, SYNC_MS),
    [get, settle],
  );
  const pick = useCallback((id: string, doc: string) => settle(id, { use: doc, skipped: false }, PICK_MS), [settle]);

  useEffect(() => {
    stop();
    if (state) {
      put(state);
      return () => stop();
    }
    put(auto === 'pick' ? STATES.conflict : START);
    if (auto === 'use') {
      later('auto', 1100, () => use('personas'));
      later('auto', 2700, () => sync('personas', 'follow'));
    }
    if (auto === 'pick') later('auto', 1500, () => pick('pricing', PRICING_NEW.id));
    return () => stop();
  }, [state, view, nonce, auto, stop, put, later, use, sync, pick]);

  return (
    <FoundForYou
      key={shot}
      title="Found for you"
      findings={frame.findings}
      total={ORDER.length}
      library={LIBRARY}
      onUse={use}
      onSkip={(id) => settle(id, { skipped: true, use: undefined, sync: undefined }, SKIP_MS)}
      onSync={sync}
      onPick={pick}
      onSearch={(id) => change(id, { status: 'searching' })}
      onPoint={(id, doc) => {
        change(id, { docs: [doc], why: 'You pointed me to it', status: 'asking', skipped: false });
        read(id);
      }}
      onBack={(id) => change(id, { status: get(id)?.skipped ? 'done' : 'open' })}
      onChange={(id) => {
        stop(id);
        change(id, { status: 'open', use: undefined, sync: undefined, skipped: false, read: true });
      }}
      still={Boolean(state) && frozen}
    />
  );
}
