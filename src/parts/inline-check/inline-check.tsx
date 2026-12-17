'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { copyText, Shimmer, Spinner } from '@/parts/kit/ui';

import './inline-check.css';

/** Checking while the tool runs; then it can be sent to, it cannot, or the tool cannot tell. */
export type CheckStatus = 'checking' | 'ok' | 'bad' | 'unsure';
export type Verdict = Exclude<CheckStatus, 'checking'>;

export interface CheckChipProps {
  /** What is checked, as the person wrote it: "maya@ferngrove.example". */
  value: string;
  status: CheckStatus;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Shows "Copied" in the chip, as after a press. Leave out to let the chip keep it. */
  copied?: boolean;
  /** The words on the chip and for screen readers. */
  words?: Partial<typeof WORDS>;
}

export interface CheckLineProps extends CheckChipProps {
  /**
   * What the agent says after the chip once it is back, one sentence per verdict: "is deliverable. Send it here." Give
   * them all from the start: the line holds the room of the longest, so nothing under it moves when the check is back.
   */
  says: Partial<Record<Verdict, string>>;
}

const WORDS = {
  copy: 'Copy',
  copied: 'Copied',
  checking: 'Checking',
  ok: 'Deliverable',
  bad: 'Not deliverable',
  unsure: 'Can’t tell',
  /** The chip's name with `copy`, and the line while it checks with `checking`: "Copy maya@ferngrove.example". */
  action: (word: string, value: string) => `${word} ${value}`,
};

const VERDICTS: Verdict[] = ['ok', 'bad', 'unsure'];

const MARKS: Record<Verdict, string[]> = {
  ok: ['M2.6 6.4l2.2 2.2 4.6-5'],
  bad: ['M6 2.6v4.6', 'M5.75 9.5a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0'],
  unsure: [
    'M3.9 4.3a2.1 2.1 0 1 1 3.15 1.8c-.6.35-1.05.75-1.05 1.15',
    'M5.75 9.5a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  ],
};

/** How long "Copied" stays before the address comes back. */
const COPIED_MS = 1400;

/** True once the status has changed since the first draw: what was there on arrival sits, what changes moves. */
function useMoved(status: CheckStatus) {
  const [last, setLast] = useState(status);
  const [moved, setMoved] = useState(false);
  if (status !== last) {
    setLast(status);
    setMoved(true);
  }
  return moved || status !== last;
}

/** The mark at the chip's start: a spinner while the check runs, then a disc that draws its verdict. */
function Mark({ status }: { status: CheckStatus }) {
  const moved = useMoved(status);
  if (status === 'checking') {
    return (
      <span className="ic-mark" data-status="checking" aria-hidden>
        <Spinner size={12} />
      </span>
    );
  }
  return (
    <span className="ic-mark" data-status={status} data-fresh={moved} aria-hidden>
      <svg key={status} viewBox="0 0 12 12">
        {MARKS[status].map((d) => (
          <path key={d} d={d} pathLength={1} />
        ))}
      </svg>
    </span>
  );
}

/**
 * One thing the agent checks, drawn where it is named: the address in a small raised chip, a spinner and a band of
 * light while the tool runs, then a green check, a red warning or an amber question. A press copies the address.
 */
export function CheckChip({ value, status, still = false, copied, words: ownWords }: CheckChipProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownCopied, setOwnCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const shown = copied ?? ownCopied;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (!(await copyText(value))) return;
    setOwnCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOwnCopied(false), COPIED_MS);
  };

  return (
    <button
      type="button"
      className="ic-chip kit-tip"
      data-status={status}
      data-still={still}
      data-copied={shown}
      data-tip={shown ? undefined : words.copy}
      aria-label={words.action(words.copy, value)}
      onClick={copy}
    >
      <Mark status={status} />
      <span className="ic-value">
        <Shimmer on={status === 'checking'} className="ic-address">
          {value}
        </Shimmer>
        <span className="ic-copied" aria-hidden>
          {words.copied}
        </span>
      </span>
      <span className="ic-sr" role="status">
        {shown ? words.copied : ''}
      </span>
    </button>
  );
}

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Keys({ text }: { text: string }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <>
      <span className="ic-sr">{text}</span>
      <span aria-hidden style={{ '--ic-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ic-letter" style={{ '--ic-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/** The line with one of its sentences, unseen: it only holds their room. */
function Room({ value, text }: { value: string; text: string }) {
  return (
    <span className="ic-room" aria-hidden>
      <span className="ic-chip">
        <span className="ic-mark" />
        <span className="ic-value">
          <span className="ic-address">{value}</span>
        </span>
      </span>
      {` ${text}`}
    </span>
  );
}

/**
 * A line of the agent's answer that leads with a checked chip. The agent's words after it wait for the verdict and
 * type in once it is back, into room the line has held since the check began.
 */
export function CheckLine({ says, ...chip }: CheckLineProps) {
  const words = { ...WORDS, ...chip.words };
  const { status, value, still = false } = chip;
  // Words that were there on arrival stand whole; words that come with a new verdict are typed.
  const moved = useMoved(status);
  const verdict = status === 'checking' ? null : status;
  const said = verdict ? says[verdict] : undefined;
  const typed = Boolean(said) && !still && moved;
  const held = verdict === null || moved ? VERDICTS.filter((each) => says[each]) : [];

  return (
    <p className="ic-line" data-still={still}>
      <span className="ic-now">
        <CheckChip {...chip} />
        {said && <span className="ic-says">{typed ? <Keys key={status} text={` ${said}`} /> : ` ${said}`}</span>}
      </span>
      {held.map((each) => (
        <Room key={each} value={value} text={says[each] ?? ''} />
      ))}
      {/* Said when the check starts and again when it is back. */}
      <span className="ic-sr" role="status">
        {verdict ? `${value}: ${words[verdict]}` : words.action(words.checking, value)}
      </span>
    </p>
  );
}
