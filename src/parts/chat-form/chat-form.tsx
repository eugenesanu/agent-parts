'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Minus, Plus } from 'lucide-react';

import { Button, Chip, CornerGlow, Finished, holdOnce, IconButton, ToolRow, usePress } from '@/parts/kit/ui';

import './chat-form.css';

interface FieldBase {
  id: string;
  label: string;
  /**
   * Where the agent got the value it filled in, for example "From your calendar". It shows under the field while the
   * value is still the agent's guess; the page drops it once the person changes the value.
   */
  from?: string | undefined;
  /** The form is not sent while this is empty. */
  required?: boolean;
  /** Said under the field when Send is pressed while it is empty, for example "Add the most you’d pay." */
  needed?: string;
  /** Takes the whole row. */
  wide?: boolean;
}

export interface ChatTextField extends FieldBase {
  kind: 'text';
  value: string;
  /** Drawn before the value inside the field, for example "€". */
  prefix?: string;
  placeholder?: string;
  inputMode?: 'text' | 'decimal' | 'numeric';
  /** How the value reads once sent, for example "€400": the app formats it. */
  shown?: (value: string) => string;
}

export interface ChatCountField extends FieldBase {
  kind: 'count';
  value: number;
  min?: number;
  max?: number;
  /** The word after the number, for example "people". */
  unit?: (count: number) => string;
}

export interface ChatChipsField extends FieldBase {
  kind: 'chips';
  /** The ids of the picked options. */
  value: string[];
  options: { id: string; label: string }[];
}

export type ChatFormField = ChatTextField | ChatCountField | ChatChipsField;
export type ChatFormValue = string | number | string[];

export interface ChatFormProps {
  /** What the details are for, for example "Room for the team day". */
  title: string;
  /** What happens with them, for example "I’ll look for rooms near the office with these." */
  detail?: string;
  fields: ChatFormField[];
  /** Asking while the form is open; sent once the person sent it. */
  state: 'asking' | 'sent';
  onChange?: (id: string, value: ChatFormValue) => void;
  /**
   * Called only when every required field has a value. Return the request and Send takes no second press until it has
   * settled.
   */
  onSend?: () => void | Promise<unknown>;
  /** Change, on a sent form: the page opens it again. */
  onReopen?: () => void;
  /** The field Send was pressed without. Leave it out and the part keeps it itself. */
  missing?: string | null;
  onMissingChange?: (id: string | null) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  send: 'Send details',
  change: 'Change',
  /** The row the card folds into once sent. */
  sent: 'Details sent',
  optional: '(optional)',
  none: 'None',
  needed: (label: string) => `${label} is needed.`,
  fewer: 'One fewer',
  more: 'One more',
  least: (min: number) => `At least ${min}`,
  most: (max: number) => `At most ${max}`,
  /** The hover name of a picked option: what pressing it again does. */
  unpick: 'Not needed',
  /** Read once when the form is sent, with the answers. */
  saidSent: (answers: string) => `Details sent: ${answers}.`,
  saidOpen: 'The form is open again.',
};

type Words = typeof WORDS;

const emptyValue = (value: ChatFormValue) =>
  typeof value === 'string' ? value.trim() === '' : Array.isArray(value) ? value.length === 0 : false;

/** How a field's answer reads once sent. */
function answerOf(field: ChatFormField, words: Words) {
  if (field.kind === 'count') return [field.value, field.unit?.(field.value)].filter(Boolean).join(' ');
  if (field.kind === 'chips') {
    const picked = field.options.filter((option) => field.value.includes(option.id)).map((option) => option.label);
    return picked.length ? picked.join(', ') : words.none;
  }
  if (!field.value.trim()) return words.none;
  return field.shown ? field.shown(field.value) : `${field.prefix ?? ''}${field.value}`;
}

/** A number in which only the digits that changed roll, like a counter. */
function Digits({ value }: { value: number }) {
  const text = String(value);
  const [roll, setRoll] = useState({ text, gone: text, way: 1, turn: 0 });
  if (roll.text !== text)
    setRoll({ text, gone: roll.text, way: value > Number(roll.text) ? 1 : -1, turn: roll.turn + 1 });
  return (
    <span className="fc-digits" style={{ '--fc-way': roll.way } as CSSProperties}>
      {Array.from(text).map((char, index) => {
        const fromRight = text.length - 1 - index;
        const old = roll.gone[roll.gone.length - 1 - fromRight];
        const changed = roll.turn > 0 && char !== old;
        return (
          <span key={fromRight} className="fc-digit">
            {changed && old && (
              <span key={`gone-${roll.turn}`} className="fc-roll-gone" aria-hidden>
                {old}
              </span>
            )}
            <span key={changed ? `now-${roll.turn}` : 'still'} className={changed ? 'fc-roll-now' : undefined}>
              {char}
            </span>
          </span>
        );
      })}
    </span>
  );
}

type Change = (field: ChatFormField, value: ChatFormValue) => void;

interface FieldProps {
  field: ChatFormField;
  index: number;
  flagged: boolean;
  words: Words;
  change: Change;
  /** Where the keyboard goes when Send finds this field empty. */
  target: (node: HTMLElement | null) => void;
}

function Field({ field, index, flagged, words, change, target }: FieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const prefixId = `${id}-prefix`;
  const fromId = `${id}-from`;
  const neededId = `${id}-needed`;
  const guess = Boolean(field.from) && !flagged;
  // Where the guess came from stays in the page once the person changes it, unseen: it holds the line's room.
  const [from, setFrom] = useState(field.from);
  if (field.from && field.from !== from) setFrom(field.from);
  // A count always has a number, so nothing is ever said to be missing there.
  const needed = field.required && field.kind !== 'count';
  const described = flagged ? neededId : guess ? fromId : undefined;

  return (
    <div
      className="fc-field"
      data-field={field.id}
      data-kind={field.kind}
      data-wide={Boolean(field.wide)}
      data-missing={flagged}
      style={{ '--fc-i': index } as CSSProperties}
    >
      <div className="kit-label-row">
        {field.kind === 'text' ? (
          <label id={labelId} className="kit-label" htmlFor={`${id}-input`}>
            {field.label}
          </label>
        ) : (
          <span id={labelId} className="kit-label">
            {field.label}
          </span>
        )}
        {!field.required && <span className="kit-optional">{words.optional}</span>}
      </div>

      {field.kind === 'text' && (
        <div className="kit-field" data-error={flagged}>
          {field.prefix && (
            <span id={prefixId} className="kit-field-prefix">
              {field.prefix}
            </span>
          )}
          <input
            ref={target}
            id={`${id}-input`}
            className="fc-input"
            value={field.value}
            placeholder={field.placeholder}
            inputMode={field.inputMode}
            autoComplete="off"
            spellCheck={false}
            aria-labelledby={field.prefix ? `${labelId} ${prefixId}` : labelId}
            aria-describedby={described}
            aria-required={field.required || undefined}
            aria-invalid={flagged || undefined}
            onChange={(event) => change(field, event.target.value)}
          />
        </div>
      )}

      {field.kind === 'count' && (
        <Count
          field={field}
          labelId={labelId}
          described={described}
          flagged={flagged}
          words={words}
          change={change}
          target={target}
        />
      )}

      {field.kind === 'chips' && (
        <div role="group" aria-labelledby={labelId} aria-describedby={described} className="fc-chips">
          {field.options.map((option, at) => {
            const on = field.value.includes(option.id);
            const next = on
              ? field.value.filter((picked) => picked !== option.id)
              : field.options.map((item) => item.id).filter((item) => item === option.id || field.value.includes(item));
            return (
              <Chip
                key={option.id}
                ref={at === 0 ? target : undefined}
                picked={on}
                className="kit-tip"
                data-id={option.id}
                data-tip={on ? words.unpick : undefined}
                onClick={() => change(field, next)}
              >
                {option.label}
              </Chip>
            );
          })}
        </div>
      )}

      {/* One line under the field, there from the start, so nothing under it ever moves: where the agent got its guess
          until the person changes it, and what is missing once Send was pressed without it. */}
      {(from || needed || flagged) && (
        <div className="fc-hint">
          {from && (
            <p id={fromId} className="kit-hint" data-position="below" data-on={guess}>
              {from}
            </p>
          )}
          {(needed || flagged) && (
            <p id={neededId} className="kit-hint" data-position="below" data-tone="error" data-on={flagged}>
              {field.needed ?? words.needed(field.label)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const STEPS: Record<string, number> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageUp: 5,
  PageDown: -5,
};

function Count({
  field,
  labelId,
  described,
  flagged,
  words,
  change,
  target,
}: {
  field: ChatCountField;
  labelId: string;
  described?: string | undefined;
  flagged: boolean;
  words: Words;
  change: Change;
  target: (node: HTMLElement | null) => void;
}) {
  const min = field.min ?? 0;
  const max = field.max ?? Infinity;
  const value = field.value;
  const set = (next: number) => {
    const kept = Math.min(max, Math.max(min, next));
    if (kept !== value) change(field, kept);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    const step = STEPS[event.key];
    if (step) set(value + step);
    else if (event.key === 'Home') set(min);
    else if (event.key === 'End' && Number.isFinite(max)) set(max);
    else return;
    event.preventDefault();
  };
  const unit = field.unit?.(value);

  return (
    <div className="kit-field fc-count" data-error={flagged}>
      <span
        ref={target}
        role="spinbutton"
        tabIndex={0}
        className="fc-count-value"
        aria-labelledby={labelId}
        aria-describedby={described}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={Number.isFinite(max) ? max : undefined}
        aria-valuetext={unit ? `${value} ${unit}` : undefined}
        onKeyDown={onKeyDown}
      >
        <Digits value={value} />
        {unit && <span className="fc-unit">{unit}</span>}
      </span>
      {/* The arrow keys move the number from the keyboard; these two are for a pointer or a finger. At the end of the
          range a key is dimmed on purpose, and its name says why. */}
      <ToolRow className="fc-steps">
        <IconButton
          label={words.fewer}
          tabIndex={-1}
          className="fc-step"
          data-step="fewer"
          aria-disabled={value <= min}
          data-tip={value <= min ? words.least(min) : words.fewer}
          onClick={() => set(value - 1)}
        >
          <Minus />
        </IconButton>
        <IconButton
          label={words.more}
          tabIndex={-1}
          className="fc-step"
          data-step="more"
          aria-disabled={value >= max}
          data-tip={value >= max ? words.most(max) : words.more}
          onClick={() => set(value + 1)}
        >
          <Plus />
        </IconButton>
      </ToolRow>
    </div>
  );
}

export function ChatForm({
  title,
  detail,
  fields,
  state,
  onChange,
  onSend,
  onReopen,
  missing: missingProp,
  onMissingChange,
  still = false,
  words: ownWords,
}: ChatFormProps) {
  const words = { ...WORDS, ...ownWords };
  const sent = state === 'sent';
  const [ownMissing, setOwnMissing] = useState<string | null>(null);
  const missing = missingProp === undefined ? ownMissing : missingProp;
  const setMissing = (id: string | null) => {
    if (id === missing) return;
    setOwnMissing(id);
    onMissingChange?.(id);
  };
  const root = useRef<HTMLDivElement>(null);
  const targets = useRef<Record<string, HTMLElement | null>>({});

  const change: Change = (field, value) => {
    if (field.id === missing && !emptyValue(value)) setMissing(null);
    onChange?.(field.id, value);
  };

  // Pressed early, Send says what is missing under that field and takes the keyboard there. It is never switched off.
  const press = usePress(state);
  const send = () => {
    const empty = fields.find((field) => field.required && emptyValue(field.value));
    if (empty) {
      setMissing(empty.id);
      targets.current[empty.id]?.focus();
      return;
    }
    press(null, () => {
      setMissing(null);
      return onSend?.();
    });
  };

  // Said once on a change, never on the first draw.
  const [heard, setHeard] = useState({ state, missing, line: '' });
  if (heard.state !== state || heard.missing !== missing) {
    let line = heard.line;
    if (heard.state !== state) {
      line = sent
        ? words.saidSent(fields.map((field) => `${field.label} ${answerOf(field, words)}`).join(', '))
        : words.saidOpen;
    } else if (missing) {
      const field = fields.find((item) => item.id === missing);
      if (field) line = field.needed ?? words.needed(field.label);
    }
    setHeard({ state, missing, line });
  }

  // Opened again, the form takes a keyboard in the card to its first field. Focus elsewhere on the page stays there.
  const before = useRef(state);
  const first = fields[0]?.id;
  useLayoutEffect(() => {
    if (before.current === state) return;
    before.current = state;
    if (sent || !root.current?.contains(document.activeElement)) return;
    if (first) targets.current[first]?.focus({ preventScroll: true });
  }, [state, sent, first]);

  return (
    <div ref={root} className="kit-card fc" data-state={state} data-still={still} onKeyDown={holdOnce}>
      {/* Its corner glows once nothing is missing and only Send is left. */}
      <CornerGlow on={!sent && !fields.some((field) => field.required && emptyValue(field.value))} />
      {/* Sent, the card is one row with Change. A press opens the answers. */}
      <Finished
        done={sent}
        words={words.sent}
        action={
          <Button size="small" onClick={(event) => press(event, () => onReopen?.())}>
            {words.change}
          </Button>
        }
      >
        <div className="fc-title">{title}</div>
        {detail && <div className="fc-detail kit-finished-until">{detail}</div>}

        {/* The form, and the answers once sent: one folds away as the other opens, at the same pace, so the card's height
          only ever moves one way. */}
        <div className="fc-fold fc-swapper" data-open={!sent} inert={sent}>
          <div className="fc-fold-in">
            <form
              className="fc-form"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
            >
              <div className="fc-fields">
                {fields.map((field, index) => (
                  <Field
                    key={field.id}
                    field={field}
                    index={index}
                    flagged={missing === field.id}
                    words={words}
                    change={change}
                    target={(node) => {
                      targets.current[field.id] = node;
                    }}
                  />
                ))}
              </div>
              <div className="fc-actions" style={{ '--fc-i': fields.length } as CSSProperties}>
                <Button type="submit" variant="primary" className="fc-send">
                  {words.send}
                </Button>
              </div>
            </form>
          </div>
        </div>

        <div className="fc-fold fc-swapper" data-open={sent} inert={!sent}>
          <div className="fc-fold-in">
            <dl className="fc-answers">
              {fields.map((field) => (
                <div key={field.id} className="fc-answer">
                  <dt>{field.label}</dt>
                  <dd>{answerOf(field, words)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Finished>

      <span className="fc-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}
