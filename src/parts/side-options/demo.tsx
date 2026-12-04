'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type SVGProps } from 'react';

import { TruckIcon } from '@/parts/kit/icons';

import { SideOptions, type SideFact, type SideOption } from './side-options';

import './demo.css';

type IconProps = SVGProps<SVGSVGElement>;

/** The kit's filled style: solid shapes, with what is cut out of them a real hole. */
function Filled({ children, cuts, ...props }: IconProps & { cuts?: ReactNode }) {
  const id = `opcut${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#fff" />
        <g fill="#000">{cuts}</g>
      </mask>
      <g mask={`url(#${id})`}>{children}</g>
    </svg>
  );
}

function TrainIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <rect x="7.25" y="5.75" width="9.5" height="5" rx="1.25" />
          <circle cx="8.9" cy="14.25" r="1.15" />
          <circle cx="15.1" cy="14.25" r="1.15" />
        </>
      }
    >
      <rect x="5" y="2.5" width="14" height="15.5" rx="3.75" />
      <path d="M8.2 18.6L6.4 21.5H8.4L9.9 19.1ZM15.8 18.6L17.6 21.5H15.6L14.1 19.1Z" />
    </Filled>
  );
}

function PlaneIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M12 2.25C13.05 2.25 13.7 3.35 13.7 4.8V9.15L21.25 13.45V15.75L13.7 13.5V18.15L16.1 19.95V21.6L12 20.45L7.9 21.6V19.95L10.3 18.15V13.5L2.75 15.75V13.45L10.3 9.15V4.8C10.3 3.35 10.95 2.25 12 2.25Z" />
    </Filled>
  );
}

const QUESTION = 'What are my options for getting the 40 boxes to the new shop?';
const LINE = 'Halden Freight came back with three quotes. All three collect on Monday.';

const OPTIONS: SideOption[] = [
  {
    id: 'road',
    name: 'Road',
    icon: <TruckIcon />,
    price: '€412',
    values: ['Thu 12 Mar', 'Live', '€5,000', '310 kg'],
    next: 'Next, I book the collection with Halden Freight for Mon 9 Mar, 09:00 to 12:00.',
  },
  {
    id: 'rail',
    name: 'Rail',
    icon: <TrainIcon />,
    price: '€356',
    values: ['Sat 14 Mar', 'At depots', '€2,500', '90 kg'],
    next: 'Next, I book a pallet slot at the rail depot for Mon 9 Mar.',
  },
  {
    id: 'air',
    name: 'Air',
    icon: <PlaneIcon />,
    price: '€1,240',
    values: ['Tue 10 Mar', 'Live', '€10,000', '1,380 kg'],
    next: 'Next, I book the air pickup for Mon 9 Mar at 14:00.',
  },
];

const FACTS: SideFact[] = [
  { label: 'Arrives', best: ['air'] },
  { label: 'Tracking', best: ['road', 'air'] },
  { label: 'Insured to', best: ['air'] },
  { label: 'CO₂', best: ['rail'] },
];

const WHY = 'Road is suggested: tracked live and in by Thursday, at a third of the price of air.';

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  lit: string | null;
  picked: string | null;
}

const START: Frame = { out: 0, card: false, lit: null, picked: null };
const WHOLE: Frame = { out: LINE.length, card: true, lit: null, picked: null };

const STATES: Record<string, Frame> = {
  compare: WHOLE,
  focused: { ...WHOLE, lit: 'road' },
  picked: { ...WHOLE, picked: 'rail' },
};

/** The steps of the recording, after the card is whole: the pointer reads down each column, then picks rail. */
const WALK: [number, string][] = [
  [1300, 'road'],
  [2100, 'rail'],
  [2900, 'air'],
  [3800, 'rail'],
];
const PICK_AT = 4600;

export function SideOptionsDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "compare", "focused", "picked". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pick" reads down the columns and picks one, for a recording. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  const first = state ?? (alone ? WHOLE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it.
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));

    if (auto === 'pick') {
      WALK.forEach(([ms, id]) => later(ready + ms, () => put({ ...now.current, lit: id })));
      later(ready + PICK_AT, () => {
        stage.current?.querySelector<HTMLElement>('.op-key[data-id="rail"]')?.click();
      });
    }
    return clear;
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  return (
    <div key={shot} ref={stage} className="opd" data-alone={alone} data-still={still}>
      {!alone && <div className="opd-user">{QUESTION}</div>}
      {(frame.out > 0 || frame.card) && (
        <div className="opd-agent">
          {!alone && frame.out > 0 && (
            <p className="opd-say">
              {LINE.slice(0, frame.out)}
              {typing && (
                <>
                  <span className="opd-caret" />
                  <span className="opd-untyped" aria-hidden>
                    {LINE.slice(frame.out)}
                  </span>
                </>
              )}
            </p>
          )}
          {frame.card && (
            <SideOptions
              title="40 boxes to the new shop"
              detail="Quotes from Halden Freight, valid until 6 Mar"
              options={OPTIONS}
              facts={FACTS}
              priceBest={['rail']}
              suggested="road"
              // Alone on a tile the card must fit whole, so the reason under it is left out; the mark still says the lean.
              why={alone ? undefined : WHY}
              picked={frame.picked}
              onPick={(picked) => put({ ...now.current, picked, lit: null })}
              lit={frame.lit}
              onLitChange={(lit) => put({ ...now.current, lit })}
              still={still}
            />
          )}
        </div>
      )}
    </div>
  );
}
