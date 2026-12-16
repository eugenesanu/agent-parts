'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './scheduled-task.css';

/** The task's latest run: still going, done with what it made, or stopped, with why. */
export type TaskRun =
  { state: 'running' } | { state: 'ran'; when: string; result: string } | { state: 'failed'; reason: string };

/** Shown for the person to confirm, being scheduled, scheduled (on or paused), or turned down before it ever ran. */
export type TaskState = 'confirm' | 'scheduling' | 'live' | 'cancelled';

export interface ScheduledTaskProps {
  /** What the task is called: "Monday invoice summary". */
  title: string;
  /**
   * When it runs, with the time zone, as the app writes it: "Every Monday at 09:00 (your time)". Join the time zone's
   * words with a no-break space, so a narrow card wraps it whole onto the next line.
   */
  when: string;
  /** The next runs, as the app writes them: "Mon 2 Mar". The first three show. */
  next: string[];
  /** Where what it makes goes: "This chat and your email". */
  sendsTo: string;
  /** What it may read: "Billing". */
  canRead: string;
  /** A filled icon for the kind of task. */
  icon?: ReactNode;
  state: TaskState;
  /** Once scheduled: true while it runs on its clock, false while it is paused. */
  on?: boolean;
  run?: TaskRun | null;
  /** Return the request, here or from the three below, and the key takes no second press until it has settled. */
  onSchedule?: () => void | Promise<unknown>;
  onCancel?: () => void | Promise<unknown>;
  /** The switch, or Resume: true to run on the clock again, false to pause. */
  onToggle?: (on: boolean) => void | Promise<unknown>;
  /** Run now, or Run again after a failed run. */
  onRunNow?: () => void | Promise<unknown>;
  onEdit?: () => void;
  /** Opens what the last run made. */
  onView?: () => void;
  /**
   * Once scheduled, the facts fold behind a chevron after the news line's words, so the card stays small. Whether they
   * are open; leave out to let the part keep it.
   */
  details?: boolean;
  defaultDetails?: boolean;
  onDetailsChange?: (open: boolean) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  facts: 'Task',
  details: 'Details',
  hideDetails: 'Hide details',
  next: 'Next runs',
  sendsTo: 'Sends to',
  canRead: 'Can read',
  none: 'None',
  paused: 'Paused',
  /** Next runs, while paused. */
  whenResumed: 'When you resume it',
  switchName: 'Runs on schedule',
  pause: 'Pause',
  resume: 'Resume',
  cancel: 'Cancel',
  schedule: 'Schedule',
  scheduling: 'Scheduling…',
  scheduled: 'Scheduled',
  notScheduled: 'Not scheduled',
  runNow: 'Run now',
  runningKey: 'Running…',
  runAgain: 'Run again',
  edit: 'Edit',
  /** While it runs: what it is touching right now. */
  reading: (source: string) => `Reading ${source}`,
  ran: (when: string) => `Ran ${when}`,
  view: 'View',
  failed: 'Last run failed:',
  /** Read once on each change. */
  saidScheduling: (title: string) => `Scheduling ${title}.`,
  saidScheduled: (first: string) => `Scheduled. First run ${first}.`,
  saidCancelled: 'Not scheduled.',
  saidPaused: 'Paused. It won’t run until you resume it.',
  saidResumed: (first: string) => `Resumed. Next run ${first}.`,
  saidRunning: (source: string) => `Running now, reading ${source}.`,
  saidRan: (when: string, result: string) => `Ran ${when}. ${result}.`,
  saidFailed: (reason: string) => `Last run failed: ${reason}`,
};

type Words = typeof WORDS;

/** What the line under the facts says. */
type TaskEvent =
  | { kind: 'scheduled' }
  | { kind: 'paused' }
  | { kind: 'running' }
  | { kind: 'ran'; when: string; result: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'cancelled' };

const idOf = (event: TaskEvent | null) => {
  if (!event) return '';
  if (event.kind === 'ran') return `ran|${event.when}|${event.result}`;
  if (event.kind === 'failed') return `failed|${event.reason}`;
  return event.kind;
};

const fill = (index: number) => ({ '--sk-i': index }) as CSSProperties;

/**
 * A task the agent will run on a clock. It says when it runs next and what it can touch before it is scheduled; after,
 * those facts fold behind a chevron after its news line's words, and a switch in its corner pauses it in one press.
 */
export function ScheduledTask({
  title,
  when,
  next,
  sendsTo,
  canRead,
  icon,
  state,
  on = true,
  run = null,
  onSchedule,
  onCancel,
  onToggle,
  onRunNow,
  onEdit,
  onView,
  details,
  defaultDetails = false,
  onDetailsChange,
  still = false,
  words: ownWords,
}: ScheduledTaskProps) {
  const words: Words = { ...WORDS, ...ownWords };
  const live = state === 'live';
  const busy = state === 'scheduling';
  const cancelled = state === 'cancelled';
  const paused = live && !on;
  const running = live && run?.state === 'running';
  const [ownDetails, setOwnDetails] = useState(defaultDetails);
  const detailsOpen = details ?? ownDetails;
  // Before it is scheduled the facts are what the person agrees to, so they show in full. After, they wait behind the
  // chevron; turned down, they go.
  const factsOpen = state === 'confirm' || busy || (live && detailsOpen);
  const factsId = useId();
  const toggleDetails = () => {
    const next = !detailsOpen;
    if (details === undefined) setOwnDetails(next);
    onDetailsChange?.(next);
  };

  let event: TaskEvent | null = null;
  if (cancelled) event = { kind: 'cancelled' };
  else if (live && run?.state === 'running') event = { kind: 'running' };
  else if (live && run?.state === 'ran') event = { kind: 'ran', when: run.when, result: run.result };
  else if (live && run?.state === 'failed') event = { kind: 'failed', reason: run.reason };
  else if (live) event = on ? { kind: 'scheduled' } : { kind: 'paused' };

  // The line keeps its last words while it folds away, and words that change replay their arrival; the first never do.
  const [kept, setKept] = useState({ event, id: idOf(event), turn: 0 });
  if (event && idOf(event) !== kept.id) setKept({ event, id: idOf(event), turn: kept.turn + 1 });
  const shown = event ?? kept.event;

  const firstRun = paused ? words.whenResumed : cancelled ? words.none : (next[0] ?? words.none);
  const firstTurn = useTurn(firstRun);

  // The first key is always the next thing to do with the task.
  const lead = !live
    ? null
    : paused
      ? { id: 'resume', label: words.resume, main: true, press: () => onToggle?.(true) }
      : running
        ? { id: 'running', label: words.runningKey, main: false, press: () => {} }
        : run?.state === 'failed'
          ? { id: 'again', label: words.runAgain, main: true, press: () => onRunNow?.() }
          : { id: 'run', label: words.runNow, main: false, press: () => onRunNow?.() };
  const leadTurn = useTurn(lead?.id ?? '');
  // Resume turns into Run now under the pointer, so the press that trails it must not start a run. The switch shares the
  // guard: it pauses and resumes the same task, so a double click on it never pauses and resumes again. Edit comes in
  // where Schedule was, with a guard of its own: a run on its way never holds it up.
  const press = usePress(`${state}|${lead?.id}`);
  const edit = usePress(state);

  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);

  // Confirm and Schedule leave once it is scheduled or turned down: the keyboard goes to the task's name, never the page.
  const was = useRef(state);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = state;
    const card = root.current;
    if (!card || still || !(before === 'confirm' || before === 'scheduling') || !(live || cancelled)) return;
    const active = document.activeElement;
    const lost = !active || active === document.body || (card.contains(active) && active.closest('[inert]') !== null);
    if (lost) heading.current?.focus({ preventScroll: true });
  }, [state, live, cancelled, still]);

  // Said once on a change, never on the first draw.
  const change = `${state}|${on}|${idOf(event)}`;
  const [heard, setHeard] = useState({ change, state, on, line: '' });
  if (heard.change !== change) {
    let line = '';
    if (state !== heard.state) {
      if (state === 'scheduling') line = words.saidScheduling(title);
      else if (state === 'live') line = words.saidScheduled(next[0] ?? words.none);
      else if (state === 'cancelled') line = words.saidCancelled;
    } else if (on !== heard.on) line = on ? words.saidResumed(next[0] ?? words.none) : words.saidPaused;
    else if (event?.kind === 'running') line = words.saidRunning(canRead);
    else if (event?.kind === 'ran') line = words.saidRan(event.when, event.result);
    else if (event?.kind === 'failed') line = words.saidFailed(event.reason);
    setHeard({ change, state, on, line });
  }

  return (
    <div ref={root} className="sk" data-state={state} data-on={on} data-still={still} onKeyDown={holdOnce}>
      {/* Its corner glows while the task waits for Schedule. Scheduled, one wave of colour rises from where Schedule was. */}
      <CornerGlow on={state === 'confirm'} />
      <span className="kit-light" data-on={live} aria-hidden />

      <div className="sk-head sk-fill" style={fill(0)}>
        {icon && (
          <span className="sk-tile" aria-hidden>
            {icon}
          </span>
        )}
        <div ref={heading} className="sk-heading" tabIndex={-1}>
          <div className="sk-title">{title}</div>
          <div className="sk-detail">{when}</div>
        </div>
        {/* The corner keeps its room from the start; the switch takes it once the task is scheduled. */}
        <div className="sk-corner" data-shown={live} inert={!live}>
          <button
            type="button"
            className="sk-toggle"
            role="switch"
            aria-checked={on}
            aria-label={words.switchName}
            data-tip={on ? words.pause : words.resume}
            onClick={(event) => press(event, () => onToggle?.(!on))}
          >
            <span className="sk-track" aria-hidden>
              <span className="sk-knob" />
            </span>
          </button>
        </div>
      </div>

      {/* The latest news about the task. Once it is scheduled, a chevron right after its words opens the
          facts under it, and a key that goes with the news stands at the far end. */}
      <div className="sk-fold" data-open={event !== null} inert={event === null}>
        <div className="sk-fold-in">
          <div className="sk-line">
            {shown && <Event key={kept.turn} event={shown} fresh={kept.turn > 0} canRead={canRead} words={words} />}
            {live && (
              <button
                type="button"
                className="sk-more"
                aria-expanded={detailsOpen}
                aria-controls={factsId}
                aria-label={words.details}
                data-tip={detailsOpen ? words.hideDetails : words.details}
                onClick={toggleDetails}
              >
                <ChevronDown className="sk-chev" data-open={detailsOpen} aria-hidden />
              </button>
            )}
            {shown?.kind === 'ran' && (
              <button
                key={`view-${kept.turn}`}
                type="button"
                className="sk-key sk-view"
                data-size="small"
                data-new={kept.turn > 0}
                onClick={onView}
              >
                {words.view}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="sk-fold" data-open={factsOpen} inert={!factsOpen}>
        <div className="sk-fold-in">
          <dl id={factsId} className="sk-facts" aria-label={words.facts}>
            <div className="sk-fact sk-fill" style={fill(1)}>
              <dt className="sk-label">{words.next}</dt>
              <dd className="sk-value">
                <span key={firstTurn} className={firstTurn ? 'sk-swap' : undefined}>
                  {firstRun}
                </span>
                <span className="sk-later" data-open={!paused && !cancelled}>
                  <span className="sk-later-in">
                    {next.slice(1, 3).map((date) => (
                      <span key={date}>{date}</span>
                    ))}
                  </span>
                </span>
              </dd>
            </div>
            <div className="sk-fact sk-fill" style={fill(2)}>
              <dt className="sk-label">{words.sendsTo}</dt>
              <dd className="sk-value">{sendsTo}</dd>
            </div>
            <div className="sk-fact sk-fill" style={fill(3)}>
              <dt className="sk-label">{words.canRead}</dt>
              <dd className="sk-value">{canRead}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="sk-fold" data-open={!cancelled} inert={cancelled}>
        <div className="sk-fold-in">
          {lead ? (
            <div key="live" className="sk-actions sk-fill" style={fill(4)}>
              <button
                type="button"
                className="sk-key"
                data-main={lead.main}
                aria-busy={running}
                onClick={(event) => press(event, lead.press)}
              >
                <span key={leadTurn} className={leadTurn ? 'sk-key-in sk-swap' : 'sk-key-in'}>
                  {lead.id === 'resume' && (
                    <svg className="sk-play" viewBox="0 0 16 16" aria-hidden>
                      <path d="M5 3.6v8.8a.9.9 0 0 0 1.37.77l7.03-4.4a.9.9 0 0 0 0-1.54L6.37 2.83A.9.9 0 0 0 5 3.6z" />
                    </svg>
                  )}
                  {lead.label}
                </span>
              </button>
              <button type="button" className="sk-key" onClick={(event) => edit(event, () => onEdit?.())}>
                {words.edit}
              </button>
            </div>
          ) : (
            <div key="confirm" className="sk-actions sk-fill" style={fill(4)}>
              <button
                type="button"
                className="sk-key"
                onClick={(event) => {
                  if (!busy) press(event, () => onCancel?.());
                }}
              >
                {words.cancel}
              </button>
              <button
                type="button"
                className="sk-key"
                data-main="true"
                aria-busy={busy}
                onClick={(event) => {
                  if (!busy) press(event, () => onSchedule?.());
                }}
              >
                <span key={busy ? 'busy' : 'rest'} className={busy ? 'sk-swap' : undefined}>
                  {busy ? words.scheduling : words.schedule}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <span className="sk-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** One line: a mark for how it went, the words, and what can be done about it. */
function Event({ event, fresh, canRead, words }: { event: TaskEvent; fresh: boolean; canRead: string; words: Words }) {
  return (
    <div className="sk-event" data-kind={event.kind} data-new={fresh}>
      {event.kind === 'scheduled' || event.kind === 'ran' ? (
        <span className="sk-mark" aria-hidden>
          <svg viewBox="0 0 18 18">
            <path className="sk-check" d="M4.5 9.5l3 3 6-7" />
          </svg>
        </span>
      ) : event.kind === 'paused' ? (
        <span className="sk-mark" aria-hidden>
          <svg viewBox="0 0 18 18">
            <path className="sk-bars" d="M7 6v6M11 6v6" />
          </svg>
        </span>
      ) : event.kind === 'running' ? (
        <span className="sk-mark" aria-hidden>
          <svg viewBox="0 0 18 18">
            <circle className="sk-ring" cx="9" cy="9" r="6" />
          </svg>
        </span>
      ) : event.kind === 'failed' ? (
        <span className="sk-mark" aria-hidden>
          <svg viewBox="0 0 18 18">
            <circle className="sk-fail-disc" cx="9" cy="9" r="8" />
            <path className="sk-fail-ink" d="M9 4.9v4.7" />
            <path className="sk-fail-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
          </svg>
        </span>
      ) : null}

      {event.kind === 'scheduled' && (
        <span className="sk-said" data-tone="done">
          {words.scheduled}
        </span>
      )}
      {event.kind === 'paused' && (
        <span className="sk-said" data-tone="quiet">
          {words.paused}
        </span>
      )}
      {event.kind === 'running' && (
        <span className="sk-said">
          <Shimmer>{words.reading(canRead)}</Shimmer>
        </span>
      )}
      {event.kind === 'ran' && (
        <span className="sk-said">
          <span className="sk-strong">{words.ran(event.when)}</span>
          <span className="sk-soft">{`, ${event.result}`}</span>
        </span>
      )}
      {event.kind === 'failed' && (
        <span className="sk-said">
          <span className="sk-strong">{words.failed}</span>
          <span className="sk-soft">{` ${event.reason}`}</span>
        </span>
      )}
      {event.kind === 'cancelled' && (
        <span className="sk-said" data-tone="quiet">
          {words.notScheduled}
        </span>
      )}
    </div>
  );
}

/** Counts how often a value has changed since the first draw, so changed words can replay their arrival. */
function useTurn(value: string) {
  const [seen, setSeen] = useState({ value, turn: 0 });
  if (seen.value === value) return seen.turn;
  setSeen({ value, turn: seen.turn + 1 });
  return seen.turn + 1;
}
