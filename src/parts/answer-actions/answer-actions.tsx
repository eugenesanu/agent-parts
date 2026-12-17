'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ArrowUp, Check, ChevronLeft, ChevronRight, Copy, RotateCw, ThumbsDown, ThumbsUp, X } from 'lucide-react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';

import './answer-actions.css';

export type Vote = 'up' | 'down' | null;

export interface AnswerActionsProps {
  /** The answer as text. Copy puts it on the clipboard. */
  text?: string;
  /** Give it to do the copying yourself. */
  onCopy?: () => void;
  /**
   * Give it to offer another try. Leave out and the button is not drawn. Return the request and the button takes no
   * second press until it has settled.
   */
  onRetry?: () => void | Promise<unknown>;
  /** The person's verdict. Leave out to let the part keep it. */
  vote?: Vote;
  defaultVote?: Vote;
  onVote?: (vote: Vote) => void;
  /** The short reasons offered after a thumbs down. One press sends one. Without them, `words.reasons`. */
  reasons?: string[];
  /** Called with the reason picked, or with what the person typed. */
  onReason?: (reason: string) => void;
  /** Whether the reasons start open, for a picture. */
  defaultAsking?: boolean;
  /** Which version of the answer is shown, counted from 1, and how many there are. The pager shows from two up. */
  version?: number;
  versions?: number;
  onVersion?: (version: number) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  label: 'Answer actions',
  copy: 'Copy',
  copied: 'Copied',
  retry: 'Try again',
  up: 'Good answer',
  down: 'Bad answer',
  thanks: 'Thanks',
  noted: 'Noted, thanks',
  ask: 'What went wrong?',
  other: 'Something else',
  placeholder: 'Say it in a few words',
  send: 'Send',
  close: 'Close',
  earlier: 'Earlier version',
  later: 'Later version',
  count: (version: number, versions: number) => `${version} of ${versions}`,
  reasons: ['Not correct', 'Not what I asked', 'Too long'],
};

/** How long a thumb keeps saying what it just did, in ms. */
const SAY_MS = 1700;
/** How long the check stands in for the copy icon, in ms. */
const COPIED_MS = 1500;

/** How long the pointer rests on a button before the first name shows, in ms. */
const TIP_DELAY = 400;
/** Stepping from one button to the next crosses a small gap. The name holds on for this long, in ms. */
const TIP_GRACE = 90;
/** Once the pointer has left the row, names show at once again for this long, in ms. After that the wait is back. */
const TIP_COOL = 300;

type Thumb = 'up' | 'down';
type TipId = 'copy' | 'retry' | 'up' | 'down' | 'earlier' | 'later';

/** Copies with the Clipboard API, and the old way where that is not allowed. Says whether it worked. */
function copyText(text: string): Promise<boolean> {
  const oldWay = () => {
    const focused = document.activeElement;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      document.body.removeChild(area);
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    }
  };
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(oldWay);
  }
  return Promise.resolve(oldWay());
}

/**
 * Swaps one icon for another when `swapKey` changes: the old one shrinks and blurs out while the new one
 * grows and sharpens in, both in the same cell, so nothing round it moves. The first draw never animates.
 */
function IconSwap({ swapKey, children }: { swapKey: unknown; children: ReactNode }) {
  const [generation, setGeneration] = useState(0);
  const [leaving, setLeaving] = useState<{ id: number; node: ReactNode }[]>([]);
  const lastKey = useRef(swapKey);
  const lastChildren = useRef(children);

  // After every commit, before paint: the commit that changed the key still shows the new icon in the old layer,
  // and the draw this starts replaces it before the browser paints that frame.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every commit so lastChildren is always the drawn icon; it sets state only when the key changed, so it cannot loop.
  useLayoutEffect(() => {
    if (!Object.is(lastKey.current, swapKey)) {
      const gone = { id: generation, node: lastChildren.current };
      setLeaving((list) => [...list, gone].slice(-2));
      setGeneration(generation + 1);
    }
    lastKey.current = swapKey;
    lastChildren.current = children;
  });

  return (
    <span className="aa-swap">
      {leaving.map((entry) => (
        <span
          key={`leaving-${entry.id}`}
          className="aa-swap-layer aa-swap-out"
          aria-hidden
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setLeaving((list) => list.filter((item) => item.id !== entry.id));
          }}
        >
          {entry.node}
        </span>
      ))}
      <span key={generation} className={generation > 0 ? 'aa-swap-layer aa-swap-in' : 'aa-swap-layer'} aria-hidden>
        {children}
      </span>
    </span>
  );
}

export function AnswerActions({
  text,
  onCopy,
  onRetry,
  vote,
  defaultVote = null,
  onVote,
  reasons: ownReasons,
  onReason,
  defaultAsking = false,
  version = 1,
  versions = 1,
  onVersion,
  words: ownWords,
  still = false,
}: AnswerActionsProps) {
  const words = { ...WORDS, ...ownWords };
  const reasons = ownReasons ?? words.reasons;
  // Each try keeps its own verdict.
  const [ownVotes, setOwnVotes] = useState<Record<number, Vote>>({ [version]: defaultVote });
  // The thumb that has just been pressed, and where its middle is in the row: its thanks stands there.
  const [said, setSaid] = useState<{ id: Thumb; x: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(defaultAsking);
  const [askedOn, setAskedOn] = useState(version);
  if (askedOn !== version) {
    setAskedOn(version);
    setAsking(false);
  }
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const copyTimer = useRef<number | undefined>(undefined);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const upButton = useRef<HTMLButtonElement>(null);
  const downButton = useRef<HTMLButtonElement>(null);
  // Set when the question closes from inside it: the thumbs down takes the focus back once it has folded.
  const backToDown = useRef(false);
  // The button the pointer or the keyboard is on, and where its middle is in the row.
  const [pointed, setPointed] = useState<{ id: TipId; x: number } | null>(null);
  // Names wait before the first one shows. Once one is showing the row is warm: the next shows at once.
  const [warm, setWarm] = useState(false);
  const tipTimers = useRef<{ warm?: number | undefined; hide?: number | undefined; cool?: number | undefined }>({});

  const now = vote === undefined ? (ownVotes[version] ?? null) : vote;
  // One guard for each thing the row answers: the thumbs, the reasons, the copy key, and Try again.
  const pressThumb = usePress(now);
  const pressReason = usePress(`${asking}|${writing}`);
  const pressCopy = usePress(copied);
  const pressRetry = usePress(versions);

  useEffect(() => {
    if (asking || !backToDown.current) return;
    backToDown.current = false;
    downButton.current?.focus({ preventScroll: true });
  }, [asking]);

  const close = () => {
    if (panel.current?.contains(document.activeElement)) backToDown.current = true;
    setAsking(false);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(copyTimer.current);
      Object.values(tipTimers.current).forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  const point = (id: TipId, element: HTMLElement, atOnce: boolean) => {
    const timers = tipTimers.current;
    window.clearTimeout(timers.hide);
    window.clearTimeout(timers.cool);
    setPointed({ id, x: element.offsetLeft + element.offsetWidth / 2 });
    if (atOnce) {
      window.clearTimeout(timers.warm);
      timers.warm = undefined;
      setWarm(true);
    } else if (!warm && timers.warm === undefined) {
      timers.warm = window.setTimeout(() => {
        timers.warm = undefined;
        setWarm(true);
      }, TIP_DELAY);
    }
  };

  const unpoint = () => {
    const timers = tipTimers.current;
    window.clearTimeout(timers.hide);
    timers.hide = window.setTimeout(() => {
      window.clearTimeout(timers.warm);
      timers.warm = undefined;
      setPointed(null);
      timers.cool = window.setTimeout(() => setWarm(false), TIP_COOL);
    }, TIP_GRACE);
  };

  /** What a button needs to have its name shown: the pointer waits first, the keyboard does not, a finger gets none. */
  const tipOn = (id: TipId) => ({
    onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== 'touch') point(id, event.currentTarget, false);
    },
    onPointerLeave: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== 'touch') unpoint();
    },
    onFocus: (event: FocusEvent<HTMLButtonElement>) => {
      if (event.currentTarget.matches(':focus-visible')) point(id, event.currentTarget, true);
    },
    onBlur: unpoint,
  });

  /** One thumb at a time says what it did, for a moment. Then its name stays away until it is pointed at anew. */
  const say = (id: Thumb) => {
    window.clearTimeout(timer.current);
    const thumb = (id === 'up' ? upButton : downButton).current;
    if (!thumb) return;
    setSaid({ id, x: thumb.offsetLeft + thumb.offsetWidth / 2 });
    timer.current = window.setTimeout(() => {
      setSaid(null);
      setPointed((on) => (on?.id === id ? null : on));
    }, SAY_MS);
  };

  /** The icon turns into a check for a moment. Nothing changes when the copy fails. */
  const copy = (event: MouseEvent) =>
    pressCopy(event, () => {
      if (copied) return;
      const show = (worked: boolean) => {
        if (!worked) return;
        window.clearTimeout(copyTimer.current);
        setCopied(true);
        copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
      };
      if (!onCopy) return copyText(text ?? '').then(show);
      onCopy();
      show(true);
    });

  const choose = (next: Thumb) => {
    const result = now === next ? null : next;
    if (vote === undefined) setOwnVotes((votes) => ({ ...votes, [version]: result }));
    onVote?.(result);
    // A thumbs down asks why, right under the row. Anything else closes the question, and what was being written in
    // it waits there for the next time it opens.
    setAsking(result === 'down');
    if (!note.trim()) setWriting(false);
    if (result === 'up') say('up');
    else {
      window.clearTimeout(timer.current);
      setSaid(null);
    }
  };

  const give = (reason: string) => {
    onReason?.(reason);
    close();
    setWriting(false);
    setNote('');
    say('down');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const reason = note.trim();
    if (reason) pressReason(null, () => give(reason));
  };

  const step = (by: number) => onVersion?.(((version - 1 + by + versions) % versions) + 1);

  // A thumb with its question open needs no name over it.
  const names: Record<TipId, string | undefined> = {
    copy: copied ? words.copied : words.copy,
    retry: words.retry,
    up: words.up,
    down: asking ? undefined : words.down,
    earlier: words.earlier,
    later: words.later,
  };
  const name = warm && pointed ? names[pointed.id] : undefined;
  // One label serves the row: the thanks of the thumb just pressed, until the pointer asks for another name.
  const thanks = said && (!name || pointed?.id === said.id) ? said : null;
  const tip = thanks ? (thanks.id === 'up' ? words.thanks : words.noted) : name;
  const tipX = (thanks ?? pointed)?.x ?? 0;

  return (
    <div className="aa" data-still={still} onKeyDown={holdOnce}>
      <div className="aa-row" role="toolbar" aria-label={words.label}>
        <button
          type="button"
          className="aa-btn"
          {...tipOn('copy')}
          aria-label={copied ? words.copied : words.copy}
          onClick={copy}
        >
          <span className="aa-icon">
            <IconSwap swapKey={copied}>{copied ? <Check className="aa-copied" /> : <Copy />}</IconSwap>
          </span>
        </button>
        <span className="aa-sr" role="status">
          {copied ? words.copied : ''}
        </span>

        {onRetry && (
          <button
            type="button"
            className="aa-btn aa-retry"
            aria-label={words.retry}
            onClick={(event) => pressRetry(event, () => onRetry?.())}
            {...tipOn('retry')}
          >
            <span className="aa-icon">
              <RotateCw />
            </span>
          </button>
        )}

        <button
          type="button"
          ref={upButton}
          className="aa-btn"
          {...tipOn('up')}
          aria-label={words.up}
          aria-pressed={now === 'up'}
          onClick={(event) => pressThumb(event, () => choose('up'))}
        >
          <span className="aa-icon">
            <ThumbsUp />
          </span>
        </button>

        <button
          type="button"
          ref={downButton}
          className="aa-btn"
          {...tipOn('down')}
          aria-label={words.down}
          aria-pressed={now === 'down'}
          aria-expanded={asking}
          aria-controls={panelId}
          onClick={(event) => pressThumb(event, () => choose('down'))}
        >
          <span className="aa-icon">
            <ThumbsDown />
          </span>
        </button>

        {versions > 1 && (
          <span className="aa-pager">
            <button
              type="button"
              className="aa-btn"
              aria-label={words.earlier}
              onClick={() => step(-1)}
              {...tipOn('earlier')}
            >
              <span className="aa-icon">
                <ChevronLeft />
              </span>
            </button>
            <span className="aa-count">{words.count(version, versions)}</span>
            <button
              type="button"
              className="aa-btn"
              aria-label={words.later}
              onClick={() => step(1)}
              {...tipOn('later')}
            >
              <span className="aa-icon">
                <ChevronRight />
              </span>
            </button>
          </span>
        )}

        {/*
          One label for the whole row. It rises in over the first button, then glides to whichever comes next. A thumb
          says its thanks in it too, so the word takes no room and no button moves.
        */}
        {tip && (
          <span className="aa-tip" data-said={thanks !== null} style={{ translate: `${tipX}px 0` }} aria-hidden>
            {tip}
          </span>
        )}
      </div>

      {/* Why it was bad, asked in place: no pop-up, one press answers, and it can be left alone. */}
      <div className="aa-fold" data-open={asking}>
        <div className="aa-fold-in" inert={!asking}>
          <div ref={panel} id={panelId} className="aa-panel">
            <div className="aa-panel-head">
              <span>{words.ask}</span>
              <button type="button" className="aa-x" aria-label={words.close} data-tip={words.close} onClick={close}>
                <X />
              </button>
            </div>
            {writing ? (
              <form className="aa-write" onSubmit={submit}>
                <input
                  className="aa-input"
                  value={note}
                  placeholder={words.placeholder}
                  aria-label={words.other}
                  autoFocus
                  onChange={(event) => setNote(event.target.value)}
                  onKeyDown={(event) => {
                    // Enter that picks a word in Japanese, Chinese or Korean, or one held down, does not send.
                    if (event.key === 'Enter' && (composing(event) || event.repeat)) event.preventDefault();
                  }}
                />
                <button
                  type="submit"
                  className="aa-send"
                  data-ready={note.trim().length > 0}
                  aria-label={words.send}
                  data-tip={words.send}
                >
                  <ArrowUp />
                </button>
              </form>
            ) : (
              <div className="aa-chips">
                {reasons.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className="aa-chip"
                    onClick={(event) => pressReason(event, () => give(reason))}
                  >
                    {reason}
                  </button>
                ))}
                <button type="button" className="aa-chip" onClick={() => setWriting(true)}>
                  {words.other}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
