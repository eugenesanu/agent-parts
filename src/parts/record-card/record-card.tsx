'use client';

import { ArrowUpRight, RotateCw } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { composing, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './record-card.css';

export interface RecordFact {
  id: string;
  /** "Invoices". */
  label: string;
  /** As the app writes it: "2 open · €3,180". */
  value: string;
  /** One small amber mark after the value, for something waiting on a person: "1 overdue". One on a card at most. */
  mark?: string;
  /** Written from this card a moment ago, a call logged: a small green check follows the value. */
  fresh?: boolean;
}

/** `logging` while the note field is open, `saving` while the call goes to the system, `logged` once it is there. */
export type RecordState = 'card' | 'logging' | 'saving' | 'logged';

export interface RecordCardProps {
  /** The record's name: "Halden Freight". */
  title: string;
  /** One line under it: "Customer since 2021". */
  detail?: string;
  /** A filled icon for the kind of record. */
  icon?: ReactNode;
  facts: RecordFact[];
  /** The system the record lives in, and that Log a call writes to, as people call it: "CRM". */
  system: string;
  /** When the record was read, as the app writes it: "2 min ago". */
  read: string;
  /** The record was read long enough ago to read again: Refresh becomes the suggested action. */
  stale?: boolean;
  /** The record is being read again: the values shimmer once. */
  reading?: boolean;
  onRefresh?: () => void;
  state: RecordState;
  /** Log a call was pressed: true to open the note field, false to close it. */
  onLog?: (open: boolean) => void;
  /** Give it to keep the note yourself. Without it the part keeps what the person types. */
  note?: string;
  onNoteChange?: (note: string) => void;
  /**
   * The call goes to the system, with its note, which may be empty. Return a promise and Save waits until it settles, so
   * one call is never written twice.
   */
  onSave?: (note: string) => void | Promise<unknown>;
  onEmail?: () => void;
  /** The record in the system. With it, Open is a link that opens in a new tab. */
  href?: string;
  onOpen?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  facts: 'Record',
  email: 'Email',
  log: 'Log a call',
  open: (system: string) => `Open in ${system}`,
  newTab: '(opens in a new tab)',
  note: 'What was said, in a line',
  noteName: (title: string) => `Note on the call with ${title}`,
  save: (system: string) => `Save to ${system}`,
  saving: 'Saving…',
  from: (system: string) => `From your ${system}`,
  read: (when: string) => `read ${when}`,
  reading: 'reading…',
  refresh: 'Refresh',
  refreshName: (system: string) => `Read again from your ${system}`,
  logged: 'Logged',
  /** Read once on each change. */
  saidSaving: (system: string) => `Saving the call to your ${system}.`,
  saidLogged: (system: string) => `Call logged in your ${system}.`,
  saidReading: (title: string, system: string) => `Reading ${title} again from your ${system}.`,
  saidRead: (when: string) => `Read ${when}.`,
};

const fill = (index: number) => ({ '--rd-i': index }) as CSSProperties;

export function RecordCard({
  title,
  detail,
  icon,
  facts,
  system,
  read,
  stale = false,
  reading = false,
  onRefresh,
  state,
  onLog,
  note: ownNote,
  onNoteChange,
  onSave,
  onEmail,
  href,
  onOpen,
  still = false,
  words: ownWords,
}: RecordCardProps) {
  const words = { ...WORDS, ...ownWords };
  const open = state === 'logging' || state === 'saving';
  const saving = state === 'saving';
  const suggest = stale && !reading;
  // Folding away after the save, Save keeps the words it had while it was open.
  const [openState, setOpenState] = useState(state);
  if (open && openState !== state) setOpenState(state);
  const showSaving = open ? saving : openState === 'saving';
  const fieldId = useId();

  const [keptNote, setKeptNote] = useState('');
  // A saved note is gone from the field the next time it opens; one only closed is still there.
  const [noteSaved, setNoteSaved] = useState(false);
  const note = ownNote ?? keptNote;
  const setNote = (value: string) => {
    if (ownNote === undefined) setKeptNote(value);
    onNoteChange?.(value);
  };

  // A value that changes after the first draw rises in; on the first draw it arrives with its row.
  const [firstValues] = useState(() => new Map(facts.map((fact) => [fact.id, fact.value])));

  const logKey = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const wantField = useRef(false);

  // Opened from Log a call, the keyboard goes to the note. Closed with the keyboard in it, back to Log a call, before
  // the browser drops the focus from the folded, inert field.
  useLayoutEffect(() => {
    if (open && wantField.current) field.current?.focus({ preventScroll: true });
    wantField.current = false;
    if (!open && fold.current?.contains(document.activeElement)) logKey.current?.focus({ preventScroll: true });
  }, [open]);

  // Said once on a change, never on the first draw.
  const change = `${state}|${reading}`;
  const [heard, setHeard] = useState({ change, line: '' });
  if (heard.change !== change) {
    const [lastState, lastReading] = heard.change.split('|');
    let line = '';
    if (state === 'saving') line = words.saidSaving(system);
    else if (state === 'logged' && lastState === 'saving') {
      line = words.saidLogged(system);
      setNoteSaved(true);
    } else if (reading) line = words.saidReading(title, system);
    else if (lastReading === 'true') line = words.saidRead(read);
    setHeard({ change, line });
  }

  // Log a call and Save are steps of one thing: the tail of the press that opened the note must not save it empty.
  const press = usePress(state);
  // A double click on Refresh reads the record once, even in an app that does not set reading.
  const again = usePress(reading);
  const save = () => {
    if (!saving) press(null, () => onSave?.(note.trim()));
  };

  const openWords = (
    <>
      <span className="rd-open-words">{words.open(system)}</span>
      <ArrowUpRight className="rd-out" aria-hidden />
      {href && <span className="rd-sr">{` ${words.newTab}`}</span>}
    </>
  );

  return (
    // Most keys here reach another system, so a held Enter counts once on every one of them.
    <div className="rd" data-state={state} data-reading={reading} data-still={still} onKeyDown={holdOnce}>
      <div className="rd-head rd-fill" style={fill(0)}>
        {icon && <span className="rd-tile">{icon}</span>}
        <div className="rd-heading">
          <div className="rd-title">{title}</div>
          {detail && <div className="rd-detail">{detail}</div>}
        </div>
        {/* Leaving for the system is a way out, not a thing to do here: a quiet key in the corner. */}
        {href ? (
          <a className="rd-open" href={href} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
            {openWords}
          </a>
        ) : (
          <button type="button" className="rd-open" onClick={onOpen}>
            {openWords}
          </button>
        )}
      </div>

      <dl className="rd-facts" aria-label={words.facts}>
        {facts.map((fact, index) => (
          <div key={fact.id} className="rd-fact rd-fill" style={fill(index + 1)}>
            <dt className="rd-label">{fact.label}</dt>
            <dd className="rd-value">
              <span className="rd-words">
                <span key={fact.value} className={firstValues.get(fact.id) !== fact.value ? 'rd-swap' : undefined}>
                  {fact.value}
                </span>
              </span>
              {fact.mark && <span className="rd-mark">{fact.mark}</span>}
              {fact.fresh && (
                <svg key={fact.value} className="rd-check" viewBox="0 0 16 16" role="img" aria-label={words.logged}>
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {/* Where the record came from and when it was read, said under the facts it is about. */}
      <div className="rd-source rd-fill" style={fill(facts.length + 1)}>
        <span className="rd-from">
          {words.from(system)}{' '}
          <span className="rd-dot" aria-hidden>
            {'· '}
          </span>
          <Shimmer key={reading ? 'reading' : read} on={reading} className={reading ? undefined : 'rd-swap'}>
            {reading ? words.reading : words.read(read)}
          </Shimmer>
        </span>
        {/* One key: a quiet icon while the record is fresh, the suggested action with its word once it is stale. */}
        <button
          type="button"
          className="rd-refresh"
          data-suggest={suggest}
          data-tip={suggest ? undefined : words.refreshName(system)}
          aria-label={suggest ? undefined : words.refreshName(system)}
          aria-busy={reading}
          onClick={(event) => {
            if (!reading) again(event, () => onRefresh?.());
          }}
        >
          <RotateCw className="rd-turn" data-turning={reading} aria-hidden />
          <span className="rd-refresh-room">
            <span className="rd-refresh-word">{words.refresh}</span>
          </span>
        </button>
      </div>

      <div className="rd-actions rd-fill" style={fill(facts.length + 2)}>
        <button type="button" className="rd-key" onClick={onEmail}>
          {words.email}
        </button>
        <button
          ref={logKey}
          type="button"
          className="rd-key"
          data-act="log"
          aria-expanded={open}
          aria-controls={fieldId}
          onClick={(event) => {
            if (saving) return;
            press(event, () => {
              if (!open && noteSaved) {
                setNote('');
                setNoteSaved(false);
              }
              wantField.current = !open;
              onLog?.(!open);
            });
          }}
        >
          {words.log}
        </button>
      </div>

      {/* Log a call: one line about the call, and a key that says where it goes. */}
      <div className="rd-fold" data-open={open} inert={!open}>
        <div ref={fold} className="rd-fold-in">
          <form
            className="rd-log"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <div className="rd-field">
              <input
                ref={field}
                id={fieldId}
                type="text"
                value={note}
                placeholder={words.note}
                aria-label={words.noteName(title)}
                autoComplete="off"
                readOnly={saving}
                onChange={(event) => setNote(event.target.value)}
                onKeyDown={(event) => {
                  // Enter that picks a word, or a held one, sends nothing.
                  if (event.key === 'Enter' && (composing(event) || event.repeat)) event.preventDefault();
                  // Escape first drops a word still being put together, and only then closes the note.
                  if (event.key !== 'Escape' || saving || composing(event)) return;
                  event.preventDefault();
                  logKey.current?.focus({ preventScroll: true });
                  onLog?.(false);
                }}
              />
            </div>
            {/* Both words hold the key's width, so the field beside it never moves when one swaps for the other. */}
            <button type="submit" className="rd-key" data-main="true" aria-busy={saving}>
              <span className="rd-stack">
                <span className="rd-hold" aria-hidden>
                  {words.save(system)}
                </span>
                <span className="rd-hold" aria-hidden>
                  {words.saving}
                </span>
                <span key={showSaving ? 'saving' : 'save'} className="rd-swap">
                  {showSaving ? words.saving : words.save(system)}
                </span>
              </span>
            </button>
          </form>
        </div>
      </div>

      <span className="rd-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}
