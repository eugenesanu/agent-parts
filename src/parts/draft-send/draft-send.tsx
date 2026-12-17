'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Square, Undo2 } from 'lucide-react';

import { composing, CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './draft-send.css';

/** The email as it stands on the card, with every change the person made. */
export interface DraftSendEmail {
  subject: string;
  body: string;
  /** Which version the words come from, counted from 1. */
  version: number;
}

/** Where the email stands. `sending` while the app hands it over, `sent` while it can still be undone. */
export type DraftSendState = 'draft' | 'sending' | 'sent' | 'done';

export interface DraftRecipient {
  name: string;
  address: string;
}

export interface DraftTweak {
  id: string;
  /** The chip, for example "Shorter". */
  label: string;
  /** What the row says while the rewrite arrives, for example "Making it shorter". */
  working: string;
}

export interface DraftSendProps {
  to: DraftRecipient;
  subject: string;
  /** Give it to keep the subject yourself. Without it the part keeps the person's changes. */
  onSubjectChange?: (subject: string) => void;
  /** Every version of the email's words, oldest first. While `rewriting` is set, the newest is still arriving. */
  versions: string[];
  /** Which version is shown, counted from 1. Leave out to let the part keep it: a new version is then shown at once. */
  version?: number;
  onVersion?: (version: number) => void;
  /**
   * The person changed the words of a version. Without it the part keeps their changes, and drops them when `to`
   * changes. For the next email to the same person, give the card a new `key`.
   */
  onBodyChange?: (version: number, body: string) => void;
  /** The quick rewrites offered under the words. */
  tweaks?: DraftTweak[];
  /** Add a new version at the end, show it, and set `rewriting` while its words arrive. */
  onTweak?: (id: string) => void;
  /** The tweak whose rewrite is arriving into the newest version. */
  rewriting?: string | null;
  onStop?: () => void;
  state: DraftSendState;
  /**
   * Called with the email to send, word for word as it stands on the card: send these words, not the ones you passed in.
   * There is nothing to check: the part has already made sure there are words and no rewrite is running. Return the
   * request and Send takes no second press until it has settled.
   */
  onSend?: (email: DraftSendEmail) => void | Promise<unknown>;
  /** Return the request and Undo takes no second press until it has settled. */
  onUndo?: () => void | Promise<unknown>;
  /** The undo window ran out: the email has gone for good. */
  onKeep?: () => void;
  /** Give it to do the copying yourself. */
  onCopy?: (text: string) => void;
  /** When it went, as the app formats it, for example "14:02". */
  sentAt?: string;
  /** Length of the undo window. */
  seconds?: number;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** Seconds left to undo, in a still picture. */
  stillAt?: number;
  /** Whether the words start open for typing, for a picture. */
  defaultEditing?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  to: 'To',
  subject: 'Subject',
  body: 'Email text',
  tweaks: [
    { id: 'shorter', label: 'Shorter', working: 'Making it shorter' },
    { id: 'warmer', label: 'Warmer', working: 'Making it warmer' },
    { id: 'formal', label: 'More formal', working: 'Making it more formal' },
  ] as DraftTweak[],
  stop: 'Stop',
  copy: 'Copy',
  copied: 'Copied',
  send: 'Send',
  sending: 'Sending…',
  undo: 'Undo',
  view: 'View',
  hide: 'Hide',
  empty: 'Write something first',
  busy: 'Still writing: wait, or stop it',
  earlier: 'Earlier version',
  later: 'Later version',
  first: 'No earlier version',
  last: 'No later version',
  of: 'of',
  /** The counter between the chevrons: "2 of 3". */
  counter: (version: ReactNode, versions: ReactNode, of: string): ReactNode => (
    <>
      {version} {of} {versions}
    </>
  ),
  version: (version: number, versions: number) => `Version ${version} of ${versions}`,
  sentTo: (name: string) => `Sent to ${name}`,
  /** Read once by screen readers when the window opens, in place of a ticking clock. */
  window: (seconds: number) => `Undo available for ${seconds} seconds`,
  undone: 'Not sent. The draft is back',
};

/** How long the check stands in for the copy icon, in ms. */
const COPIED_MS = 1500;
const TICK_MS = 50;
/** How long the email takes to fold away, in ms. */
const GLIDE_MS = 320;
/** How long the key takes to its new size when it turns from Send into Undo, in ms. */
const TURN_MS = 440;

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

/** A number that changes: only it moves, in from below going up and from above going down. The first draw stays put. */
function Roll({ value }: { value: number }) {
  const [roll, setRoll] = useState({ value, gone: null as number | null, way: 1, turn: 0 });
  if (roll.value !== value) {
    setRoll({ value, gone: roll.value, way: value > roll.value ? 1 : -1, turn: roll.turn + 1 });
  }
  return (
    <span className="ds-roll" style={{ '--ds-way': roll.way } as CSSProperties}>
      {roll.gone !== null && (
        <span
          key={`gone-${roll.turn}`}
          className="ds-roll-gone"
          onAnimationEnd={() => setRoll((now) => ({ ...now, gone: null }))}
        >
          {roll.gone}
        </span>
      )}
      <span key={roll.turn} className={roll.turn > 0 ? 'ds-roll-now' : undefined}>
        {value}
      </span>
    </span>
  );
}

const fill = (index: number) => ({ '--ds-i': index }) as CSSProperties;

export function DraftSend({
  to,
  subject,
  onSubjectChange,
  versions,
  version,
  onVersion,
  onBodyChange,
  tweaks,
  onTweak,
  rewriting = null,
  onStop,
  state,
  onSend,
  onUndo,
  onKeep,
  onCopy,
  sentAt,
  seconds = 5,
  still = false,
  stillAt,
  defaultEditing = false,
  words: ownWords,
}: DraftSendProps) {
  const words = { ...WORDS, ...ownWords };
  const tweakList = tweaks ?? words.tweaks;
  const count = Math.max(versions.length, 1);

  const [own, setOwn] = useState(count);
  // Left to itself, the part shows each new version as it arrives.
  const [seen, setSeen] = useState(count);
  if (seen !== count) {
    setSeen(count);
    if (count > seen) setOwn(count);
  }
  const shown = Math.min(Math.max(version ?? own, 1), count);

  const [edits, setEdits] = useState<Record<number, string>>({});
  const [ownSubject, setOwnSubject] = useState(subject);
  // A new email starts from its own words, not the changes made to the last one.
  const email = onSubjectChange ? to.address : `${to.address}\n${subject}`;
  const [lastEmail, setLastEmail] = useState(email);
  if (lastEmail !== email) {
    setLastEmail(email);
    setEdits({});
    setOwnSubject(subject);
  }
  const bodyOf = (at: number) => (onBodyChange ? undefined : edits[at]) ?? versions[at - 1] ?? '';
  const text = bodyOf(shown);
  const subjectShown = onSubjectChange ? subject : ownSubject;

  const drafting = state === 'draft';
  // The shown version is the one still arriving: it cannot be typed into, and the email cannot go yet.
  const writing = Boolean(rewriting) && shown === count;
  const canEdit = drafting && !writing;
  const working = tweakList.find((tweak) => tweak.id === rewriting)?.working ?? '';

  const [editing, setEditing] = useState(defaultEditing);
  const [say, setSay] = useState<'empty' | 'busy' | null>(null);
  // The last thing said stays in the fold while its room closes.
  const [lastSay, setLastSay] = useState<'empty' | 'busy'>('empty');
  const [copied, setCopied] = useState(false);
  const [viewing, setViewing] = useState(false);
  // What the key said before it turned: the old words fade under the new ones.
  const [gone, setGone] = useState<DraftSendState | null>(null);
  const [arrival, setArrival] = useState<'swap' | undefined>(undefined);

  // What the shown version said before a rewrite began: it fades and keeps its room until the new words are out.
  const [kept, setKept] = useState({ writing, text });
  if (kept.writing !== writing) setKept({ writing, text: writing ? kept.text : text });
  else if (!writing && kept.text !== text) setKept({ writing, text });
  const ghost = writing ? kept.text : null;

  // One line for screen readers, said once on each change.
  const [said, setSaid] = useState('');
  const place = `${shown}/${count}`;
  const [lastPlace, setLastPlace] = useState(place);
  const [lastRewriting, setLastRewriting] = useState(rewriting);
  const [lastState, setLastState] = useState(state);
  if (lastPlace !== place) {
    setLastPlace(place);
    setSaid(words.version(shown, count));
  }
  if (lastRewriting !== rewriting) {
    setLastRewriting(rewriting);
    setSaid(rewriting ? working : words.version(shown, count));
    if (!rewriting && say === 'busy') setSay(null);
  }
  if (lastState !== state) {
    setLastState(state);
    setGone(still ? null : lastState);
    setSay(null);
    if (state !== 'done') setViewing(false);
    if (state === 'sending') setSaid(words.sending);
    else if (state === 'sent') setSaid(`${words.sentTo(to.name)}. ${words.window(seconds)}`);
    else if (state === 'draft' && (lastState === 'sent' || lastState === 'sending')) setSaid(words.undone);
  }

  // The undo window: its clock stops while the pointer or the keyboard is on the card.
  const full = seconds * 1000;
  const [left, setLeft] = useState(still && stillAt !== undefined ? stillAt * 1000 : full);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const counting = state === 'sent';
  // Each window opens full. Set during render, not in an effect: the run-out check below must never see the last
  // window's 0.
  const live = counting && !still;
  const [opened, setOpened] = useState({ live, full });
  if (opened.live !== live || opened.full !== full) {
    setOpened({ live, full });
    if (live) setLeft(full);
  }
  const keep = useRef(onKeep);
  useLayoutEffect(() => {
    keep.current = onKeep;
  });

  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // One button all along: Send, Sending…, Undo, then View.
  const turnKey = useRef<HTMLButtonElement>(null);
  const stopKey = useRef<HTMLButtonElement>(null);
  const firstChip = useRef<HTMLButtonElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  // What held focus, and in which part of the card, kept when the control is taken out from under it.
  const held = useRef<{ el: HTMLElement; zone: string } | null>(null);
  // The key's size as last painted, also halfway through a turn, so the next turn starts from what is on screen.
  const keySize = useRef<{ width: number; height: number } | null>(null);
  const keyLook = useRef({ state, viewing });
  const turning = useRef<Animation | null>(null);
  // Whether a person sent it, and not a script: only then may the page be moved.
  const byHand = useRef(false);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  useLayoutEffect(() => {
    if (defaultEditing && !still && field.current) {
      const box = field.current;
      box.focus({ preventScroll: true });
      box.setSelectionRange(box.value.length, box.value.length);
    }
    // Only for the first draw: a picture or a stage that opens on the words being typed into.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const paused = hovered || focused;
  useEffect(() => {
    if (!counting || paused || still) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const step = now - last;
      last = now;
      setLeft((value) => Math.max(0, value - step));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [counting, paused, still]);

  useEffect(() => {
    if (counting && !still && left <= 0) keep.current?.();
  }, [counting, still, left]);

  useLayoutEffect(() => {
    const key = turnKey.current;
    if (!key || still) return;
    const watch = new ResizeObserver(() => {
      keySize.current = { width: key.offsetWidth, height: key.offsetHeight };
    });
    watch.observe(key, { box: 'border-box' });
    return () => {
      watch.disconnect();
      turning.current?.cancel();
    };
  }, [still]);

  // One key turns into the next thing it can do. CSS gives it its place and size in each state; this only carries it
  // from the size it had to the one it has. Its margin makes up the difference, so the line beside it never reflows.
  useLayoutEffect(() => {
    const key = turnKey.current;
    const was = keyLook.current;
    if (was.state === state && was.viewing === viewing) return;
    keyLook.current = { state, viewing };
    const from = keySize.current;
    turning.current?.cancel();
    if (!key || !from || still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = { width: key.offsetWidth, height: key.offsetHeight };
    if (Math.abs(to.width - from.width) < 1 && to.height === from.height) return;
    turning.current = key.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px`, marginInlineStart: `${to.width - from.width}px` },
        { width: `${to.width}px`, height: `${to.height}px`, marginInlineStart: '0px' },
      ],
      { duration: TURN_MS, easing: getComputedStyle(key).getPropertyValue('--ds-drawer').trim() || 'ease-out' },
    );
  }, [state, viewing, still]);

  // On a small screen the top of a long email can be scrolled away, and the row it folds into with it. Undo is there
  // for seconds only, so once the fold has closed it is brought back on screen. Where it shows already, nothing moves.
  useEffect(() => {
    if (state !== 'sent' || !byHand.current) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(
      () => turnKey.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }),
      GLIDE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [state]);

  // A control that leaves takes focus with it only to the next thing on the card, never to the page.
  useLayoutEffect(() => {
    const card = root.current;
    const was = held.current;
    if (!card || still || !was) return;
    if (was.el.isConnected && was.el.closest('[inert]') === null) return;
    const active = document.activeElement;
    // Focus the person has already taken elsewhere stays there.
    if (active && active !== document.body && !card.contains(active)) return;
    const target =
      state !== 'draft'
        ? turnKey.current
        : rewriting
          ? stopKey.current
          : was.zone === 'tools'
            ? firstChip.current
            : field.current;
    target?.focus({ preventScroll: true });
    if (target === field.current && field.current) {
      field.current.setSelectionRange(field.current.value.length, field.current.value.length);
    }
  }, [state, rewriting, still]);

  const sayIt = (what: 'empty' | 'busy') => {
    setSay(what);
    setLastSay(what);
    setSaid(words[what]);
  };

  const send = (trusted: boolean) => {
    if (rewriting) {
      sayIt('busy');
      stopKey.current?.focus({ preventScroll: true });
      return;
    }
    if (!text.trim()) {
      sayIt('empty');
      field.current?.focus({ preventScroll: true });
      return;
    }
    setSay(null);
    byHand.current = trusted;
    return onSend?.({ subject: subjectShown, body: text, version: shown });
  };

  // Undo lands where Send was, and Send where Undo was. The second click of a double click must not take back what the
  // first one did, or send the email again.
  const pressTurn = usePress(state);
  // Stop stands where a tweak stood: a double click must not start a rewrite and stop it, or stop one and start another.
  const pressTools = usePress(rewriting);

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    pressTurn(event, () => {
      if (state === 'draft') return send(event.isTrusted);
      if (state === 'sent') return onUndo?.();
      if (state === 'done') setViewing((now) => !now);
    });
  };

  const go = (target: number) => {
    if (target < 1 || target > count || target === shown) return;
    setArrival('swap');
    if (version === undefined) setOwn(target);
    onVersion?.(target);
  };

  const change = (body: string) => {
    if (onBodyChange) onBodyChange(shown, body);
    else setEdits((now) => ({ ...now, [shown]: body }));
    if (say === 'empty' && body.trim()) setSay(null);
  };

  const copy = () => {
    if (copied) return;
    const show = (worked: boolean) => {
      if (!worked) return;
      setCopied(true);
      setSaid(words.copied);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    };
    if (onCopy) {
      onCopy(text);
      show(true);
    } else {
      copyText(text).then(show);
    }
  };

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !composing(event)) {
      event.preventDefault();
      if (!event.repeat) pressTurn(null, () => send(event.isTrusted));
    }
  };

  const onSwitchKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(shown + (event.key === 'ArrowLeft' ? -1 : 1));
  };

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const zone = event.target.closest('[data-zone]')?.getAttribute('data-zone') ?? 'other';
    held.current = { el: event.target, zone };
    setFocused(event.target.matches(':focus-visible'));
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setFocused(false);
    // A control taken away or folded shut loses focus too: that is not the person leaving the card.
    if (event.target.isConnected && event.target.closest('[inert]') === null) held.current = null;
  };

  const view =
    state === 'draft' ? (rewriting ? 'rewriting' : editing && canEdit ? 'editing' : 'draft') : (state as string);
  const atFirst = shown === 1;
  const atLast = shown === count;
  // Gone, the card is one small row: the email folds away at once, and Undo brings it back.
  const away = state === 'sent' || state === 'done';
  const showing = state === 'done' && viewing;

  const who = (
    <span className="ds-who">
      <span className="ds-name">{to.name}</span>
      <span className="ds-address">{to.address}</span>
    </span>
  );

  const keyWords = (at: DraftSendState) => {
    if (at === 'draft') return words.send;
    if (at === 'sending') return words.sending;
    if (at === 'sent') {
      return (
        <>
          <Undo2 aria-hidden />
          {words.undo}
        </>
      );
    }
    return (
      <>
        {viewing ? words.hide : words.view}
        <ChevronDown className="ds-chevron" aria-hidden />
      </>
    );
  };

  return (
    <div
      ref={root}
      className="ds"
      data-state={view}
      data-still={still}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={holdOnce}
    >
      {/* Its corner glows while the email waits for Send. Sent, one wave of colour rises from where Send was. */}
      <CornerGlow on={state === 'draft'} />
      <span className="kit-light" data-on={state === 'sent'} aria-hidden />

      <div className="ds-fold" data-open={!away} inert={away}>
        <div className="ds-fold-in" data-wide="true">
          <div className="ds-row ds-fill" style={fill(0)}>
            <span className="ds-label">{words.to}</span>
            {who}
          </div>
          <SubjectRow
            label={words.subject}
            value={subjectShown}
            editable={drafting}
            onChange={(value) => (onSubjectChange ? onSubjectChange(value) : setOwnSubject(value))}
          />
          <div className="ds-rule ds-fill" style={fill(1)} />

          <div className="ds-body ds-fill" style={fill(2)} aria-busy={writing || undefined} data-zone="body">
            <div
              className="ds-page"
              data-edit={canEdit}
              data-editing={canEdit && editing}
              onClick={(event) => {
                if (event.target === event.currentTarget) field.current?.focus();
              }}
            >
              {/*
                Every version's words stand unseen in the same cell: the box is as tall as the tallest, so Send and the
                chevrons stay where they are when a rewrite ends or a version is stepped to.
              */}
              {Array.from({ length: count }, (_, index) => (
                <span key={`size-${index}`} className="ds-size" aria-hidden>
                  {`${bodyOf(index + 1)} `}
                </span>
              ))}
              {canEdit ? (
                <textarea
                  key={shown}
                  ref={field}
                  className="ds-field ds-text"
                  data-arrival={arrival}
                  value={text}
                  rows={1}
                  aria-label={words.body}
                  aria-invalid={say === 'empty' || undefined}
                  onChange={(event) => change(event.target.value)}
                  onKeyDown={onFieldKey}
                  onFocus={() => setEditing(true)}
                  onBlur={() => setEditing(false)}
                />
              ) : (
                <>
                  {ghost !== null && (
                    <div className="ds-ghost" aria-hidden>
                      {ghost}
                    </div>
                  )}
                  <div key={shown} className="ds-text" data-arrival={arrival}>
                    {text}
                    {writing && <span className="ds-caret" aria-hidden />}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="ds-fold" data-open={drafting} inert={!drafting}>
            <div className="ds-fold-in">
              <div className="ds-tools ds-fill" style={fill(3)} data-zone="tools">
                {/*
                  While a rewrite runs, the tweaks stay unseen under it and keep their room: on a narrow card the
                  versions do not move up a line, and Send with them, when it starts or ends.
                */}
                <div className="ds-mode">
                  {rewriting ? (
                    <>
                      <div key="hold" className="ds-tweaks ds-hold" aria-hidden>
                        {tweakList.map((tweak) => (
                          <span key={tweak.id} className="ds-chip">
                            {tweak.label}
                          </span>
                        ))}
                      </div>
                      <div key="busy" className="ds-busy">
                        <Shimmer className="ds-working">{working}</Shimmer>
                        <button
                          ref={stopKey}
                          type="button"
                          className="ds-key ds-stop"
                          data-size="small"
                          onClick={(event) => pressTools(event, () => onStop?.())}
                        >
                          <Square aria-hidden />
                          {words.stop}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div key="tweaks" className="ds-tweaks">
                      {tweakList.map((tweak, index) => (
                        <button
                          key={tweak.id}
                          ref={index === 0 ? firstChip : undefined}
                          type="button"
                          className="ds-chip"
                          onClick={(event) =>
                            pressTools(event, () => {
                              setSay(null);
                              onTweak?.(tweak.id);
                            })
                          }
                        >
                          {tweak.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {count > 1 && (
                  <span
                    className="ds-switch"
                    role="group"
                    aria-label={words.version(shown, count)}
                    onKeyDown={onSwitchKey}
                  >
                    {/* A chevron with nowhere to go stays in its place, dimmed on purpose, and its name says why. */}
                    <button
                      type="button"
                      className="ds-icon"
                      data-step="-1"
                      aria-label={atFirst ? words.first : words.earlier}
                      data-tip={atFirst ? words.first : words.earlier}
                      aria-disabled={atFirst || undefined}
                      onClick={() => go(shown - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    <span className="ds-count" aria-hidden>
                      {words.counter(<Roll value={shown} />, <Roll value={count} />, words.of)}
                    </span>
                    <button
                      type="button"
                      className="ds-icon"
                      data-step="1"
                      aria-label={atLast ? words.last : words.later}
                      data-tip={atLast ? words.last : words.later}
                      aria-disabled={atLast || undefined}
                      onClick={() => go(shown + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="ds-gap" />
        </div>
      </div>

      <div className="ds-foot ds-fill" style={fill(4)} data-alone={!drafting} data-away={away}>
        <div className="ds-copy" data-on={drafting} inert={!drafting}>
          <button type="button" className="ds-key" data-copied={copied} onClick={copy}>
            {/* Both faces share one spot: the icon and the words change together, and the key keeps its width. */}
            <span className="ds-faces">
              <span className="ds-face" data-on={!copied} aria-hidden={copied || undefined}>
                <Copy aria-hidden />
                {words.copy}
              </span>
              <span className="ds-face ds-done" data-on={copied} aria-hidden={!copied || undefined}>
                <Check aria-hidden />
                {words.copied}
              </span>
            </span>
          </button>
        </div>

        <div className="ds-line" data-on={away} data-counting={counting} inert={!away}>
          <svg className="ds-mark" viewBox="0 0 16 16" aria-hidden>
            <path className="ds-check" d="M3.6 8.3l2.7 2.7 5.6-5.9" />
          </svg>
          <div className="ds-said">
            <span className="ds-said-words">{words.sentTo(to.name)}</span>
            {state === 'done' && sentAt && <span className="ds-when">{sentAt}</span>}
          </div>
          {/* The time left to undo, under the words. */}
          <div className="ds-clock" aria-hidden>
            <span style={{ '--ds-left': Math.max(0, Math.min(1, left / full)) } as CSSProperties} />
          </div>
        </div>

        {/* One key all along. Pressed, Send stretches over Copy's place and says the email is going, still white: it is
            not switched off. Once the email has gone it draws back into a small Undo, and at the end into View. */}
        <button
          ref={turnKey}
          type="button"
          className="ds-key ds-turn"
          data-main={!away || undefined}
          data-size={away ? 'small' : undefined}
          aria-busy={state === 'sending' || undefined}
          aria-expanded={state === 'done' ? viewing : undefined}
          onClick={press}
        >
          {gone !== null && (
            <span
              key={`gone-${gone}`}
              className="ds-turn-gone"
              data-main={gone === 'draft' || gone === 'sending'}
              aria-hidden
              onAnimationEnd={() => setGone(null)}
            >
              {keyWords(gone)}
            </span>
          )}
          <span key={state} className="ds-swap">
            {keyWords(state)}
          </span>
        </button>
      </div>

      {/* What is missing before a send is said under the keys, so neither Send nor Stop moves when it opens. */}
      <div className="ds-fold" data-open={say !== null}>
        <div className="ds-fold-in">
          <div className="ds-say">{words[lastSay]}</div>
        </div>
      </div>

      {/* Once gone, the email opens under the line that says so. */}
      <div className="ds-fold" data-open={showing} inert={!showing}>
        <div className="ds-fold-in" data-wide="true">
          <div className="ds-view">
            <div className="ds-row">
              <span className="ds-label">{words.to}</span>
              {who}
            </div>
            <div className="ds-row">
              <span className="ds-label">{words.subject}</span>
              <span className="ds-subject-text">{subjectShown}</span>
            </div>
            <div className="ds-rule" />
            <div className="ds-body">
              <div className="ds-page">
                <div className="ds-text">{text}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <span className="ds-sr" role="status">
        {said}
      </span>
    </div>
  );
}

/** The subject: plain words at rest, a sunk box under the pointer and while typing. */
function SubjectRow({
  label,
  value,
  editable,
  onChange,
}: {
  label: string;
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="ds-row ds-fill" style={fill(1)}>
      <label className="ds-label" htmlFor={id}>
        {label}
      </label>
      {/* One line of words that wraps where the card is narrow, so the whole subject can be read before it goes. */}
      <div className="ds-subject-box" data-value={value}>
        <textarea
          id={id}
          className="ds-subject"
          value={value}
          rows={1}
          readOnly={!editable}
          onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !composing(event)) event.preventDefault();
          }}
        />
      </div>
    </div>
  );
}
