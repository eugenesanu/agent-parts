'use client';

import { useId, useLayoutEffect, useRef } from 'react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './named-reviewer.css';

export type ReviewState = 'open' | 'signed';

export interface Reviewer {
  id: string;
  name: string;
  /** What they are, for example "Finance lead". */
  role?: string;
  /** Why they cannot take it now, for example "Away until Monday". Such a person cannot be picked. */
  away?: string;
}

export interface NamedReviewerProps {
  /** What is being signed off, for example "Q4 supplier payments". */
  title: string;
  detail?: string;
  /** The one person whose call it is. */
  owner: Reviewer;
  /** Since when it is theirs, for example "14:02". */
  since?: string;
  /** True when the person looking is the owner: only then are there keys. */
  mine: boolean;
  /** Who it can be passed to. With nobody, there is no key to pass it on. */
  people?: Reviewer[];
  /** True while the list of people is open. */
  picking?: boolean;
  onPicking?: (open: boolean) => void;
  state: ReviewState;
  /** What a signature sets off, said to the owner: "Payments go out at 18:00 once you sign." */
  stake?: string;
  /** Said to someone who is not the owner: "You passed this on at 14:09." */
  note?: string;
  /** What came of it once signed: "Payments go out at 18:00." */
  outcome?: string;
  /** When it was signed, for example "14:16". */
  signedAt?: string;
  /**
   * Called once: more presses, on any key of the card, are ignored until `state` or the owner changes or the promise
   * it returns settles. Return the request's promise, so a failed one can be pressed again. So do the two below.
   */
  onSign?: () => void | Promise<unknown>;
  onPass?: (id: string) => void | Promise<unknown>;
  /** Hand it in when the person looking passed it on and may still take it back. */
  onTakeBack?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  mine: 'Yours to sign',
  waiting: 'Waiting',
  done: 'Done',
  reviewer: 'Reviewer',
  since: (time: string) => `Reviewer since ${time}`,
  signedAt: (time: string) => (time ? `Signed ${time}` : 'Signed'),
  sign: (name: string) => `Sign off as ${name}`,
  pass: 'Pass on',
  passTo: 'Pass to',
  keep: 'Keep it',
  takeBack: 'Take it back',
  /** The letters in a person's disc: the first of the first name and of the last. */
  initials: (name: string) => {
    const parts = name.split(/\s+/).filter(Boolean);
    return [parts[0], parts.length > 1 ? parts[parts.length - 1] : '']
      .map((part) => part?.[0] ?? '')
      .join('')
      .toUpperCase();
  },
  /** Read once by screen readers when it changes hands or is signed. */
  nowWith: (name: string) => `${name} is the reviewer now.`,
  signedBy: (name: string, time: string) => `Signed off by ${name}${time ? ` at ${time}` : ''}.`,
};

const NOBODY: Reviewer[] = [];

/**
 * A sign-off that belongs to one person by name. The card says who, since when, and what their signature sets off;
 * their name is on the key. Passing it on moves it to one other person, so there is never a second reviewer. The
 * people open under the keys, which stay where they are, so a second press on one never lands on a person.
 */
export function NamedReviewer({
  title,
  detail,
  owner,
  since = '',
  mine,
  people = NOBODY,
  picking = false,
  onPicking,
  state,
  stake = '',
  note = '',
  outcome = '',
  signedAt = '',
  onSign,
  onPass,
  onTakeBack,
  still = false,
  words: ownWords,
}: NamedReviewerProps) {
  const words = { ...WORDS, ...ownWords };
  const labelId = useId();
  const listId = useId();
  const signed = state === 'signed';
  // Only the owner acts, and only until it is signed.
  const acting = mine && !signed;
  const choosing = acting && picking && people.length > 0;
  const canTakeBack = !mine && !signed && Boolean(onTakeBack);
  const line = signed ? outcome : mine ? stake : note;
  const passWord = choosing ? words.keep : words.pass;
  const pillWord = signed ? words.done : mine ? words.mine : words.waiting;

  const keys = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const passKey = useRef<HTMLButtonElement>(null);
  const signKey = useRef<HTMLButtonElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Set by a press on "Take it back": that key is gone a moment later, and the keyboard goes to the key to sign.
  const tookBack = useRef(false);

  // The list opens and closes under the keys, and both go once it is passed on or signed. The keyboard goes into the
  // list, back to the key that opened it, or to the pill.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    const inKeys = keys.current?.contains(focused);
    const inList = list.current?.contains(focused);
    if (!acting) {
      if (inKeys || inList) pill.current?.focus({ preventScroll: true });
    } else if (tookBack.current && focused === document.body) {
      signKey.current?.focus({ preventScroll: true });
    } else if (choosing && inKeys) {
      list.current
        ?.querySelector<HTMLButtonElement>('button:not([aria-disabled="true"])')
        ?.focus({ preventScroll: true });
    } else if (!choosing && inList) {
      passKey.current?.focus({ preventScroll: true });
    }
    tookBack.current = false;
  }, [acting, choosing]);

  // One guard for the card: a press that opens the list, takes it back or signs changes every key in it.
  const press = usePress([owner.id, acting, choosing].join('\n'));

  return (
    <div
      className="nr"
      data-state={state}
      data-still={still}
      onKeyDown={(event) => {
        holdOnce(event);
        if (event.key !== 'Escape' || !choosing) return;
        event.stopPropagation();
        onPicking?.(false);
      }}
    >
      <div className="nr-head">
        <div>
          <div className="nr-title">{title}</div>
          {detail && <div className="nr-detail">{detail}</div>}
        </div>
        <span ref={pill} className="nr-pill" data-tone={signed ? 'done' : undefined} tabIndex={-1}>
          <span key={pillWord} className="nr-swap">
            {pillWord}
          </span>
        </span>
      </div>

      {/* The one person. Signed, this row is the record: who, what they are, and when. */}
      <div className="nr-owner">
        <span key={owner.id} className="nr-swap nr-who">
          <span className="nr-disc" aria-hidden>
            {words.initials(owner.name)}
          </span>
          <span className="nr-names">
            <span className="nr-name">{owner.name}</span>
            {owner.role && <span className="nr-role">{owner.role}</span>}
          </span>
        </span>
        <span
          key={signed ? 'signed' : `since-${owner.id}`}
          className="nr-swap nr-mark"
          data-tone={signed ? 'done' : undefined}
        >
          {signed && (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path className="nr-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          )}
          {signed ? words.signedAt(signedAt) : since ? words.since(since) : words.reviewer}
        </span>
      </div>

      <div className="nr-fold" data-open={acting} inert={!acting}>
        <div ref={keys} className="nr-fold-in">
          <div className="nr-actions" data-single={people.length === 0}>
            {people.length > 0 && (
              <button
                ref={passKey}
                type="button"
                className="nr-key nr-pass"
                aria-expanded={choosing}
                aria-controls={listId}
                onClick={(event) => press(event, () => onPicking?.(!choosing))}
              >
                <span key={passWord} className="nr-swap">
                  {passWord}
                </span>
                {/* Room for the other word, so the key beside it stays put. */}
                <span className="nr-room" aria-hidden>
                  {choosing ? words.pass : words.keep}
                </span>
              </button>
            )}
            {/* The name is on the key: a signature is a name, not a click. */}
            <button
              ref={signKey}
              type="button"
              className="nr-key"
              data-main="true"
              onClick={(event) => press(event, () => onSign?.())}
            >
              <span key={owner.id} className="nr-swap nr-key-words">
                {words.sign(owner.name)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Under the keys, what a signature sets off; once they are gone, what is left to say sits under the row. */}
      <div className="nr-fold" data-open={Boolean(line) || canTakeBack}>
        <div className="nr-fold-in">
          <div className="nr-line" data-stake={acting}>
            <span key={line} className="nr-swap">
              {line}
            </span>
            {canTakeBack && (
              <button
                type="button"
                className="nr-small"
                onClick={(event) =>
                  press(event, () => {
                    tookBack.current = true;
                    return onTakeBack?.();
                  })
                }
              >
                {words.takeBack}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Passing it on happens in place: the people it can go to, one press each, under everything that was there. */}
      <div id={listId} className="nr-fold" data-open={choosing} inert={!choosing}>
        <div ref={list} className="nr-fold-in">
          <div className="nr-people">
            <div id={labelId} className="nr-label">
              {words.passTo}
            </div>
            <div className="nr-list" role="group" aria-labelledby={labelId}>
              {people.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className="nr-person"
                  aria-disabled={person.away ? true : undefined}
                  onClick={(event) => {
                    if (!person.away) press(event, () => onPass?.(person.id));
                  }}
                >
                  <span className="nr-disc" data-size="small" aria-hidden>
                    {words.initials(person.name)}
                  </span>
                  <span className="nr-name">{person.name}</span>
                  <span className="nr-role">{person.away ?? person.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <span className="nr-sr" role="status">
        {signed ? words.signedBy(owner.name, signedAt) : mine ? '' : words.nowWith(owner.name)}
      </span>
    </div>
  );
}
