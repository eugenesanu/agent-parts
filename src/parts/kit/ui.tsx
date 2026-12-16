'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type AnimationEvent,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SVGProps,
} from 'react';
import { createPortal } from 'react-dom';

/* The pieces every part is built from. Their look lives in kit.css; these only set the class and the attributes. */

function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(' ');
}

/** A press this soon after the last one, or after the keys changed their meaning, is the tail of the press before it. */
export const PRESS_AGAIN = 400;

/**
 * One guard for the keys of a card that act: pay, send, approve, undo. It takes the first press and drops what trails
 * it: the second click of a double click, a press within PRESS_AGAIN of the last one or of a change in `meaning`, and
 * any press while the app is still answering (the promise the handler returned has not settled).
 *
 * `meaning` is whatever the keys stand for now, such as the card's state or the id of the request in it. When it
 * changes, the keys are new ones and the last press is over. A card with several things to answer at once takes one
 * guard per thing. Use it with holdOnce on the same keys.
 *
 *   const press = usePress(state);
 *   <button onClick={(event) => press(event, () => onSend?.())} onKeyDown={holdOnce}>
 *
 * It gives back whether the press was taken.
 */
export function usePress(meaning?: unknown) {
  const last = useRef(-Infinity);
  const asked = useRef<Promise<unknown> | null>(null);
  const before = useRef(meaning);
  useLayoutEffect(() => {
    if (Object.is(before.current, meaning)) return;
    before.current = meaning;
    last.current = performance.now();
    asked.current = null;
  }, [meaning]);

  return useCallback((event: { detail: number } | null, run: () => unknown) => {
    const now = performance.now();
    if ((event && event.detail > 1) || asked.current || now - last.current < PRESS_AGAIN) return false;
    last.current = now;
    const answer = run();
    if (answer instanceof Promise) {
      asked.current = answer;
      // Settled either way, the keys work again: a request that failed can be tried once more.
      const free = () => {
        if (asked.current !== answer) return;
        asked.current = null;
        last.current = performance.now();
      };
      answer.then(free, free);
    }
    return true;
  }, []);
}

/**
 * A held Enter clicks a key again and again. On a key, or on a card around its keys, only the first one counts. A text
 * area keeps its own Enter.
 */
export function holdOnce(event: KeyboardEvent<HTMLElement>) {
  if (!event.repeat || event.key !== 'Enter') return;
  if (event.target instanceof HTMLTextAreaElement) return;
  event.preventDefault();
}

/**
 * Whether this key belongs to a word still being put together, in Japanese, Chinese or Korean: its Enter picks the
 * word and must not send the message. Safari ends the word before it sends the key, and only the code 229 tells.
 */
export function composing(event: KeyboardEvent<HTMLElement>) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonSize = 'small' | 'medium' | 'large';

export interface ButtonLook {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  /** As wide as the row it stands in. */
  wide?: boolean | undefined;
}

/** The key's class and attributes, for a link or anything else that has to look like a key. */
export function buttonLook({ variant = 'secondary', size = 'medium', wide }: ButtonLook = {}, className?: string) {
  return {
    className: cx('kit-button', className),
    'data-variant': variant,
    'data-size': size,
    'data-wide': wide || undefined,
  };
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {
  /**
   * While what the key started runs: a spinner takes the words' place, the key keeps its size, and a press does
   * nothing. Give a key that can be busy false rather than nothing, so its spinner is ready to come in.
   */
  busy?: boolean;
  /** Said once when the key turns busy. */
  busyLabel?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** A busy key answers a press with nothing: no click, no form sent. */
function holdPress(event: ReactMouseEvent<HTMLButtonElement>) {
  event.preventDefault();
  event.stopPropagation();
}

/** A key. Secondary is the default; a card has one primary key at most. */
export function Button({
  variant,
  size,
  wide,
  busy,
  busyLabel = 'Working',
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const look = buttonLook({ variant, size, wide }, className);
  if (busy === undefined) {
    return (
      <button type={type} {...look} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <>
      <button
        type={type}
        {...look}
        {...rest}
        data-busy={busy}
        aria-busy={busy || undefined}
        aria-disabled={busy || rest['aria-disabled'] || undefined}
        onClick={busy ? holdPress : rest.onClick}
      >
        <span className="kit-button-face">{children}</span>
        <span className="kit-button-busy" aria-hidden>
          <Spinner />
        </span>
      </button>
      {/* Beside the key, not in it, so its name stays its words. A screen reader does not read aria-busy on a key. */}
      <span role="status" className="kit-sr">
        {busy ? busyLabel : ''}
      </span>
    </>
  );
}

export type TipSide = 'top' | 'bottom' | 'left' | 'right';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Read out, and shown as the tip. */
  label: string;
  /** Where the name shows; false for none. */
  tip?: TipSide | false;
  size?: 'small' | 'medium';
  ref?: Ref<HTMLButtonElement>;
}

/*
  A name drawn by its own control (the tip piece in kit.css) answers like any tooltip: Escape hides it until the
  pointer and the focus have left the control, and a press on the name does not press the control under it, though
  the pointer can rest on it. Set up once, for every .kit-tip on the page.
*/
function watchTips() {
  const HIDDEN = 'data-tip-hidden';
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const tip of document.querySelectorAll('.kit-tip[data-tip]:is(:hover, :focus-visible)')) {
      tip.setAttribute(HIDDEN, 'true');
    }
  });
  // Neither event bubbles, so both are caught on their way down. The check waits a turn, for the browser to move on.
  const wake = (event: Event) => {
    const tip = event.target;
    if (!(tip instanceof Element) || !tip.hasAttribute(HIDDEN)) return;
    setTimeout(() => {
      if (!tip.matches(':hover, :focus')) tip.removeAttribute(HIDDEN);
    });
  };
  document.addEventListener('pointerleave', wake, true);
  document.addEventListener('blur', wake, true);
  // The name is part of its control, so a press on it lands on the control: only a press inside the control counts.
  document.addEventListener(
    'click',
    (event) => {
      const tip = event.target;
      if (event.detail === 0 || !(tip instanceof HTMLElement) || !tip.matches('.kit-tip[data-tip]')) return;
      const { offsetX: x, offsetY: y } = event;
      if (x >= 0 && y >= 0 && x <= tip.offsetWidth && y <= tip.offsetHeight) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
}
if (typeof document !== 'undefined') watchTips();

/** An icon with no words. Its name shows after a rest under the pointer, at once from the keyboard. */
export function IconButton({ label, tip = 'top', size, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx('kit-icon-button', tip && 'kit-tip', className)}
      data-tip={tip ? label : undefined}
      data-tip-side={tip && tip !== 'top' ? tip : undefined}
      data-size={size === 'small' ? 'small' : undefined}
      {...rest}
    />
  );
}

/** A row of icon buttons: once one name has shown, the next shows at once. */
export function ToolRow({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('kit-tools', className)} {...rest} />;
}

export interface TextLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** soft: grey words in grey running text. */
  tone?: 'text' | 'soft';
  ref?: Ref<HTMLAnchorElement>;
}

/** Words that go somewhere. */
export function TextLink({ tone, className, ...rest }: TextLinkProps) {
  return <a className={cx('kit-link', className)} data-tone={tone === 'soft' ? 'soft' : undefined} {...rest} />;
}

export interface LinkButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'text' | 'soft';
  ref?: Ref<HTMLButtonElement>;
}

/** Words that do something in place, drawn as a link. */
export function LinkButton({ tone, className, type = 'button', ...rest }: LinkButtonProps) {
  return (
    <button
      type={type}
      className={cx('kit-link', className)}
      data-tone={tone === 'soft' ? 'soft' : undefined}
      {...rest}
    />
  );
}

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Set it to make the chip one that can be picked: a plus, then a check. */
  picked?: boolean;
  /** A line icon before the words, on a chip that is not picked. */
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement> | undefined;
}

/** A small raised key with a few words: a suggestion, a filter, an answer to pick. */
export function Chip({ picked, icon, className, type = 'button', children, ...rest }: ChipProps) {
  const pickable = picked !== undefined;
  return (
    <button type={type} className={cx('kit-chip', className)} aria-pressed={pickable ? picked : undefined} {...rest}>
      {pickable ? (
        <span className="kit-chip-mark" aria-hidden>
          <svg className="kit-chip-plus" viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <svg className="kit-chip-check" viewBox="0 0 24 24">
            <path d="M5 12.5l4.5 4.5L19 7" pathLength={1} />
          </svg>
        </span>
      ) : icon ? (
        <span className="kit-chip-icon" aria-hidden>
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}

interface OptionContext {
  value: string | undefined;
  /** No tile is picked: the value is empty, or no tile has it (a slot taken away). */
  none: boolean;
  pick: (value: string) => void;
}

const OptionGroupContext = createContext<OptionContext | null>(null);

export interface OptionGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** What is being picked, read out as the group's name. */
  label: string;
  value: string | undefined;
  onValueChange: (value: string) => void;
}

const OPTION_STEPS: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Tiles of which one is picked, read out as one choice of several. As in any radio group, the picked tile takes the
 * Tab stop and the arrow keys move the pick. The group only sets the meaning: lay the tiles out with className.
 */
export function OptionGroup({ label, value, onValueChange, onKeyDown, children, ...rest }: OptionGroupProps) {
  const root = useRef<HTMLDivElement>(null);
  const [none, setNone] = useState(false);
  useLayoutEffect(() => {
    setNone(!root.current?.querySelector('[role="radio"][aria-checked="true"]'));
  }, [value, children]);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const step = OPTION_STEPS[event.key];
    if (step === undefined || event.defaultPrevented) return;
    const tiles = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
    const at = tiles.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next = tiles[(at + step + tiles.length) % tiles.length]!;
    next.focus();
    next.click();
  };
  return (
    <div ref={root} role="radiogroup" aria-label={label} onKeyDown={move} {...rest}>
      <OptionGroupContext.Provider value={{ value, none, pick: onValueChange }}>{children}</OptionGroupContext.Provider>
    </div>
  );
}

export interface OptionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** In an OptionGroup: what the tile stands for. */
  value?: string;
  /** On its own: picked or not, read out as a key pressed in. In an OptionGroup the group's value says. */
  picked?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** One of a few tiles to pick from. Picked, it is pressed in and a check draws itself in its corner. */
export function Option({ value, picked, className, type = 'button', onClick, children, ...rest }: OptionProps) {
  const group = useContext(OptionGroupContext);
  const grouped = group !== null && value !== undefined;
  const on = grouped ? group.value === value : Boolean(picked);
  // With nothing picked yet, every tile keeps a Tab stop, so the keyboard can still reach the group.
  const state = grouped
    ? { role: 'radio', 'aria-checked': on, tabIndex: on || group.value === undefined || group.none ? 0 : -1 }
    : { 'aria-pressed': on };
  return (
    <button
      type={type}
      className={cx('kit-option', className)}
      {...state}
      onClick={(event) => {
        onClick?.(event);
        if (grouped && !event.defaultPrevented) group.pick(value);
      }}
      {...rest}
    >
      {children}
      <svg className="kit-option-check" viewBox="0 0 24 24" aria-hidden>
        <path d="M4 12l5 5L20 6" pathLength={1} />
      </svg>
    </button>
  );
}

export type PillTone = 'neutral' | 'done' | 'waiting' | 'failed';

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: PillTone;
}

/** A short status: grey, or green when done, amber when it waits on a person, red when it failed. */
export function Pill({ tone, className, ...rest }: PillProps) {
  return (
    <span className={cx('kit-pill', className)} data-tone={tone && tone !== 'neutral' ? tone : undefined} {...rest} />
  );
}

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  /** What is being picked, read out. */
  label: string;
  className?: string;
}

/** Pick one of two to four. */
export function Segmented<T extends string>({ options, value, onChange, label, className }: SegmentedProps<T>) {
  const at = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('kit-segmented', className)}
      style={{ '--kit-count': options.length, '--kit-at': at } as CSSProperties}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Ties a tab to its panel: ids made from the tabs' own id and the tab's value. */
function tabIds(id: string, value: string) {
  const end = value.replace(/[^\w-]/g, '-');
  return { tab: `${id}-tab-${end}`, panel: `${id}-panel-${end}` };
}

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  /** A line icon before the words. */
  icon?: ReactNode;
}

export interface TabsProps<T extends string> {
  /** Names the tabs, so each tab and its TabPanel find each other. */
  id: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What the tabs switch, read out. */
  label: string;
  className?: string;
}

/** Tabs over a view: the arrow keys, Home and End move between them, and only the tab that is on takes a Tab stop. */
export function Tabs<T extends string>({ id, items, value, onChange, label, className }: TabsProps<T>) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);
  // The thumb is put in place first and only slides after that.
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => {
      const on = node.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!on) return;
      const next = { left: on.offsetLeft, width: on.offsetWidth };
      setThumb((now) => (now && now.left === next.left && now.width === next.width ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    // A track that scrolls keeps its size while a tab's words change width.
    node.querySelectorAll('[role="tab"]').forEach((tab) => watch.observe(tab));
    return () => watch.disconnect();
  }, [value, items.length]);

  useEffect(() => setReady(true), []);

  const at = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = items.length;
    const keys: Partial<Record<string, number>> = {
      ArrowRight: (at + 1) % count,
      ArrowLeft: (at - 1 + count) % count,
      Home: 0,
      End: count - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(items[next]!.value);
    track.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={track}
      role="tablist"
      aria-label={label}
      className={cx('kit-tabs', className)}
      data-ready={ready && thumb !== null}
      onKeyDown={move}
    >
      {thumb && (
        <span
          aria-hidden
          className="kit-tabs-thumb"
          style={{ '--kit-tab-left': `${thumb.left}px`, '--kit-tab-width': `${thumb.width}px` } as CSSProperties}
        />
      )}
      {items.map((item, index) => {
        const ids = tabIds(id, item.value);
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={ids.tab}
            aria-controls={ids.panel}
            aria-selected={item.value === value}
            tabIndex={index === at ? 0 : -1}
            onClick={() => onChange(item.value)}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'id'> {
  /** The id given to the Tabs. */
  id: string;
  /** The value of the tab that shows this panel. */
  value: string;
}

/** The view a tab shows. It takes a Tab stop, so the keyboard reaches it straight from its tab. */
export function TabPanel({ id, value, className, ...rest }: TabPanelProps) {
  const ids = tabIds(id, value);
  return (
    <div
      role="tabpanel"
      id={ids.panel}
      aria-labelledby={ids.tab}
      tabIndex={0}
      className={cx('kit-tab-panel', className)}
      {...rest}
    />
  );
}

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  /** Words over the field. */
  label?: ReactNode;
  /** The field may be left empty: says so at the right of the label. */
  optional?: boolean;
  optionalLabel?: string;
  /** A line that helps: under the label (above) or under the field (below). */
  hint?: ReactNode;
  hintPosition?: 'above' | 'below';
  /** What is wrong or missing. It turns the edge amber and takes the place of a hint below. */
  error?: ReactNode;
  /** A unit or sign before the value: €, @, https://. */
  prefix?: ReactNode;
  /** Bump it on each try to go on: the box shakes while there is an error. */
  shake?: number;
  /** A class for the box round the input; className goes on the whole field. */
  boxClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

/** A text field, with its label, "(optional)", a hint above or below, and an error. */
export function Field({
  label,
  optional,
  optionalLabel = '(optional)',
  hint,
  hintPosition = 'below',
  error,
  prefix,
  shake = 0,
  boxClassName,
  className,
  id,
  'aria-describedby': describedBy,
  ...rest
}: FieldProps) {
  const own = useId();
  const inputId = id ?? own;
  const box = useShake<HTMLDivElement>(shake, Boolean(error));
  const ids = {
    label: `${inputId}-label`,
    optional: `${inputId}-optional`,
    prefix: `${inputId}-prefix`,
    hint: `${inputId}-hint`,
    error: `${inputId}-error`,
  };
  const hintAbove = Boolean(hint) && hintPosition === 'above';
  const hintBelow = Boolean(hint) && hintPosition === 'below' && !error;
  const described =
    [describedBy, (hintAbove || hintBelow) && ids.hint, error && ids.error].filter(Boolean).join(' ') || undefined;
  // "(optional)" and the prefix are read with the name: "Budget, (optional), €".
  const named = label && (optional || prefix) ? [ids.label, optional && ids.optional, prefix && ids.prefix] : null;

  return (
    <div className={className}>
      {(label || optional) && (
        <div className="kit-label-row">
          {label && (
            <label id={ids.label} className="kit-label" htmlFor={inputId}>
              {label}
            </label>
          )}
          {optional && (
            <span id={ids.optional} className="kit-optional">
              {optionalLabel}
            </span>
          )}
        </div>
      )}
      {hintAbove && (
        <p id={ids.hint} className="kit-hint" data-position="above">
          {hint}
        </p>
      )}
      <div ref={box} className={cx('kit-field', 'kit-shake', boxClassName)} data-error={error ? true : undefined}>
        {prefix && (
          <span id={ids.prefix} className="kit-field-prefix">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          aria-labelledby={named ? named.filter(Boolean).join(' ') : undefined}
          aria-describedby={described}
          aria-invalid={error ? true : undefined}
          {...rest}
        />
      </div>
      {hintBelow && (
        <p id={ids.hint} className="kit-hint" data-position="below">
          {hint}
        </p>
      )}
      {error && (
        <p id={ids.error} className="kit-hint" data-position="below" data-tone="error">
          {error}
        </p>
      )}
    </div>
  );
}

/** The box, words and font of a text field, read just before the X clears it. */
export interface ClearSnapshot {
  value: string;
  placeholder: string;
  scrollLeft: number;
  left: number;
  top: number;
  width: number;
  height: number;
  insetLeft: number;
  insetRight: number;
  font: CSSProperties;
  color: string;
  placeholderColor: string;
}

function snapshotInput(input: HTMLInputElement): ClearSnapshot {
  const style = getComputedStyle(input);
  return {
    value: input.value,
    placeholder: input.placeholder,
    scrollLeft: input.scrollLeft,
    left: input.offsetLeft,
    top: input.offsetTop,
    width: input.offsetWidth,
    height: input.offsetHeight,
    insetLeft: parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth),
    insetRight: parseFloat(style.paddingRight) + parseFloat(style.borderRightWidth),
    font: {
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
      fontFeatureSettings: style.fontFeatureSettings,
      fontVariantNumeric: style.fontVariantNumeric,
    },
    color: style.color,
    placeholderColor: getComputedStyle(input, '::placeholder').color,
  };
}

/**
 * Plays the X's clear over one text field. Call capture from the X before emptying the value: the focus goes back to
 * the field and, unless motion is reduced or the field is already empty, the old words fall away. Typing while it
 * plays ends it at once. Put data-clearing on the field while clearing is true.
 */
export function useClearMirror(input: RefObject<HTMLInputElement | null>) {
  const [snapshot, setSnapshot] = useState<ClearSnapshot | null>(null);
  const end = () => setSnapshot(null);
  const capture = () => {
    const node = input.current;
    if (!node) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Read before the focus moves: focus can move the caret and scroll a long value.
    const next = !still && node.value !== '' && node.type !== 'password' ? snapshotInput(node) : null;
    node.focus({ preventScroll: true });
    if (next) setSnapshot(next);
  };
  useEffect(() => {
    const node = input.current;
    if (!snapshot || !node) return;
    const stop = () => setSnapshot(null);
    node.addEventListener('input', stop);
    return () => node.removeEventListener('input', stop);
  }, [snapshot, input]);
  return { snapshot, clearing: snapshot !== null, capture, end };
}

/** The copy of the old words that falls away, and the placeholder that settles in. Sits beside the field, in its box. */
export function ClearMirror({ snapshot, onDone }: { snapshot: ClearSnapshot | null; onDone: () => void }) {
  if (!snapshot) return null;
  const placeholder = snapshot.placeholder !== '';
  const finished = (event: AnimationEvent<HTMLSpanElement>) => {
    if (event.target === event.currentTarget) onDone();
  };
  return (
    <div
      aria-hidden
      className="kit-clear-mirror"
      style={{
        ...snapshot.font,
        left: snapshot.left,
        top: snapshot.top,
        width: snapshot.width,
        height: snapshot.height,
        clipPath: `inset(0 ${snapshot.insetRight}px 0 ${snapshot.insetLeft}px)`,
      }}
    >
      <span
        className="kit-clear-layer"
        style={{ left: snapshot.insetLeft, transform: `translateX(${-snapshot.scrollLeft}px)`, color: snapshot.color }}
      >
        <span className="kit-clear-out" onAnimationEnd={placeholder ? undefined : finished}>
          {snapshot.value}
        </span>
      </span>
      {placeholder && (
        <span className="kit-clear-layer" style={{ left: snapshot.insetLeft, color: snapshot.placeholderColor }}>
          <span className="kit-clear-in" onAnimationEnd={finished}>
            {snapshot.placeholder}
          </span>
        </span>
      )}
    </div>
  );
}

/**
 * Shakes an element once each time `trigger` moves to a count that has not shaken yet, while `enabled` holds, and
 * moves the focus to the control in it, so the keyboard lands on what is wrong and a screen reader reads its error.
 * Bump the count on each try to go on (a send, a save); an error that clears and comes back under the same count stays
 * still. When several are wrong, the first takes the focus, and one that already holds it keeps it.
 */
export function useShake<T extends HTMLElement>(trigger: number, enabled = true) {
  const node = useRef<T>(null);
  const shaken = useRef(trigger);
  // Only a new shake or unmounting cancels the mark's removal: an error fixed mid-shake must not leave it on.
  const unmark = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(unmark.current), []);
  useEffect(() => {
    if (!enabled || trigger === 0 || trigger === shaken.current) return;
    shaken.current = trigger;
    const el = node.current;
    if (!el) return;
    // Taking the mark off and reading the layout lets a shake still running start again.
    el.removeAttribute('data-shake');
    void el.offsetWidth;
    el.setAttribute('data-shake', 'true');
    if (!document.activeElement?.closest('[data-shake="true"]')) {
      // In a radio group, the picked radio holds the group's Tab stop.
      const control =
        el.querySelector<HTMLElement>('input:checked:not(:disabled)') ??
        el.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
      control?.focus();
    }
    clearTimeout(unmark.current);
    unmark.current = setTimeout(() => el.removeAttribute('data-shake'), 500);
  }, [trigger, enabled]);
  return node;
}

/** Outside a form, a tick box and a switch also turn with Enter, as a key does. In a form, Enter still sends it. */
function turnOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter' || event.defaultPrevented || event.currentTarget.form) return;
  event.preventDefault();
  event.currentTarget.click();
}

const TICK = 'M4 12 9 17 20 6';
const DASH = 'M5 12H19';

interface ControlBase extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'checked' | 'defaultChecked' | 'onChange' | 'children'
> {
  /** The words beside the control, read out as its name. */
  label: ReactNode;
  /** A grey line under the words, read out after the name. */
  subtext?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  ref?: Ref<HTMLInputElement>;
}

/** The row round a tick box or a switch: the control, its words, an error under them, and the shake. */
function ControlRow({
  kind,
  placement = 'start',
  label,
  subtext,
  error,
  shake = 0,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  className,
  id,
  onKeyDown,
  'aria-describedby': describedBy,
  children,
  ...rest
}: ControlBase & {
  kind: 'checkbox' | 'switch';
  placement?: 'start' | 'end' | undefined;
  error?: ReactNode;
  shake?: number;
  children: ReactNode;
}) {
  const own = useId();
  const inputId = id ?? own;
  const ids = { label: `${inputId}-label`, sub: `${inputId}-sub`, error: `${inputId}-error` };
  const message = error && error !== true ? error : null;
  const holder = useShake<HTMLDivElement>(shake, Boolean(error));
  return (
    <div ref={holder} className={cx('kit-shake', className)}>
      <label className="kit-control-row" data-placement={placement} data-disabled={disabled || undefined}>
        <span className="kit-control-spot">
          <input
            id={inputId}
            type="checkbox"
            role={kind === 'switch' ? 'switch' : undefined}
            className="kit-control-input"
            checked={checked}
            defaultChecked={checked === undefined ? defaultChecked : undefined}
            disabled={disabled}
            aria-labelledby={ids.label}
            aria-describedby={
              [describedBy, subtext && ids.sub, message && ids.error].filter(Boolean).join(' ') || undefined
            }
            aria-invalid={error ? true : undefined}
            onChange={(event) => onCheckedChange?.(event.currentTarget.checked)}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              turnOnEnter(event);
            }}
            {...rest}
          />
          {children}
        </span>
        <span className="kit-control-words">
          <span id={ids.label} className="kit-control-label">
            {label}
          </span>
          {subtext && (
            <span id={ids.sub} className="kit-control-sub">
              {subtext}
            </span>
          )}
        </span>
      </label>
      {message && (
        <p id={ids.error} className="kit-control-error" data-indent={placement === 'start' || undefined}>
          {message}
        </p>
      )}
    </div>
  );
}

export interface CheckboxProps extends ControlBase {
  /** Some of what it stands for is ticked: shows a dash, and is read out as mixed. */
  indeterminate?: boolean;
  /** What is missing: turns an empty box's edge amber. A sentence is shown under the words; true only colours it. */
  error?: ReactNode;
  /** Bump it on each try to go on: the box shakes while it is still wrong. */
  shake?: number;
}

/** A tick box with its words. Works with checked and onCheckedChange, or on its own with defaultChecked. */
export function Checkbox({ indeterminate = false, ...rest }: CheckboxProps) {
  const spot = useRef<HTMLSpanElement>(null);
  // Part-ticked has no attribute: it is set on the input itself.
  useEffect(() => {
    const input = spot.current?.parentElement?.querySelector('input');
    if (input) input.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <ControlRow kind="checkbox" {...rest}>
      <span ref={spot} className="kit-check" aria-hidden>
        <svg className="kit-check-preview" viewBox="0 0 24 24">
          <path d={TICK} />
        </svg>
        <svg viewBox="0 0 24 24">
          <path className="kit-check-tick" d={TICK} />
          <path className="kit-check-dash" d={DASH} />
        </svg>
      </span>
    </ControlRow>
  );
}

export interface SwitchProps extends ControlBase {
  /** start: the switch, then its words. end: the words, and the switch at the row's right end. */
  placement?: 'start' | 'end';
}

/** On or off, for a setting that takes effect at once. Read out as a switch. */
export function Switch({ placement, ...rest }: SwitchProps) {
  return (
    <ControlRow kind="switch" placement={placement} {...rest}>
      <span className="kit-switch" aria-hidden>
        <span className="kit-switch-knob" />
      </span>
    </ControlRow>
  );
}

interface RadioContext {
  name: string;
  value: string | undefined;
  pick: (value: string) => void;
  disabled: boolean;
  invalid: boolean;
}

const RadioGroupContext = createContext<RadioContext | null>(null);

export interface RadioGroupProps {
  /** What is being picked: shown over the picks and read out as the group's name. */
  label: ReactNode;
  /** Keep the label for screen readers only, when the line above already says it. */
  hideLabel?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** The form name; one is made when left out. */
  name?: string;
  disabled?: boolean;
  required?: boolean;
  /** What is missing: turns the empty circles' edges amber. A sentence is shown under the picks. */
  error?: ReactNode;
  /** Bump it on each try to go on: the group shakes while nothing is picked. */
  shake?: number;
  children: ReactNode;
  className?: string;
}

/** One of a few, as round picks under a label. The arrow keys move the pick, as in any form. */
export function RadioGroup({
  label,
  hideLabel,
  value,
  defaultValue,
  onValueChange,
  name,
  disabled = false,
  required,
  error,
  shake = 0,
  children,
  className,
}: RadioGroupProps) {
  const base = useId();
  const ids = { label: `${base}-label`, error: `${base}-error` };
  const [own, setOwn] = useState(defaultValue);
  const message = error && error !== true ? error : null;
  const holder = useShake<HTMLDivElement>(shake, Boolean(error));
  const context: RadioContext = {
    name: name ?? base,
    value: value ?? own,
    pick: (next) => {
      setOwn(next);
      onValueChange?.(next);
    },
    disabled,
    invalid: Boolean(error),
  };
  return (
    <div ref={holder} className={cx('kit-shake', className)}>
      <div
        role="radiogroup"
        aria-labelledby={ids.label}
        aria-describedby={message ? ids.error : undefined}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        className="kit-control-group"
      >
        <div id={ids.label} className={hideLabel ? 'kit-sr' : 'kit-control-legend'}>
          {label}
        </div>
        <div className="kit-control-list">
          <RadioGroupContext.Provider value={context}>{children}</RadioGroupContext.Provider>
        </div>
      </div>
      {message && (
        <p id={ids.error} className="kit-control-error">
          {message}
        </p>
      )}
    </div>
  );
}

export interface RadioProps {
  value: string;
  label: ReactNode;
  subtext?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** One round pick inside a RadioGroup. */
export function Radio({ value, label, subtext, disabled, className }: RadioProps) {
  const group = useContext(RadioGroupContext);
  const base = useId();
  const ids = { label: `${base}-label`, sub: `${base}-sub` };
  if (!group) throw new Error('A Radio sits inside a RadioGroup.');
  const off = disabled || group.disabled;
  return (
    <label className={cx('kit-control-row', className)} data-disabled={off || undefined}>
      <span className="kit-control-spot">
        <input
          type="radio"
          className="kit-control-input"
          name={group.name}
          value={value}
          checked={group.value === value}
          disabled={off}
          aria-labelledby={ids.label}
          aria-describedby={subtext ? ids.sub : undefined}
          // The group carries aria-invalid; a radio itself has none, so the amber edge reads this.
          data-invalid={group.invalid || undefined}
          onChange={() => group.pick(value)}
        />
        <span className="kit-radio" aria-hidden>
          <span className="kit-radio-preview" />
          <span className="kit-radio-dot" />
        </span>
      </span>
      <span className="kit-control-words">
        <span id={ids.label} className="kit-control-label">
          {label}
        </span>
        {subtext && (
          <span id={ids.sub} className="kit-control-sub">
            {subtext}
          </span>
        )}
      </span>
    </label>
  );
}

type Side = 'top' | 'bottom';
type Align = 'start' | 'end';

function Chevron(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Closes a panel when a press lands outside the element that holds it and its key. */
function usePressOutside(holder: { current: HTMLElement | null }, open: boolean, close: () => void) {
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!holder.current?.contains(event.target as Node)) latest.current();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [holder, open]);
}

/** The room a panel keeps from the window's edge. */
const EDGE = 8;

/**
 * Opens a menu or a popover's panel in the page's top layer, so no box round its key can crop or cover it, and keeps
 * it beside its key: on the side asked for, the other side when only that one has room, and always inside the window.
 * It follows the key through a scroll or a resize.
 */
function useFloat(
  open: boolean,
  key: { current: HTMLElement | null },
  panel: { current: HTMLElement | null },
  { side, align, gap }: { side: Side; align: Align; gap: number },
) {
  useLayoutEffect(() => {
    const el = panel.current;
    const anchor = key.current;
    if (!open || !el || !anchor) return;
    if (el.showPopover && !el.matches(':popover-open')) el.showPopover();
    const place = () => {
      const at = anchor.getBoundingClientRect();
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const tall = el.offsetHeight;
      const wide = el.offsetWidth;
      const below = height - at.bottom - gap - EDGE;
      const above = at.top - gap - EDGE;
      const up = side === 'top' ? above >= tall || above >= below : below < tall && above > below;
      const top = up ? at.top - gap - tall : at.bottom + gap;
      const left = align === 'end' ? at.right - wide : at.left;
      el.style.top = `${Math.round(Math.max(EDGE, Math.min(top, height - EDGE - tall)))}px`;
      el.style.left = `${Math.round(Math.max(EDGE, Math.min(left, width - EDGE - wide)))}px`;
      el.dataset.side = up ? 'top' : 'bottom';
    };
    place();
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    window.addEventListener('resize', follow);
    // Caught on the way down, so a scroll inside any box moves it too.
    window.addEventListener('scroll', follow, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [open, key, panel, side, align, gap]);
}

export interface MenuAction {
  id: string;
  label: ReactNode;
  /** A line icon before the words. */
  icon?: ReactNode;
  /** Grey words at the right: a shortcut, a count. */
  hint?: ReactNode;
  /** danger: for what deletes or cannot be taken back. */
  tone?: 'danger';
  disabled?: boolean;
  onSelect?: () => void;
}

/** A hairline between groups of actions. */
export interface MenuLine {
  id: string;
  line: true;
}

export interface MenuProps {
  /** The key's words, or its name when it shows only an icon. */
  label: string;
  items: readonly (MenuAction | MenuLine)[];
  /** An icon key: only the icon shows, and label is its tip. */
  icon?: ReactNode;
  /** The key's look; a menu key is secondary unless told otherwise. */
  look?: ButtonLook;
  align?: Align;
  side?: Side;
  className?: string;
}

/** A key that opens a short list of actions. */
export function Menu({ label, items, icon, look, align = 'start', side = 'bottom', className }: MenuProps) {
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const start = useRef<'first' | 'last' | 'list'>('list');
  const listId = `${useId()}-menu`;

  const actions = () => [
    ...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []),
  ];
  const show = (focus: 'first' | 'last' | 'list') => {
    start.current = focus;
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) key.current?.focus();
  };
  usePressOutside(holder, open, () => setOpen(false));
  useFloat(open, key, list, { side, align, gap: 6 });

  // Opened from the keyboard, an action takes the focus; opened with a pointer, the list does.
  useLayoutEffect(() => {
    if (!open || !list.current) return;
    const all = [...list.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')];
    const target = start.current === 'first' ? all[0] : start.current === 'last' ? all.at(-1) : list.current;
    target?.focus();
  }, [open]);

  const onKeyKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    show(event.key === 'ArrowDown' ? 'first' : 'last');
  };

  const onListKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    const all = actions();
    if (!all.length) return;
    const at = all.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowDown') next = all[(at + 1) % all.length];
    else if (event.key === 'ArrowUp') next = at <= 0 ? all.at(-1) : all[at - 1];
    else if (event.key === 'Home') next = all[0];
    else if (event.key === 'End') next = all.at(-1);
    else if (event.key.length === 1 && /\S/.test(event.key)) {
      // A first letter goes to the next action that starts with it.
      const letter = event.key.toLowerCase();
      const order = [...all.slice(at + 1), ...all.slice(0, at + 1)];
      next = order.find((item) => item.textContent?.trim().toLowerCase().startsWith(letter));
    }
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  const keyProps = {
    ref: key,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open,
    'aria-controls': open ? listId : undefined,
    // A key pressed from the keyboard clicks with no pointer behind it (detail 0).
    onClick: (event: { detail: number }) => (open ? close(false) : show(event.detail === 0 ? 'first' : 'list')),
    onKeyDown: onKeyKey,
  };

  return (
    <div ref={holder} className={cx('kit-menu', className)}>
      {icon ? (
        <IconButton label={label} tip={open ? false : 'top'} {...keyProps}>
          {icon}
        </IconButton>
      ) : (
        <Button {...look} {...keyProps}>
          {label}
          <Chevron className="kit-menu-chevron" />
        </Button>
      )}
      {open && (
        <div
          ref={list}
          id={listId}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          popover="manual"
          className="kit-menu-list"
          data-align={align === 'end' ? 'end' : undefined}
          onKeyDown={onListKey}
        >
          {items.map((item, index) =>
            'line' in item ? (
              <div key={item.id} role="separator" className="kit-menu-line" />
            ) : (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className="kit-menu-item"
                data-tone={item.tone}
                aria-disabled={item.disabled || undefined}
                // The hint, a shortcut or a count, is read after the name, not as part of it.
                aria-labelledby={`${listId}-${index}`}
                aria-describedby={item.hint ? `${listId}-${index}-hint` : undefined}
                onClick={() => {
                  if (item.disabled) return;
                  close(true);
                  item.onSelect?.();
                }}
              >
                {item.icon}
                <span id={`${listId}-${index}`}>{item.label}</span>
                {item.hint && (
                  <span id={`${listId}-${index}-hint`} className="kit-menu-hint">
                    {item.hint}
                  </span>
                )}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export interface PopoverProps {
  /** The key's words, or its name when it shows only an icon. */
  label: string;
  /** The panel's heading, read out as its name. */
  title: string;
  /** Hide the heading when the panel's first line already says it; it is still read out. */
  hideTitle?: boolean;
  children: ReactNode;
  /** An icon key: only the icon shows, and label is its tip. */
  icon?: ReactNode;
  look?: ButtonLook;
  align?: Align;
  side?: Side;
  className?: string;
}

/** A key that opens a small panel: a few lines, a setting or two. */
export function Popover({
  label,
  title,
  hideTitle,
  children,
  icon,
  look,
  align = 'start',
  side = 'bottom',
  className,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const own = useId();
  const ids = { panel: `${own}-panel`, title: `${own}-title` };
  usePressOutside(holder, open, () => setOpen(false));
  useFloat(open, key, panel, { side, align, gap: 8 });

  // Open, the panel holds the focus: its first control, or the panel itself.
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    const first = panel.current.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current).focus();
  }, [open]);

  const keyProps = {
    ref: key,
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': open,
    'aria-controls': open ? ids.panel : undefined,
    onClick: () => setOpen((now) => !now),
  };

  return (
    <div
      ref={holder}
      className={cx('kit-popover', className)}
      onBlur={(event) => {
        // The focus moved on past the panel: it closes behind it.
        if (open && event.relatedTarget && !holder.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {icon ? (
        <IconButton label={label} tip={open ? false : 'top'} {...keyProps}>
          {icon}
        </IconButton>
      ) : (
        <Button {...look} {...keyProps}>
          {label}
        </Button>
      )}
      {open && (
        <div
          ref={panel}
          id={ids.panel}
          role="dialog"
          aria-labelledby={ids.title}
          tabIndex={-1}
          popover="manual"
          className="kit-popover-panel"
          data-align={align === 'end' ? 'end' : undefined}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            setOpen(false);
            key.current?.focus();
          }}
        >
          <p id={ids.title} className={hideTitle ? 'kit-sr' : 'kit-popover-title'}>
            {title}
          </p>
          {children}
        </div>
      )}
    </div>
  );
}

export interface DisclosureProps {
  /** The row's words. */
  summary: ReactNode;
  /** Grey words at the right of the row: a count, a date. */
  hint?: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Wraps the row in a heading of this level, so a list of them reads as an outline. */
  level?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/** A row that opens to show more under it. */
export function Disclosure({
  summary,
  hint,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  level,
  className,
}: DisclosureProps) {
  const [own, setOwn] = useState(defaultOpen);
  const shown = open ?? own;
  const base = useId();
  const ids = { button: `${base}-button`, panel: `${base}-panel` };
  const Heading = level ? (`h${level}` as const) : null;

  const button = (
    <button
      type="button"
      id={ids.button}
      className="kit-disclosure-button"
      aria-expanded={shown}
      aria-controls={ids.panel}
      onClick={() => {
        setOwn(!shown);
        onOpenChange?.(!shown);
      }}
    >
      <span className="kit-disclosure-summary">{summary}</span>
      {hint && <span className="kit-disclosure-hint">{hint}</span>}
      <Chevron className="kit-disclosure-chevron" />
    </button>
  );

  return (
    <div className={cx('kit-disclosure', className)} data-open={shown}>
      {Heading ? <Heading className="kit-disclosure-heading">{button}</Heading> : button}
      <div id={ids.panel} role="region" aria-labelledby={ids.button} className="kit-disclosure-panel" inert={!shown}>
        <div className="kit-disclosure-in">
          <div className="kit-disclosure-body">{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Copies words to the clipboard and answers whether it worked. The clipboard is only open to a secure page (https or
 * localhost) and to a frame allowed to write to it, so a page served over plain http, or a part shown in someone
 * else's frame, falls back to the older copy command.
 */
export function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => copyByCommand(text));
  }
  return Promise.resolve(copyByCommand(text));
}

function copyByCommand(text: string) {
  const before = document.activeElement;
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
    area.remove();
    // The copy took the focus away for a moment: it goes back where it was.
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
  }
}

/** How long a copy key says Copied. */
const COPIED_FOR = 1500;

function CopyGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
      className={cx('kit-copy-glyph', props.className)}
    >
      {/* Drawn a step inside its box, like the icons beside it, so the words sit as far from it as from any other. */}
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15c-1.1 0-2-.9-2-2V5c0-1.1.9-2 2-2h8c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CheckGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M4 12l5 5L20 6" />
    </svg>
  );
}

export interface CopyButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'>, ButtonLook {
  /** What goes to the clipboard. */
  text: string;
  /** The key's words. Leave out for an icon key. */
  label?: string;
  copiedLabel?: string;
  /** An icon key's name, read out and shown as its tip. */
  name?: string;
  onCopied?: () => void;
  ref?: Ref<HTMLButtonElement>;
}

/** A key that copies, and says so for a moment. Nothing changes when the copy fails. */
export function CopyButton({
  text,
  label,
  copiedLabel = 'Copied',
  name = 'Copy',
  onCopied,
  variant,
  size,
  wide,
  className,
  ...rest
}: CopyButtonProps) {
  // What was copied last, so a key given other text says Copy again at once.
  const [taken, setTaken] = useState<string | null>(null);
  const copied = taken === text;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = () => {
    if (copied) return;
    void copyText(text).then((done) => {
      if (!done) return;
      setTaken(text);
      onCopied?.();
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTaken(null), COPIED_FOR);
    });
  };
  const status = (
    <span role="status" className="kit-sr">
      {copied ? copiedLabel : ''}
    </span>
  );

  if (!label) {
    return (
      <>
        <IconButton
          label={copied ? copiedLabel : name}
          className={cx('kit-copy', className)}
          data-copied={copied}
          onClick={copy}
          {...rest}
        >
          <span className="kit-copy-icon">
            <CopyGlyph data-shown={!copied} />
            <CheckGlyph className="kit-copy-done" data-shown={copied} />
          </span>
        </IconButton>
        {status}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        {...buttonLook({ variant, size, wide }, cx('kit-copy', className))}
        data-copied={copied}
        onClick={copy}
        {...rest}
      >
        {/* Both faces share one spot, so the key keeps the width of the longer words. */}
        <span className="kit-copy-faces">
          <span className="kit-copy-face" data-shown={!copied} aria-hidden={copied || undefined}>
            <CopyGlyph />
            {label}
          </span>
          <span className="kit-copy-face kit-copy-done" data-shown={copied} aria-hidden={!copied || undefined}>
            <CheckGlyph />
            {copiedLabel}
          </span>
        </span>
      </button>
      {status}
    </>
  );
}

export interface MeterProps {
  /** From 0 to 1. */
  value: number;
  /** What it measures, read out. */
  label: string;
  /** meter, the default: a reading, such as a share of a limit. progress: how far a task has got. */
  kind?: 'meter' | 'progress';
  className?: string;
}

/** A meter or progress bar: a reading, never a key. */
export function Meter({ value, label, kind = 'meter', className }: MeterProps) {
  const share = Math.min(1, Math.max(0, value));
  return (
    <div
      role={kind === 'progress' ? 'progressbar' : 'meter'}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className={cx('kit-meter', className)}
    >
      <span style={{ '--kit-share': share } as CSSProperties} />
    </div>
  );
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

/** The card a part sits in. */
export function Card({ className, ...rest }: CardProps) {
  return <div className={cx('kit-card', className)} {...rest} />;
}

/** Whether the person has asked for less motion; read after the first paint, and followed when it changes. */
function useReducedMotion() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setCalm(query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);
  return calm;
}

/** Keeps something on screen for `ms` after it is told to go, so it can leave with motion: [mounted, leaving]. */
function useLeaving(shown: boolean, ms: number): [boolean, boolean] {
  const [mounted, setMounted] = useState(shown);
  if (shown && !mounted) setMounted(true);
  useEffect(() => {
    if (shown || !mounted) return;
    const timer = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(timer);
  }, [shown, mounted, ms]);
  return [mounted, mounted && !shown];
}

/** Says a line once through a live region; the same line again gets a trailing space, so it is said again. */
function useSay(): [string, (text: string) => void] {
  const [told, setTold] = useState('');
  const say = useCallback((text: string) => setTold((before) => (before === text ? `${text} ` : text)), []);
  return [told, say];
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function CloseGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden
      {...props}
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

/** A fail or a warning is "!", never ×. */
function BangGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      aria-hidden
      {...props}
    >
      <path d="M12 4.5v10" />
      <path d="M12 19.5h.01" strokeWidth={3} />
    </svg>
  );
}

function GripGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </svg>
  );
}

/** Words for a live region: empty on the first paint, then the words, since a region that is born full is often not read. */
function useLateWords(words: string) {
  const [shown, setShown] = useState('');
  useEffect(() => setShown(words), [words]);
  return shown;
}

const SPINNER_BARS = [0, 1, 2, 3, 4, 5, 6, 7];

export interface SpinnerProps extends SVGProps<SVGSVGElement> {
  /** Read out as a status when the spinner stands alone. Leave out inside something that already says it is busy. */
  label?: string;
  /** Its width and height, 16 by default. In a key it takes the key's icon size. */
  size?: number;
}

/** Eight bars fading in turn: work under way. It takes the colour and the size of the words beside it. */
export function Spinner({ label, size, className, style, ...rest }: SpinnerProps) {
  const said = useLateWords(label ?? '');
  const bars = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={cx('kit-spinner', className)}
      style={size ? ({ '--kit-spinner-size': `${size}px`, ...style } as CSSProperties) : style}
      {...rest}
    >
      {SPINNER_BARS.map((bar) => (
        <line
          key={bar}
          x1="12"
          y1="2"
          x2="12"
          y2="6.5"
          transform={`rotate(${bar * 45} 12 12)`}
          style={{ '--kit-bar': bar } as CSSProperties}
        />
      ))}
    </svg>
  );
  if (!label) return bars;
  return (
    <span role="status" className="kit-spinner-status">
      {bars}
      <span className="kit-sr">{said}</span>
    </span>
  );
}

/** How long the loader stays to fade once the work is over. */
const LOADER_LEAVE = 320;
/** The strokes that make one light: enough that it widens and changes colour as one smooth line. */
const LOADER_STROKES = 32;
/** The share of a light, from its tail, that fades in. The rest is solid, so the round end is one with its line. */
const LOADER_FADE = 0.62;
/** How far a light reaches, in hundredths of the way round: alone, and as one of two. */
const LOADER_REACH = { 1: 54, 2: 38 } as const;
/** Tail to end. Two lights share them, half each. */
const LOADER_HUES = ['blue', 'violet', 'pink', 'peach'];

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The colour part of the way through a run of the kit's hues. */
function hueAt(hues: string[], t: number) {
  const at = t * (hues.length - 1);
  const from = Math.min(Math.floor(at), hues.length - 2);
  return `color-mix(in srgb, var(--kit-hue-${hues[from + 1]}) ${Math.round((at - from) * 100)}%, var(--kit-hue-${hues[from]}))`;
}

/** The strokes of every light, tail to end. All of a light's strokes end at one point; each is shorter than the last. */
function loaderStrokes(lights: 1 | 2, colour: boolean) {
  return Array.from({ length: lights }, (_, light) => {
    const hues = lights === 1 ? LOADER_HUES : LOADER_HUES.slice(light * 2, light * 2 + 2);
    let under = 0;
    return Array.from({ length: LOADER_STROKES }, (_, index) => {
      const t = index / (LOADER_STROKES - 1);
      const seen = smooth(Math.min((t + 1 / LOADER_STROKES) / LOADER_FADE, 1));
      // What this stroke adds, so that it and those under it come to `seen` together.
      const own = seen === 1 ? 1 : 1 - (1 - seen) / (1 - under);
      under = seen;
      const reach = Math.max(LOADER_REACH[lights] * (1 - t), 0.01);
      return {
        strokeDasharray: `${reach.toFixed(2)} ${(100 - reach).toFixed(2)}`,
        strokeOpacity: Number(own.toFixed(3)),
        strokeLinecap: seen === 1 ? ('round' as const) : ('butt' as const),
        style: {
          '--kit-loader-from': (reach - light * 50).toFixed(2),
          '--kit-loader-grown': smooth(t).toFixed(3),
          ...(colour ? { stroke: hueAt(hues, t) } : {}),
        } as CSSProperties,
      };
    });
  }).flat();
}

export interface LoaderProps {
  /** True while the work runs. Turned off, the light fades and then goes from the page. */
  on?: boolean;
  /** white, the default, or the voice's colours. */
  tone?: 'white' | 'colour';
  /** One light, or two running half a turn apart. */
  lights?: 1 | 2;
  /** small for a 26px tile, medium for 36px, large for 60px. Its corner is the tile's. */
  size?: 'small' | 'medium' | 'large';
  className?: string;
  style?: CSSProperties;
}

/**
 * A light that runs round the edge of the box it stands in, while something is connected, looked up or made. The box
 * needs `position: relative`. It is hidden from screen readers: the words beside it say what is under way.
 */
export function Loader({ on = true, tone = 'white', lights = 1, size = 'medium', className, style }: LoaderProps) {
  const [mounted, leaving] = useLeaving(on, LOADER_LEAVE);
  const strokes = useMemo(() => loaderStrokes(lights, tone === 'colour'), [lights, tone]);
  if (!mounted) return null;
  return (
    <svg
      aria-hidden
      className={cx('kit-loader', className)}
      data-on={!leaving}
      data-size={size}
      data-lights={lights}
      style={style}
    >
      {strokes.map((stroke, index) => (
        <rect key={index} pathLength={100} {...stroke} />
      ))}
    </svg>
  );
}

export type GlowCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface CornerGlowLook {
  /** The corner of the card it goes round. */
  corner?: GlowCorner;
  /** One to seven colours along the stroke, from the end of the upright side to the end of the level one. Any CSS colour. */
  colours?: readonly string[];
  /** How far the stroke runs along each side of the corner, in px. */
  length?: number;
  /** How far the glow comes into the card, in px. */
  reach?: number;
  /** 0 to 1. */
  strength?: number;
  /** 0 is a smooth glow, 1 a rough one. */
  grain?: number;
  /** How long one wave takes, in seconds. */
  pulse?: number;
  /** How thick the stroke is, in px. */
  stroke?: number;
}

/** The look of a corner glow that is told nothing: the voice's colours, round the card's last corner. */
export const CORNER_GLOW: Required<CornerGlowLook> = {
  corner: 'bottom-right',
  colours: ['var(--kit-hue-peach)', 'var(--kit-hue-pink)', 'var(--kit-hue-violet)', 'var(--kit-hue-blue)'],
  length: 200,
  reach: 70,
  strength: 0.75,
  grain: 0.6,
  pulse: 7,
  stroke: 1.5,
};

/** How long the glow stays to fade once it is turned off. */
const GLOW_LEAVE = 320;
/** The most crests drawn at once: two waves of three, one settling as the next rises, and room to spare. */
const GLOW_CRESTS = 8;
/** The colours are read into this many steps, which land on every colour of a list of two, three, four or seven. */
const GLOW_STEPS = 7;

type GlowCrest = [from: number, to: number, width: number, height: number, wait: number];

/**
 * The waves. A place on the stroke runs from -1 (the end of the upright side) through 0 (the corner) to 1 (the end of
 * the level side). A crest goes from one place to another; its wait is a share of the wave. `way` is 1 or -1.
 */
const GLOW_WAVES: ((way: number) => GlowCrest[])[] = [
  // One crest goes round the corner.
  (way) => [[-0.8 * way, 0.75 * way, 0.3, 1, 0]],
  // Two part at the corner.
  () => [
    [0, 0.72, 0.24, 0.9, 0],
    [0, -0.72, 0.24, 0.9, 0.06],
  ],
  // Two meet at it.
  () => [
    [0.85, 0.08, 0.24, 0.85, 0],
    [-0.85, -0.08, 0.24, 0.85, 0.08],
  ],
  // Three small ones follow each other.
  (way) => [
    [-0.5 * way, 0.45 * way, 0.13, 0.95, 0],
    [-0.6 * way, 0.3 * way, 0.12, 0.7, 0.14],
    [-0.7 * way, 0.1 * way, 0.11, 0.5, 0.28],
  ],
  // One wide one swells where it is.
  (way) => [[0.12 * way, -0.08 * way, 0.52, 0.95, 0]],
  // One side rises, then the other answers.
  (way) => [
    [-0.42 * way, -0.3 * way, 0.2, 0.75, 0],
    [0.4 * way, 0.28 * way, 0.26, 1, 0.3],
  ],
];

const GLOW_VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const GLOW_FRAGMENT = `
precision highp float;
uniform vec2 uView, uBox, uFlip, uLength;
uniform float uScale, uRadius, uReach, uStrength, uGrain, uStroke, uTime;
uniform vec4 uCrest[${GLOW_CRESTS}];
uniform vec3 uLab[${GLOW_STEPS}];

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
}
vec3 toSrgb(vec3 c){
  float l=c.x+.3963377774*c.y+.2158037573*c.z, m=c.x-.1055613458*c.y-.0638541728*c.z, s=c.x-.0894841775*c.y-1.291485548*c.z;
  l*=l*l; m*=m*m; s*=s*s;
  vec3 r=clamp(vec3(4.0767416621*l-3.3077115913*m+.2309699292*s, -1.2684380046*l+2.6097574011*m-.3413193965*s, -.0041960863*l-.7034186147*m+1.707614701*s),0.,1.);
  return mix(12.92*r, 1.055*pow(r,vec3(1./2.4))-.055, step(.0031308,r));
}
void main(){
  // q: how far this pixel is from the two sides that make the corner. edge: how far outside the box it is.
  vec2 p=gl_FragCoord.xy/uScale;
  vec2 q=mix(p,uView-p,uFlip);
  vec2 b=abs(q-uBox*.5)-uBox*.5+uRadius;
  float edge=min(max(b.x,b.y),0.)+length(max(b,0.))-uRadius;

  // The corner unfolded into a straight line: n is the place along the stroke, d how deep in the card.
  float r=sqrt(dot(q,q)+uRadius*uRadius*.3);
  float s=(q.x*q.x-q.y*q.y)/r;
  vec2 inv=1./max(q,vec2(.5)); inv*=inv;
  float d=pow(dot(inv*inv,vec2(1.)),-.25);
  // A glow deep for its length opens out as it goes in, or it would be a beam across the card.
  float fan=d*clamp(3.*uReach/max(uLength.x,uLength.y)-1.05,0.,3.);
  float n=s/((s>0.?uLength.x:uLength.y)+fan);
  float ends=1.-smoothstep(.1,1.,abs(n));

  // The crests add up, and each widens as it leaves the edge.
  float wave=0., tint=0., spread=d*1.3/max(uLength.x,uLength.y);
  for(int i=0;i<${GLOW_CRESTS};i++){
    float w=uCrest[i].y+spread, x=(n-uCrest[i].x)/w, e=uCrest[i].z*sqrt(uCrest[i].y/w)*exp(-x*x);
    wave+=e; tint+=e*uCrest[i].w;
  }
  wave*=.75+.5*noise(vec2(n*3.5,uTime*.22));
  wave=1.-exp(-1.5*wave);

  // The grain throws the glow about, further the deeper it is, so it breaks up as it fades.
  vec2 cell=floor(gl_FragCoord.xy/max(1.,floor(uScale*.75)));
  float g1=hash(cell), g2=hash(cell+71.7);
  float far=d+(g1-.5)*uGrain*(3.+d*1.1);
  float h=uReach*(.14+.86*wave)*(.35+.65*ends);
  float glow=exp(-pow(max(far,0.)/h,1.15)*2.6)*ends*(.16+.74*wave);
  glow*=1.+(g2-.5)*uGrain*.9;
  // It is gone before the canvas ends, so it is never cut.
  vec2 rest=uView-q;
  glow*=smoothstep(0.,.15,min(rest.x/uView.x,rest.y/uView.y));

  float aa=.6/uScale;
  float line=1.-smoothstep(uStroke*.5-aa,uStroke*.5+aa,abs(edge+uStroke*.5));
  line*=step(min(q.x,q.y),min(uBox.x-q.x,uBox.y-q.y))*sqrt(ends)*(.55+.45*wave);

  float at=${GLOW_STEPS - 1}.*clamp(.5+.6*n+tint*.16+(noise(vec2(n*2.,9.+uTime*.12))-.5)*.3-d/uReach*.12,0.,1.);
  vec3 lab=vec3(0.);
  for(int i=0;i<${GLOW_STEPS};i++) lab+=uLab[i]*max(0.,1.-abs(at-float(i)));
  float a=(1.-(1.-clamp(glow,0.,1.))*(1.-line))*uStrength*(1.-smoothstep(-aa,aa,edge));
  gl_FragColor=vec4(toSrgb(lab)*a,a);
}`;

interface GlowPainter {
  gl: WebGLRenderingContext;
  at: (name: string) => WebGLUniformLocation | null;
}
/** A browser gives a page only a few WebGL canvases, so every glow is painted on this one and copied to its own. */
let glowPainter: GlowPainter | null | undefined;

function getGlowPainter() {
  if (glowPainter !== undefined) return glowPainter;
  glowPainter = null;
  const gl = document.createElement('canvas').getContext('webgl', { premultipliedAlpha: true, antialias: false });
  const program = gl?.createProgram();
  if (!gl || !program) return glowPainter;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, GLOW_VERTEX],
    [gl.FRAGMENT_SHADER, GLOW_FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return glowPainter;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return glowPainter;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // The browser may take the canvas back, after a sleep for one. The next glow to paint makes a new one.
  gl.canvas.addEventListener('webglcontextlost', () => (glowPainter = undefined), { once: true });
  const found = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name) ?? null;
  };
  glowPainter = { gl, at };
  return glowPainter;
}

/** The colours as the browser reads them on this element, a kit value included, in even steps of OKLab. */
function glowColours(on: HTMLElement, colours: readonly string[]) {
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const labs = (colours.length ? colours : CORNER_GLOW.colours).map((colour) => {
    on.style.color = '';
    on.style.color = colour;
    if (!ink) return [0, 0, 0];
    ink.fillStyle = getComputedStyle(on).color;
    ink.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = Array.from(ink.getImageData(0, 0, 1, 1).data, (part) =>
      part <= 10 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4,
    );
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  });
  on.style.color = '';
  return Array.from({ length: GLOW_STEPS }, (_, step) => {
    const place = (step / (GLOW_STEPS - 1)) * (labs.length - 1);
    const from = labs[Math.floor(place)] ?? [];
    const to = labs[Math.ceil(place)] ?? [];
    return [0, 1, 2].map((part) => (from[part] ?? 0) + ((to[part] ?? 0) - (from[part] ?? 0)) * (place % 1));
  }).flat();
}

const around = (value: number, share: number) => value * (1 + (Math.random() * 2 - 1) * share);

/** Keeps one canvas painted, on the card it stands in: while it is on screen, about 30 times a second. */
function startGlow(canvas: HTMLCanvasElement) {
  const card = canvas.parentElement;
  const own = canvas.getContext('2d');
  if (!card || !own) return { look: () => {}, stop: () => {} };

  let look = CORNER_GLOW;
  let colours: number[] = [];
  let box = { width: 0, height: 0, radius: 0, scale: 1 };
  let waves: { start: number; lasts: number; tint: number; crests: GlowCrest[] }[] = [];
  let last = -1;
  let next = 0;
  let clock = 0;
  let painted = 0;
  let frame = 0;
  let seen = false;

  /** The reach as it is drawn: never past most of the card. */
  const reachOf = (width: number, height: number) => Math.max(1, Math.min(look.reach, width * 0.8, height * 0.8));

  const measure = () => {
    const css = getComputedStyle(card);
    const [upright = 'bottom', level = 'right'] = look.corner.split('-');
    const border = parseFloat(css.getPropertyValue(`border-${upright}-width`)) || 0;
    // A card with no border has its hairline as a 1px ring round the outside: the stroke goes over that.
    const ring = border ? 0 : 1;
    const width = card.offsetWidth + ring * 2;
    const height = card.offsetHeight + ring * 2;
    const corner = parseFloat(css.getPropertyValue(`border-${upright}-${level}-radius`)) || 0;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    box = { width, height, radius: Math.min(corner + ring, width / 2, height / 2), scale };
    // Room for the stroke, and for the glow until nothing of it is left: the deeper and the rougher, the further it gets.
    const deep = ((reachOf(width, height) * 1.95 + look.grain * 1.5) / (1 - look.grain * 0.55)) * 1.2;
    const room = Math.ceil(Math.max(look.length * 1.15, deep));
    const size = [Math.min(width, room), Math.min(height, room)] as const;
    const pixels = [Math.round(size[0] * scale), Math.round(size[1] * scale)] as const;
    // Setting a canvas's size wipes it, so it is only set when it changes.
    if (canvas.width !== pixels[0]) canvas.width = pixels[0];
    if (canvas.height !== pixels[1]) canvas.height = pixels[1];
    const out = `${-(border || 1)}px`;
    Object.assign(canvas.style, { width: `${size[0]}px`, height: `${size[1]}px` });
    for (const side of ['top', 'right', 'bottom', 'left'])
      canvas.style.setProperty(side, side === upright || side === level ? out : 'auto');
  };

  /** The crests as they stand now: place, width, height and tint, four numbers each. */
  const crestsNow = () => {
    const data = new Float32Array(GLOW_CRESTS * 4).map((_, index) => (index % 4 === 1 ? 1 : 0));
    let at = 0;
    for (const wave of waves)
      for (const [from, to, width, height, wait] of wave.crests) {
        const t = ((clock - wave.start) / wave.lasts - wait) / (1 - wait);
        if (t <= 0 || t >= 1 || at >= GLOW_CRESTS) continue;
        data.set([from + (to - from) * smooth(t), width, height * Math.sin(Math.PI * t) ** 2, wave.tint], at++ * 4);
      }
    return data;
  };

  const paint = (crests: Float32Array) => {
    const painter = getGlowPainter();
    const { width, height } = canvas;
    if (!painter || !width || !height || !colours.length) return;
    const { gl, at } = painter;
    if (gl.canvas.width < width) gl.canvas.width = width;
    if (gl.canvas.height < height) gl.canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(at('uView'), width / box.scale, height / box.scale);
    gl.uniform2f(at('uBox'), box.width, box.height);
    gl.uniform2f(at('uFlip'), look.corner.endsWith('right') ? 1 : 0, look.corner.startsWith('top') ? 1 : 0);
    gl.uniform2f(at('uLength'), Math.min(look.length, box.width * 0.9), Math.min(look.length, box.height * 0.9));
    gl.uniform1f(at('uScale'), box.scale);
    gl.uniform1f(at('uRadius'), box.radius);
    gl.uniform1f(at('uReach'), reachOf(box.width, box.height));
    gl.uniform1f(at('uStrength'), look.strength);
    gl.uniform1f(at('uGrain'), look.grain);
    gl.uniform1f(at('uStroke'), look.stroke);
    gl.uniform1f(at('uTime'), clock);
    gl.uniform4fv(at('uCrest[0]'), crests);
    gl.uniform3fv(at('uLab[0]'), colours);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    own.clearRect(0, 0, width, height);
    own.drawImage(gl.canvas, 0, gl.canvas.height - height, width, height, 0, 0, width, height);
  };

  const startWave = () => {
    const pick = Math.floor(Math.random() * (GLOW_WAVES.length - (last < 0 ? 0 : 1)));
    // Never the same wave twice in a row.
    last = last >= 0 && pick >= last ? pick + 1 : pick;
    const lasts = around(Math.max(look.pulse, 0.5), 0.15);
    // The first one is already on its way up, so a card that just came in is not bare.
    const start = clock > 0 ? clock : -lasts * 0.2;
    const crests = (GLOW_WAVES[last]?.(Math.random() < 0.5 ? -1 : 1) ?? []).map(
      ([from, to, width, height, wait]): GlowCrest => [
        around(from, 0.15),
        around(to, 0.15),
        around(width, 0.25),
        around(height, 0.15),
        wait,
      ],
    );
    waves.push({ start, lasts, tint: Math.random() * 2 - 1, crests });
    // The next rises as this one settles.
    next = start + lasts * 0.8;
  };

  const step = (now: number) => {
    frame = requestAnimationFrame(step);
    const gone = (now - painted) / 1000;
    if (gone < 0.03) return;
    painted = now;
    if (clock >= next) startWave();
    clock += Math.min(gone, 0.1);
    waves = waves.filter((wave) => clock < wave.start + wave.lasts);
    paint(crestsNow());
  };

  // With motion turned down, or in a picture that is held still, it is one calm swell that does not move.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stage = card.closest('[data-still]');
  const isStill = () => calm.matches || Boolean(card.closest('[data-still="true"]'));
  const paintStill = () => {
    const crests = new Float32Array(GLOW_CRESTS * 4).map((_, index) => (index % 4 === 1 ? 1 : 0));
    crests.set([0.05, 0.45, 0.6, 0]);
    paint(crests);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!seen || !colours.length) return;
    if (isStill()) paintStill();
    else frame = requestAnimationFrame(step);
  };

  // A card that grows or folds is painted again in the same frame, so the glow never blinks.
  const resized = new ResizeObserver(() => {
    measure();
    if (!seen) return;
    if (isStill()) paintStill();
    else paint(crestsNow());
  });
  const onScreen = new IntersectionObserver((entries) => {
    seen = entries.at(-1)?.isIntersecting ?? false;
    run();
  });
  const stilled = new MutationObserver(run);
  resized.observe(card);
  onScreen.observe(card);
  if (stage) stilled.observe(stage, { attributes: true, attributeFilter: ['data-still'] });
  calm.addEventListener('change', run);

  return {
    look: (given: CornerGlowLook) => {
      look = { ...CORNER_GLOW, ...given };
      colours = glowColours(canvas, look.colours);
      // A quicker pulse is felt at once, not after the slow wave under way.
      next = Math.min(next, clock + look.pulse * 0.8);
      measure();
      run();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      onScreen.disconnect();
      stilled.disconnect();
      calm.removeEventListener('change', run);
    },
  };
}

export interface CornerGlowProps extends CornerGlowLook {
  /** True while the agent works in the card, or while what it made ready waits for one press. Off, it fades and goes. */
  on?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * A glow round one corner of the card it is put in, while an agent works there on its own or has something ready for one
 * press: part of the card's edge is lit, and a grainy light comes off it in slow waves, never the same one twice in a
 * row. Turn it off on the press, and `.kit-light` confirms what came of it. The card must not cut off what stands over
 * its edge (`overflow: hidden`). It is hidden from screen readers: words in the card say what is under way.
 */
export function CornerGlow({ on = true, className, style, ...look }: CornerGlowProps) {
  const [mounted, leaving] = useLeaving(on, GLOW_LEAVE);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<ReturnType<typeof startGlow> | null>(null);
  // Read by value: a new list of the same colours is the same look, and the wave goes on.
  const given = JSON.stringify(look);

  useEffect(() => {
    if (!mounted || !canvas.current) return;
    const started = startGlow(canvas.current);
    glow.current = started;
    return () => {
      started.stop();
      glow.current = null;
    };
  }, [mounted]);
  useEffect(() => {
    glow.current?.look(JSON.parse(given) as CornerGlowLook);
  }, [mounted, given]);

  if (!mounted) return null;
  return (
    <canvas ref={canvas} aria-hidden className={cx('kit-corner-glow', className)} data-on={!leaving} style={style} />
  );
}

export interface ShimmerProps extends HTMLAttributes<HTMLSpanElement> {
  /** True while the work the words name runs. Turned off, they are plain words. */
  on?: boolean;
  ref?: Ref<HTMLSpanElement>;
}

/** Words for work under way, with a band of light crossing them. */
export function Shimmer({ on = true, className, ...rest }: ShimmerProps) {
  return <span className={cx(on && 'kit-shimmer', className) || undefined} {...rest} />;
}

/** The line a text bone stands in: the bone as tall as the words' letters, its box as tall as their line. */
const SKELETON_LINES = {
  figure: { bone: 28, line: 40 },
  title: { bone: 14, line: 24 },
  row: { bone: 12, line: 20 },
  detail: { bone: 11, line: 18 },
  note: { bone: 10, line: 18 },
} as const;

export type SkeletonLine = keyof typeof SKELETON_LINES;

export interface SkeletonProps {
  /** A bone for a line of words: the kind of line it stands for (a title, a row, a detail…). */
  line?: SkeletonLine;
  /** line, the default: a rounded bar. circle: a picture or an avatar. block: a box, a chart. */
  shape?: 'line' | 'circle' | 'block';
  width?: number | string;
  height?: number | string;
  className?: string;
  style?: CSSProperties;
}

/** A bone: room held for something that is loading, with a slow light through it. Hidden from screen readers. */
export function Skeleton({ line, shape = 'line', width, height, className, style }: SkeletonProps) {
  if (line) {
    const size = SKELETON_LINES[line];
    return (
      <span aria-hidden className="kit-skeleton-line" style={{ width: width ?? '100%', height: size.line }}>
        <span className={cx('kit-skeleton', className)} style={{ width: '100%', height: size.bone, ...style }} />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cx('kit-skeleton', className)}
      data-shape={shape === 'line' ? undefined : shape}
      style={
        shape === 'circle' ? { width: height ?? width, height: height ?? width, ...style } : { width, height, ...style }
      }
    />
  );
}

export interface SkeletonRevealProps {
  loading: boolean;
  /** The bones, laid out like the content they stand for. */
  skeleton: ReactNode;
  children: ReactNode;
  /** Said once while it loads. */
  loadingLabel?: string;
  className?: string;
}

/**
 * The bones while loading, then the content in their place: both share one spot and fade across each other, so
 * nothing moves. The content is drawn the whole time (hidden while loading), so its effects run; anything that loads
 * when it is drawn belongs behind a plain condition instead.
 */
export function SkeletonReveal({
  loading,
  skeleton,
  children,
  loadingLabel = 'Loading',
  className,
}: SkeletonRevealProps) {
  const said = useLateWords(loading ? loadingLabel : '');
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const held = useRef<HTMLElement | null>(null);
  // The content hides while it reloads, which would drop the focus to the page: the reveal holds it, and hands it
  // back to the same control when the content is in again.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (loading && active instanceof HTMLElement && content.current?.contains(active)) {
      held.current = active;
      root.current?.focus({ preventScroll: true });
    } else if (!loading && held.current) {
      const back = held.current;
      held.current = null;
      if (document.activeElement === root.current && back.isConnected) back.focus({ preventScroll: true });
    }
  }, [loading]);
  return (
    <div ref={root} tabIndex={-1} className={cx('kit-reveal', className)} data-state={loading ? 'loading' : 'ready'}>
      <span role="status" className="kit-sr">
        {said}
      </span>
      <div className="kit-reveal-bones" aria-hidden>
        {skeleton}
      </div>
      {/* Hidden by visibility once the fade ends, which takes it from the tab order and a screen reader together. */}
      <div ref={content} className="kit-reveal-content" aria-busy={loading}>
        {children}
      </div>
    </div>
  );
}

/**
 * Holds a loading flag back for its first `delay` ms, so a load that ends quickly never shows bones at all: bones that
 * come and go inside a tenth of a second read as a glitch. Hold back only a reload, when content is already showing;
 * on a first load pass 0, or the content would show empty for that long. There is no shortest time on screen: the
 * reveal's fade already gives the bones their moment.
 */
export function useDelayedLoading(loading: boolean, delay = 0) {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    // Cleared on the way out of loading, not in a cleanup: a delay changed mid-load must not pull bones off screen.
    if (!loading) {
      setElapsed(false);
      return;
    }
    if (delay <= 0) {
      setElapsed(true);
      return;
    }
    const timer = setTimeout(() => setElapsed(true), delay);
    return () => clearTimeout(timer);
  }, [loading, delay]);
  return loading && (delay <= 0 || elapsed);
}

/** Which way a number written as text went, by its figures. */
function figureWay(from: string, to: string): 'up' | 'down' {
  const before = from.replace(/\D/g, '').replace(/^0+/, '');
  const after = to.replace(/\D/g, '').replace(/^0+/, '');
  if (before.length !== after.length) return after.length > before.length ? 'up' : 'down';
  return after >= before ? 'up' : 'down';
}

export interface RollingNumberProps {
  /** The number as the app writes it: "€1,204.50", "3 picked". */
  value: string;
  /** Which way it rolls; read from the figures when left out. */
  way?: 'up' | 'down';
  className?: string;
}

interface RollTurn {
  value: string;
  turn: number;
  way: 'up' | 'down';
  moved: boolean[];
}

/** A number that changes in place: the figures that changed roll in, one after another. The first draw is still. */
export function RollingNumber({ value, way, className }: RollingNumberProps) {
  const [now, setNow] = useState<RollTurn>({ value, turn: 0, way: 'up', moved: [] });
  if (value !== now.value) {
    const before = Array.from(now.value);
    const after = Array.from(value);
    // Lined up from the right, where a number's figures change most.
    const moved = after.map((glyph, at) => before[before.length - after.length + at] !== glyph);
    setNow({ value, turn: now.turn + 1, way: way ?? figureWay(now.value, value), moved });
  }
  const glyphs = Array.from(now.value);
  let order = 0;
  return (
    <span className={cx('kit-roll', className)}>
      <span className="kit-sr">{now.value}</span>
      {glyphs.map((glyph, at) => {
        const place = glyphs.length - at;
        const moves = now.turn > 0 && now.moved[at];
        const delay = moves ? Math.min(order++ * 60, 120) : 0;
        return (
          <span
            key={moves ? `${place}-${now.turn}` : place}
            className="kit-roll-glyph"
            aria-hidden
            data-way={moves ? now.way : undefined}
            style={delay ? { animationDelay: `${delay}ms` } : undefined}
          >
            {glyph}
          </span>
        );
      })}
    </span>
  );
}

export type Tone = 'done' | 'waiting' | 'failed';

/* The windows open now, back to front: the one in front is the last. */
let dialogOrder: readonly string[] = [];
const dialogWatchers = new Set<() => void>();
function setDialogOrder(next: readonly string[]) {
  dialogOrder = next;
  dialogWatchers.forEach((watch) => watch());
}
function watchDialogs(watch: () => void) {
  dialogWatchers.add(watch);
  return () => {
    dialogWatchers.delete(watch);
  };
}
const NO_DIALOGS: readonly string[] = [];

/* The windows in the top layer, back to front: one on its way out is still there, and the page still inert. */
let topDialogs: readonly string[] = [];
function setTopDialogs(next: readonly string[]) {
  topDialogs = next;
  dialogWatchers.forEach((watch) => watch());
}
function leaveTop(id: string) {
  if (topDialogs.includes(id)) setTopDialogs(topDialogs.filter((other) => other !== id));
}

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** A line under the title, read out as the window's description. */
  description?: ReactNode;
  children?: ReactNode;
  /** The keys at the foot: the way out first, the main action last. */
  footer?: ReactNode;
  /** dialog: a card in the middle (a sheet from the foot on a phone). panel: a tall pane from the right. */
  kind?: 'dialog' | 'panel';
  /** A mark over a dialog's title, settling in on every open, in the colour of its tone. */
  icon?: ReactNode;
  tone?: Tone;
  /** A request is running: nothing closes the window until it ends. */
  busy?: boolean;
  closeLabel?: string;
  className?: string;
}

/**
 * A window over the page. It opens in the top layer and holds the focus: the first control in it takes it (or one
 * marked data-autofocus), and it goes back to what opened it on close. Escape, a press on the dim and the close key ask
 * onOpenChange(false); while busy, none of them does.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  kind = 'dialog',
  icon,
  tone,
  busy = false,
  closeLabel = 'Close',
  className,
}: DialogProps) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const leaving = mounted && !open;
  const own = useId();
  const ids = { title: `${own}-title`, text: `${own}-text` };
  const node = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pressedDim = useRef(false);
  const latest = useRef({ open, busy, onOpenChange });
  useLayoutEffect(() => {
    latest.current = { open, busy, onOpenChange };
  });

  const order = useSyncExternalStore(
    watchDialogs,
    () => dialogOrder,
    () => NO_DIALOGS,
  );
  const at = order.indexOf(own);
  // On its way out it keeps the place it had, so its dim does not flash on as it goes.
  const place = useRef({ depth: 0, stacked: false, nested: false });
  if (at >= 0) place.current = { depth: order.length - 1 - at, stacked: order.length > 1, nested: at > 0 };
  const { depth, stacked, nested } = place.current;

  const ask = () => {
    if (!latest.current.busy) latest.current.onOpenChange(false);
  };

  const show = () => {
    const el = node.current;
    if (!el || el.open) return;
    // Read before the scroll lock: a page that did not scroll keeps no room for a scrollbar, so nothing shifts.
    const root = document.documentElement;
    if (!document.querySelector('.kit-dialog[open]')) {
      root.toggleAttribute('data-kit-gutter', window.innerWidth > root.clientWidth);
    }
    el.showModal();
    setTopDialogs([...topDialogs.filter((id) => id !== own), own]);
    const first =
      box.current?.querySelector<HTMLElement>('[data-autofocus]') ?? box.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? box.current)?.focus();
  };

  useLayoutEffect(() => {
    const el = node.current;
    if (!open || !el) return;
    if (!el.open) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    show();
    setDialogOrder([...dialogOrder.filter((id) => id !== own), own]);
    return () => setDialogOrder(dialogOrder.filter((id) => id !== own));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- show reads only refs and own, which never changes.
  }, [open, own]);

  // Closed by the browser while the page still holds it open: it opens again.
  useLayoutEffect(() => {
    if (open) show();
  });

  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    const el = node.current;
    if (el?.open) el.close();
    leaveTop(own);
    setMounted(false);
    const back = opener.current;
    if (back?.isConnected) back.focus({ preventScroll: true });
  };
  const finishLater = useRef(finish);
  finishLater.current = finish;

  useEffect(() => {
    if (!leaving) {
      done.current = false;
      return;
    }
    // In case no animation ends: a hidden tab, or a style that leaves without one.
    const timer = setTimeout(() => finishLater.current(), 450);
    return () => clearTimeout(timer);
  }, [leaving]);

  // Taken away while open: the window goes at once and gives the focus back. A layout cleanup, which runs before
  // React lets go of the dialog's ref.
  useLayoutEffect(
    () => () => {
      const el = node.current;
      const had = !!el?.contains(document.activeElement);
      if (el?.open) el.close();
      leaveTop(own);
      const back = opener.current;
      if (had && back?.isConnected) back.focus({ preventScroll: true });
    },
    [own],
  );

  if (!mounted) return null;

  return (
    <dialog
      ref={node}
      className={cx('kit-dialog', className)}
      data-kind={kind}
      data-state={leaving ? 'closed' : 'open'}
      data-depth={depth}
      data-stacked={(depth === 0 && stacked) || undefined}
      data-nested={nested || undefined}
      aria-labelledby={ids.title}
      aria-describedby={description ? ids.text : undefined}
      aria-busy={busy || undefined}
      data-kit-dialog={own}
      onKeyDown={(event) => {
        // A menu or a popover inside closes first, and says so by taking the key.
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        ask();
      }}
      onCancel={(event) => {
        event.preventDefault();
        ask();
      }}
      onClose={() => {
        const el = node.current;
        // The event comes a moment after the close: a window open again by then stays open.
        if (!el || el.open) return;
        // Closed by the browser itself: a back swipe, a second Escape it would not let the page refuse, a form's
        // dialog method. Mid-request it opens again; otherwise the page hears it.
        if (latest.current.open && latest.current.busy) {
          show();
          return;
        }
        if (latest.current.open) latest.current.onOpenChange(false);
        leaveTop(own);
        setMounted(false);
      }}
      onPointerDown={(event) => {
        pressedDim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a press that began and ended on the dim: a drag out of a field does not close it.
        if (pressedDim.current && event.target === event.currentTarget) ask();
        pressedDim.current = false;
      }}
    >
      <div
        ref={box}
        className="kit-dialog-box"
        tabIndex={-1}
        // On its way out nothing in it answers, not even a key the focus is still on.
        inert={leaving || undefined}
        onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
          if (leaving && event.target === event.currentTarget && /-out$/.test(event.animationName)) finish();
        }}
      >
        <div className="kit-dialog-head">
          {icon && kind === 'dialog' && (
            <span className="kit-dialog-mark" data-tone={tone} aria-hidden>
              {icon}
            </span>
          )}
          <h2 id={ids.title} className="kit-dialog-title">
            {title}
          </h2>
          {description && (
            <p id={ids.text} className="kit-dialog-text">
              {description}
            </p>
          )}
        </div>
        {children && <div className="kit-dialog-body">{children}</div>}
        {footer && <div className="kit-dialog-keys">{footer}</div>}
        {/* Last, so the focus starts on the window's own controls. */}
        <IconButton
          label={closeLabel}
          tip="left"
          className="kit-dialog-close"
          aria-disabled={busy || undefined}
          onClick={ask}
        >
          <CloseGlyph />
        </IconButton>
      </div>
    </dialog>
  );
}

export interface ToastOptions {
  /** A second line, in grey. */
  detail?: string;
  /** done (a green check), waiting (an amber !) or failed (a red !). Plain when left out. */
  tone?: Tone;
  /** One key on the note: Undo, View. Pressing it closes the note. */
  action?: { label: string; onPress: () => void };
  /** How long it stays, in ms (4000). */
  duration?: number;
  /** Stays until closed and dims the page behind it. On for waiting and failed unless set to false. */
  blocking?: boolean;
  /** A note with the same id takes the old one's place. */
  id?: string;
}

interface ToastNote {
  id: string;
  words: string;
  detail?: string | undefined;
  tone?: Tone | undefined;
  action?: { label: string; onPress: () => void } | undefined;
  duration: number;
  blocking: boolean;
  closing: boolean;
  serial: number;
}

const TOAST_FOR = 4000;
const TOAST_LEAVE = 200;
const TOAST_GAP = 8;
const TOAST_PEEK = 10;
const TOAST_SHOWN = 3;

let toastNotes: readonly ToastNote[] = [];
let toastSerial = 0;
const toastWatchers = new Set<() => void>();
const NO_NOTES: readonly ToastNote[] = [];

function setToastNotes(next: readonly ToastNote[]) {
  toastNotes = next;
  toastWatchers.forEach((watch) => watch());
}
function watchToasts(watch: () => void) {
  toastWatchers.add(watch);
  return () => {
    toastWatchers.delete(watch);
  };
}

function showToast(words: string, options: ToastOptions = {}) {
  toastSerial += 1;
  const id = options.id ?? `kit-toast-${toastSerial}`;
  const blocking = options.blocking ?? (options.tone === 'waiting' || options.tone === 'failed');
  const note: ToastNote = {
    id,
    words,
    detail: options.detail,
    tone: options.tone,
    action: options.action,
    duration: blocking ? Infinity : (options.duration ?? TOAST_FOR),
    blocking,
    closing: false,
    serial: toastSerial,
  };
  setToastNotes([note, ...toastNotes.filter((other) => other.id !== id)]);
  return id;
}

function closeToasts(which: (note: ToastNote) => boolean) {
  const going = toastNotes.filter((note) => !note.closing && which(note));
  if (!going.length) return;
  setToastNotes(toastNotes.map((note) => (going.includes(note) ? { ...note, closing: true } : note)));
  const serials = new Set(going.map((note) => note.serial));
  setTimeout(
    () => setToastNotes(toastNotes.filter((note) => !(note.closing && serials.has(note.serial)))),
    TOAST_LEAVE,
  );
}

/**
 * Shows a note at the foot of the window, through the one Toaster on the page, and answers its id. toast.dismiss(id)
 * closes it, or every note when given no id.
 */
export const toast = Object.assign(showToast, {
  dismiss: (id?: string) => closeToasts((note) => id === undefined || note.id === id),
});

interface ToastPlace {
  at: number;
  y: number;
  scale: number;
  height?: number | undefined;
  behind: boolean;
  gone: boolean;
}

function ToastItem({
  note,
  place,
  paused,
  closeLabel,
  onSize,
}: {
  note: ToastNote;
  place: ToastPlace;
  paused: boolean;
  closeLabel: string;
  onSize: (id: string, height: number) => void;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const from = useRef<number | null>(null);
  const left = useRef(note.duration);

  useLayoutEffect(() => {
    const el = content.current;
    if (!el) return;
    const measure = () => onSize(note.id, el.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [note.id, onSize]);

  // Drawn once where it starts, below, then let go to where it belongs, so it rises in.
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  useEffect(() => {
    left.current = note.duration;
  }, [note.serial, note.duration]);
  useEffect(() => {
    if (paused || note.closing || !Number.isFinite(note.duration)) return;
    const began = Date.now();
    const timer = setTimeout(() => toast.dismiss(note.id), Math.max(0, left.current));
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - began;
    };
  }, [paused, note.closing, note.duration, note.id, note.serial]);

  const endSwipe = (keep: boolean) => {
    from.current = null;
    setSwiping(false);
    if (keep) toast.dismiss(note.id);
    else setSwipe(0);
  };

  return (
    <li
      data-toast-id={note.id}
      className="kit-toast"
      data-mounted={mounted}
      data-state={note.closing ? 'closed' : 'open'}
      data-behind={place.behind || undefined}
      data-gone={place.gone || undefined}
      inert={place.gone || undefined}
      data-swiping={swiping || undefined}
      style={
        {
          '--kit-toast-y': `${place.y}px`,
          '--kit-toast-scale': place.scale,
          '--kit-swipe': swipe ? `${swipe}px` : undefined,
          height: place.height || undefined,
          zIndex: 100 - place.at,
        } as CSSProperties
      }
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target as Element).closest('button, a')) return;
        from.current = event.clientY;
        setSwiping(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (from.current !== null) setSwipe(Math.max(0, event.clientY - from.current));
      }}
      onPointerUp={() => {
        if (from.current !== null) endSwipe(swipe > 45);
      }}
      onPointerCancel={() => {
        if (from.current !== null) endSwipe(false);
      }}
    >
      <div ref={content} className="kit-toast-content">
        {note.tone && (
          <span className="kit-toast-mark" data-tone={note.tone} aria-hidden>
            {note.tone === 'done' ? <CheckGlyph /> : <BangGlyph />}
          </span>
        )}
        <div className="kit-toast-words">
          <p className="kit-toast-title">{note.words}</p>
          {note.detail && <p className="kit-toast-detail">{note.detail}</p>}
        </div>
        <div className="kit-toast-keys">
          {note.action && (
            <Button
              size="small"
              onClick={() => {
                note.action?.onPress();
                toast.dismiss(note.id);
              }}
            >
              {note.action.label}
            </Button>
          )}
          <IconButton size="small" label={closeLabel} tip={false} onClick={() => toast.dismiss(note.id)}>
            <CloseGlyph />
          </IconButton>
        </div>
      </div>
    </li>
  );
}

export interface ToasterProps {
  /** The name of the place the notes show, read out when the keyboard reaches it. */
  label?: string;
  closeLabel?: string;
}

/** Where toast() notes show. Put one on the page, once. */
export function Toaster({ label = 'Notifications', closeLabel = 'Close' }: ToasterProps) {
  const notes = useSyncExternalStore(
    watchToasts,
    () => toastNotes,
    () => NO_NOTES,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [polite, sayPolite] = useSay();
  const [urgent, sayUrgent] = useSay();
  const region = useRef<HTMLElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const said = useRef(0);
  const lastPlaces = useRef(new Map<string, ToastPlace>());
  const dialogs = useSyncExternalStore(
    watchDialogs,
    () => dialogOrder,
    () => NO_DIALOGS,
  );
  const frontDialog = dialogs[dialogs.length - 1];
  const top = useSyncExternalStore(
    watchDialogs,
    () => topDialogs,
    () => NO_DIALOGS,
  );
  // A window on its way out still makes the page inert, notes too, so what they say waits until it has gone.
  const inFront = top[top.length - 1];
  const heard = inFront === undefined || dialogs.includes(inFront);
  // One holder for the life of the Toaster, moved rather than swapped: a new portal would mount every note again.
  const [holder, setHolder] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const div = document.createElement('div');
    div.style.display = 'contents';
    document.body.appendChild(div);
    setHolder(div);
    return () => div.remove();
  }, []);

  // A window open over the page makes the rest of it inert, notes and their live regions too: they show inside the
  // window in front while there is one.
  useLayoutEffect(() => {
    if (!holder) return;
    const inWindow = frontDialog
      ? document.querySelector<HTMLElement>(`[data-kit-dialog="${CSS.escape(frontDialog)}"]`)
      : null;
    const host = inWindow ?? document.body;
    if (holder.parentElement === host) return;
    // Put back in the document, the shade would start its dim again: it carries on where it was instead.
    const shade = holder.querySelector('.kit-toast-shade');
    const was = shade?.getAnimations()[0]?.currentTime ?? null;
    host.appendChild(holder);
    shade?.getAnimations().forEach((run) => (was === null ? run.finish() : (run.currentTime = was)));
  }, [frontDialog, holder]);

  const living = notes.filter((note) => !note.closing);
  const open = (hovered || focused) && living.length > 0;
  const paused = open || hidden;
  const blocking = living.some((note) => note.blocking);
  const [shade, shadeLeaving] = useLeaving(blocking, 200);

  const onSize = useCallback(
    (id: string, height: number) => setHeights((all) => (all[id] === height ? all : { ...all, [id]: height })),
    [],
  );

  useEffect(() => {
    const read = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);

  // Each new note is said once: a failure at once, the rest politely.
  useEffect(() => {
    // The render's copy can still list a window that began to leave in this same commit.
    const inFrontNow = topDialogs[topDialogs.length - 1];
    if (!heard || (inFrontNow !== undefined && !dialogOrder.includes(inFrontNow))) return;
    const fresh = notes.filter((note) => !note.closing && note.serial > said.current);
    if (!fresh.length) return;
    said.current = Math.max(...fresh.map((note) => note.serial));
    // Notes that come together are said together: one line set after another in the same moment is lost.
    const lines = (failed: boolean) =>
      [...fresh]
        .reverse()
        .filter((note) => (note.tone === 'failed') === failed)
        .map((note) => (note.detail ? `${note.words}. ${note.detail}` : note.words))
        .join('. ');
    if (lines(true)) sayUrgent(lines(true));
    if (lines(false)) sayPolite(lines(false));
  }, [notes, heard, sayPolite, sayUrgent]);

  // A note that waits on a person closes with Escape, unless something nearer took the key first.
  useEffect(() => {
    if (!blocking) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      closeToasts((note) => note.blocking);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [blocking]);

  // A note that goes with the focus in it hands the focus on: to the next note, or back where it came from.
  useLayoutEffect(() => {
    const active = document.activeElement;
    const going = notes.find(
      (note) =>
        note.closing && region.current?.querySelector(`[data-toast-id="${CSS.escape(note.id)}"]`)?.contains(active),
    );
    if (!going) return;
    const next = notes
      .filter((note) => !note.closing)
      .map((note) => region.current?.querySelector<HTMLElement>(`[data-toast-id="${CSS.escape(note.id)}"] button`))
      .find(Boolean);
    const back = next ?? (cameFrom.current?.isConnected ? cameFrom.current : null);
    if (back) back.focus({ preventScroll: true });
    else setFocused(false);
  }, [notes]);

  const sizes = living.map((note) => heights[note.id] ?? 0);
  const front = sizes[0] ?? 0;
  const placeOf = (note: ToastNote): ToastPlace => {
    const at = living.indexOf(note);
    if (at < 0) return lastPlaces.current.get(note.id) ?? { at: 0, y: 0, scale: 1, behind: false, gone: false };
    const own = heights[note.id];
    const place: ToastPlace = open
      ? {
          at,
          y: -(sizes.slice(0, at).reduce((sum, size) => sum + size, 0) + TOAST_GAP * at),
          scale: 1,
          height: own,
          behind: false,
          gone: at >= TOAST_SHOWN,
        }
      : {
          at,
          y: -TOAST_PEEK * at,
          scale: 1 - 0.05 * at,
          height: at > 0 && front ? front : own,
          behind: at > 0,
          gone: at >= TOAST_SHOWN,
        };
    lastPlaces.current.set(note.id, place);
    return place;
  };
  const shownSizes = sizes.slice(0, TOAST_SHOWN);
  const listHeight = open
    ? shownSizes.reduce((sum, size) => sum + size, 0) + TOAST_GAP * Math.max(0, shownSizes.length - 1)
    : front;

  if (!holder) return null;
  return createPortal(
    <>
      {shade && (
        <div
          className="kit-toast-shade"
          data-state={shadeLeaving ? 'closed' : 'open'}
          aria-hidden
          onClick={() => closeToasts((note) => note.blocking)}
        />
      )}
      <section
        ref={region}
        className="kit-toaster"
        aria-label={label}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          const fromOutside = !region.current?.contains(event.relatedTarget as Node | null);
          if (fromOutside) cameFrom.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
          // Opened by the keyboard only: a tap that focuses a key on a phone must not stop the clocks for good.
          if ((event.target as Element).matches(':focus-visible')) setFocused(true);
        }}
        onBlur={(event) => {
          if (!region.current?.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          const id = (event.target as Element).closest('[data-toast-id]')?.getAttribute('data-toast-id');
          if (!id) return;
          event.preventDefault();
          toast.dismiss(id);
        }}
      >
        <ol className="kit-toast-list" data-open={open || undefined} style={{ height: listHeight }}>
          {notes.map((note) => (
            <ToastItem
              key={note.id}
              note={note}
              place={placeOf(note)}
              paused={paused}
              closeLabel={closeLabel}
              onSize={onSize}
            />
          ))}
        </ol>
        <span role="status" className="kit-sr">
          {polite}
        </span>
        <span role="alert" className="kit-sr">
          {urgent}
        </span>
      </section>
    </>,
    holder,
  );
}

/** How neighbours glide out of the way, and into a new order. */
const SORT_GLIDE = { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
/** How far a press on a grip moves before it becomes a drag. */
const SORT_FROM = 4;
/** How near the edge of what it scrolls in a drag starts to scroll it, and how fast at most, a frame. */
const SORT_EDGE = 48;
const SORT_SPEED = 16;

/** The nearest box round a node that scrolls; null for the page. */
function scrollParentOf(node: HTMLElement | null) {
  for (let box = node?.parentElement; box && box !== document.body; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight) return box;
  }
  return null;
}

export interface SortMove {
  id: string;
  from: number;
  to: number;
}

export interface SortWords {
  grip: (label: string) => string;
  hint: string;
  picked: (label: string, at: number, of: number) => string;
  over: (label: string, at: number, of: number) => string;
  dropped: (label: string, at: number, of: number) => string;
  back: (label: string, at: number, of: number) => string;
  moved: (label: string, at: number, of: number) => string;
  edge: (label: string, at: number, of: number) => string;
}

const SORT_WORDS: SortWords = {
  grip: (label) => `Move ${label}`,
  hint: 'Drag it, or press the arrow keys, Home or End.',
  picked: (label, at, of) => `Picked up ${label}, position ${at} of ${of}.`,
  over: (label, at, of) => `${label} is over position ${at} of ${of}.`,
  dropped: (label, at, of) => `${label} dropped at position ${at} of ${of}.`,
  back: (label, at, of) => `Move cancelled. ${label} is back at position ${at} of ${of}.`,
  moved: (label, at, of) => `${label} moved to position ${at} of ${of}.`,
  edge: (label, at, of) => `${label} is at position ${at} of ${of}.`,
};

/**
 * Each row glides from where it stood into its new place whenever the order changes. snap() notes where every row
 * stands on screen, a glide under way included: call it just before a move of your own, so a row caught mid-glide
 * goes on from where it is. The row it names rides over the others on its way, then settles.
 */
function useGlide(list: RefObject<HTMLElement | null>, orderKey: string, calm: boolean) {
  const tops = useRef(new Map<string, number>());
  const lastKey = useRef(orderKey);
  const running = useRef(new Map<string, Animation>());
  const rider = useRef<string | null>(null);
  const riding = useRef<ReturnType<typeof setTimeout>>(undefined);

  const rowsOf = (node: HTMLElement) => Array.from(node.querySelectorAll<HTMLElement>(':scope > [data-sort-id]'));

  const snap = (moving?: string) => {
    const node = list.current;
    if (!node) return;
    const origin = node.getBoundingClientRect().top;
    tops.current = new Map(
      rowsOf(node).map((row) => [row.dataset.sortId ?? '', row.getBoundingClientRect().top - origin]),
    );
    rider.current = moving ?? null;
  };

  useEffect(() => () => clearTimeout(riding.current), []);

  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const rows = rowsOf(node);
    const changed = lastKey.current !== orderKey;
    lastKey.current = orderKey;
    if (changed && !calm) {
      for (const row of rows) {
        const id = row.dataset.sortId ?? '';
        running.current.get(id)?.cancel();
        running.current.delete(id);
        const before = tops.current.get(id);
        // offsetTop is where the row stands in the list, whatever glide or lift it is drawn with.
        const shift = before === undefined ? 0 : before - row.offsetTop;
        if (Math.abs(shift) < 0.5) continue;
        const glide = row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], SORT_GLIDE);
        running.current.set(id, glide);
      }
      const moved = rows.find((row) => row.dataset.sortId === rider.current);
      if (moved) {
        clearTimeout(riding.current);
        rows.forEach((row) => row.dataset.lifted === 'ride' && delete row.dataset.lifted);
        moved.dataset.lifted = 'ride';
        riding.current = setTimeout(() => {
          if (moved.dataset.lifted === 'ride') delete moved.dataset.lifted;
        }, SORT_GLIDE.duration);
      }
    }
    rider.current = null;
    // For a new order that comes from elsewhere, with no snap before it.
    tops.current = new Map(rows.map((row) => [row.dataset.sortId ?? '', row.offsetTop]));
  });

  return snap;
}

interface SortDrag {
  id: string;
  grip: HTMLElement;
  pressY: number;
  pressTop: number;
  clientY: number;
  live: boolean;
  from: number;
  to: number;
  rows: HTMLElement[];
  tops: number[];
  heights: number[];
  step: number;
  frame: number;
  scroller: HTMLElement | null;
  /** The pointer that pressed: a second finger neither moves nor drops the row. */
  pointer: number;
}

export interface SortableListProps<T> {
  items: readonly T[];
  itemId: (item: T) => string;
  /** The row's name, read out as it moves. */
  itemLabel: (item: T) => string;
  /** What a row shows, beside its grip. */
  children: (item: T) => ReactNode;
  /** The new order, and the move that made it. */
  onReorder: (items: T[], move: SortMove) => void;
  /** The list's name, read out. */
  label: string;
  /** While a new order saves: the grips stay, and do nothing. */
  disabled?: boolean;
  words?: Partial<SortWords>;
  className?: string;
}

/** A list people put in order, by dragging a row's grip or with the arrow keys, Home and End on it. */
export function SortableList<T>({
  items,
  itemId,
  itemLabel,
  children,
  onReorder,
  label,
  disabled = false,
  words,
  className,
}: SortableListProps<T>) {
  const w = { ...SORT_WORDS, ...words };
  const list = useRef<HTMLUListElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const hintId = `${useId()}-hint`;
  const [told, say] = useSay();
  const [dragging, setDragging] = useState<string | null>(null);
  const refocus = useRef<string | null>(null);
  const drag = useRef<SortDrag | null>(null);
  const stop = useRef<() => void>(() => {});
  const calm = useReducedMotion();
  const ids = items.map(itemId);
  const order = ids.join('\n');
  const snap = useGlide(list, order, calm);
  const latest = useRef({ items, ids, itemLabel, onReorder, w, calm, snap, say });
  useLayoutEffect(() => {
    latest.current = { items, ids, itemLabel, onReorder, w, calm, snap, say };
  });

  // React moves a row by taking it out of the page and back, which drops the focus: the moved grip takes it again.
  useLayoutEffect(() => {
    const id = refocus.current;
    if (!id) return;
    refocus.current = null;
    list.current
      ?.querySelector<HTMLElement>(`[data-sort-id="${CSS.escape(id)}"] .kit-sort-grip`)
      ?.focus({ preventScroll: true });
  }, [order]);

  // Taken away mid-drag: the edge scroll and the grabbing hand go with it.
  useEffect(
    () => () => {
      stop.current();
      const now = drag.current;
      drag.current = null;
      if (!now) return;
      cancelAnimationFrame(now.frame);
      if (now.live) document.body.style.cursor = '';
    },
    [],
  );

  const move = (from: number, to: number) => {
    const { items: now, ids: nowIds, onReorder: reorder } = latest.current;
    const next = [...now];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item as T);
    reorder(next, { id: nowIds[from]!, from, to });
  };
  // A drag keeps the index it lifted at, and the list may have grown shorter under it.
  const nameAt = (index: number) => {
    const item = latest.current.items[index];
    return item === undefined ? '' : latest.current.itemLabel(item);
  };

  const onGripKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (disabled || drag.current) return;
    const last = ids.length - 1;
    const to =
      event.key === 'ArrowUp'
        ? index - 1
        : event.key === 'ArrowDown'
          ? index + 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (to === null) return;
    event.preventDefault();
    const name = nameAt(index);
    if (to < 0 || to > last || to === index) {
      say(w.edge(name, index + 1, ids.length));
      return;
    }
    refocus.current = ids[index]!;
    snap(ids[index]);
    move(index, to);
    say(w.moved(name, to + 1, ids.length));
  };

  const listTop = () => list.current?.getBoundingClientRect().top ?? 0;

  const place = () => {
    const now = drag.current;
    if (!now?.live) return;
    const { rows, tops, heights, from, step } = now;
    const dy = now.clientY - listTop() - (now.pressY - now.pressTop);
    rows[from]!.style.transform = `translateY(${dy}px)`;
    const middle = tops[from]! + heights[from]! / 2 + dy;
    let to = from;
    for (let i = from + 1; i < rows.length; i++) if (middle > tops[i]! + heights[i]! / 2) to = i;
    for (let i = from - 1; i >= 0; i--) if (middle < tops[i]! + heights[i]! / 2) to = i;
    rows.forEach((row, i) => {
      if (i === from) return;
      const shift = from < i && i <= to ? -step : to <= i && i < from ? step : 0;
      row.style.transform = shift ? `translateY(${shift}px)` : '';
    });
    const landing = to > from ? tops[to]! + heights[to]! - heights[from]! : tops[to]!;
    if (slot.current) slot.current.style.transform = `translateY(${landing - tops[from]!}px)`;
    if (to !== now.to) {
      now.to = to;
      latest.current.say(latest.current.w.over(nameAt(from), to + 1, rows.length));
    }
  };

  const scrollNearEdge = () => {
    const now = drag.current;
    if (!now?.live) return;
    const box = now.scroller?.getBoundingClientRect();
    const top = Math.max(box?.top ?? 0, 0);
    const bottom = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight);
    const speed =
      now.clientY < top + SORT_EDGE
        ? -Math.min(SORT_SPEED, Math.ceil((top + SORT_EDGE - now.clientY) / 4))
        : now.clientY > bottom - SORT_EDGE
          ? Math.min(SORT_SPEED, Math.ceil((now.clientY - bottom + SORT_EDGE) / 4))
          : 0;
    if (speed) (now.scroller ?? window).scrollBy(0, speed);
    now.frame = requestAnimationFrame(scrollNearEdge);
  };

  const lift = (now: SortDrag) => {
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>(':scope > [data-sort-id]') ?? []);
    const from = rows.findIndex((row) => row.dataset.sortId === now.id);
    if (from < 0 || rows.length < 2) return false;
    now.scroller = scrollParentOf(list.current);
    const top = listTop();
    const rects = rows.map((row) => row.getBoundingClientRect());
    now.rows = rows;
    now.tops = rects.map((rect) => rect.top - top);
    now.heights = rects.map((rect) => rect.height);
    // The last row has none under it: its own height and the gap above it.
    now.step =
      from < rows.length - 1
        ? now.tops[from + 1]! - now.tops[from]!
        : now.heights[from]! + (now.tops[from]! - now.tops[from - 1]! - now.heights[from - 1]!);
    now.from = from;
    now.to = from;
    now.live = true;
    const glide = latest.current.calm ? '' : `transform ${SORT_GLIDE.duration}ms ${SORT_GLIDE.easing}`;
    rows.forEach((row, i) => {
      if (i !== from) row.style.transition = glide;
    });
    rows[from]!.dataset.lifted = 'drag';
    const well = slot.current;
    if (well) {
      well.style.transition = 'none';
      well.style.top = `${now.tops[from]}px`;
      well.style.height = `${now.heights[from]}px`;
      well.style.transform = '';
      void well.offsetWidth;
      well.style.transition = '';
      well.dataset.shown = 'true';
    }
    document.body.style.cursor = 'grabbing';
    setDragging(now.id);
    latest.current.say(latest.current.w.picked(nameAt(from), from + 1, rows.length));
    now.frame = requestAnimationFrame(scrollNearEdge);
    return true;
  };

  const finish = (commit: boolean) => {
    const now = drag.current;
    stop.current();
    drag.current = null;
    if (!now?.live) return;
    cancelAnimationFrame(now.frame);
    document.body.style.cursor = '';
    setDragging(null);
    delete now.rows[now.from]!.dataset.lifted;
    if (slot.current) delete slot.current.dataset.shown;
    const { w: said, say: tell, ids: idsNow } = latest.current;
    // The list may have changed under the drag: the rows are found again by id.
    const from = idsNow.indexOf(now.id);
    const landing = now.rows[now.to]?.dataset.sortId;
    const to = landing === undefined ? -1 : idsNow.indexOf(landing);
    const name = from >= 0 ? nameAt(from) : '';
    if (document.activeElement === now.grip) refocus.current = now.id;
    if (commit && from >= 0 && to >= 0 && to !== from) {
      // Notes where every row stands now, so each glides from there into its new place.
      latest.current.snap();
      now.rows.forEach((row) => {
        row.style.transition = '';
        row.style.transform = '';
      });
      move(from, to);
      tell(said.dropped(name, to + 1, idsNow.length));
      return;
    }
    refocus.current = null;
    const glide = latest.current.calm ? '' : `transform ${SORT_GLIDE.duration}ms ${SORT_GLIDE.easing}`;
    now.rows.forEach((row) => {
      row.style.transition = glide;
      row.style.transform = '';
    });
    setTimeout(() => now.rows.forEach((row) => (row.style.transition = '')), SORT_GLIDE.duration);
    if (from < 0) return;
    tell(commit ? said.dropped(name, from + 1, idsNow.length) : said.back(name, from + 1, idsNow.length));
  };

  const start = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (disabled || event.button !== 0 || drag.current) return;
    const now: SortDrag = {
      id,
      grip: event.currentTarget,
      pressY: event.clientY,
      pressTop: listTop(),
      clientY: event.clientY,
      live: false,
      from: 0,
      to: 0,
      rows: [],
      tops: [],
      heights: [],
      step: 0,
      frame: 0,
      scroller: null,
      pointer: event.pointerId,
    };
    drag.current = now;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the browser no longer follows: the window still hears it move.
    }
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== now.pointer) return;
      now.clientY = moveEvent.clientY;
      if (!now.live) {
        if (Math.abs(moveEvent.clientY - now.pressY) < SORT_FROM) return;
        if (!lift(now)) return finish(false);
      }
      moveEvent.preventDefault();
      place();
    };
    const onUp = (upEvent: PointerEvent) => upEvent.pointerId === now.pointer && finish(true);
    const onCancel = (cancelEvent: PointerEvent) => cancelEvent.pointerId === now.pointer && finish(false);
    const onKey = (keyEvent: globalThis.KeyboardEvent) => {
      if (keyEvent.key !== 'Escape' || !now.live) return;
      // Only the drag ends: a window or menu round the list stays open.
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      finish(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', place, { capture: true, passive: true });
    stop.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', place, { capture: true });
      stop.current = () => {};
    };
  };

  return (
    <div className={cx('kit-sort', className)} data-dragging={dragging ? 'true' : undefined}>
      <div ref={slot} className="kit-sort-slot" aria-hidden />
      <ul ref={list} className="kit-sort-list" aria-label={label}>
        {items.map((item, index) => {
          const id = ids[index]!;
          return (
            <li key={id} data-sort-id={id} className="kit-sort-row">
              <button
                type="button"
                className="kit-icon-button kit-sort-grip"
                aria-label={w.grip(itemLabel(item))}
                aria-describedby={hintId}
                aria-disabled={disabled || undefined}
                onKeyDown={(event) => onGripKey(event, index)}
                onPointerDown={(event) => start(event, id)}
              >
                <GripGlyph />
              </button>
              <div className="kit-sort-body">{children(item)}</div>
            </li>
          );
        })}
      </ul>
      <span id={hintId} hidden>
        {w.hint}
      </span>
      <span role="status" className="kit-sr">
        {told}
      </span>
    </div>
  );
}

export interface PickedBarWords {
  /** The count, as the bar shows it and a screen reader hears it. */
  picked: (count: number) => string;
  clear: string;
  /** The bar's name. */
  label: string;
  /** Said when the last one is unpicked. */
  none: string;
}

const PICKED_WORDS: PickedBarWords = {
  picked: (count) => `${count} picked`,
  clear: 'Unpick all',
  label: 'Picked',
  none: 'Nothing picked',
};

export interface PickedBarProps {
  /** How many rows are picked. The bar shows from one. */
  count: number;
  onClear: () => void;
  /** The keys for what is picked: small keys, the one that deletes last. */
  children?: ReactNode;
  words?: Partial<PickedBarWords>;
  className?: string;
}

/**
 * The bar for what is picked in a list. Put it after the list, inside the box the list scrolls in: it stands at the
 * foot of that box while there is something picked.
 */
export function PickedBar({ count, onClear, children, words, className }: PickedBarProps) {
  const w = { ...PICKED_WORDS, ...words };
  const [last, setLast] = useState(count);
  if (count > 0 && count !== last) setLast(count);
  const [mounted, leaving] = useLeaving(count > 0, 200);
  const bar = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const [told, say] = useSay();
  const said = useRef(count);
  const wordsNow = useRef(w);
  wordsNow.current = w;

  useEffect(() => {
    if (said.current === count) return;
    said.current = count;
    say(count > 0 ? wordsNow.current.picked(count) : wordsNow.current.none);
  }, [count, say]);

  // The keyboard was in the bar as it went: it goes back to where it came from, or, if that went too, to the list.
  useLayoutEffect(() => {
    if (!leaving || !bar.current?.contains(document.activeElement)) return;
    const back = cameFrom.current?.isConnected
      ? cameFrom.current
      : Array.from(dock.current?.parentElement?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).find(
          (el) => !dock.current?.contains(el),
        );
    back?.focus({ preventScroll: true });
  }, [leaving]);

  return (
    <div ref={dock} className="kit-picked-dock">
      <span role="status" className="kit-sr">
        {told}
      </span>
      {mounted && (
        <div
          ref={bar}
          role="group"
          aria-label={w.label}
          className={cx('kit-picked', className)}
          data-state={leaving ? 'closed' : 'open'}
          inert={leaving || undefined}
          onFocus={(event) => {
            if (!bar.current?.contains(event.relatedTarget as Node | null)) {
              cameFrom.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
            }
          }}
        >
          <span className="kit-picked-count">
            <RollingNumber value={w.picked(last)} />
          </span>
          {children && <span className="kit-picked-keys">{children}</span>}
          <span className="kit-picked-line" aria-hidden />
          <IconButton size="small" label={w.clear} onClick={onClear}>
            <CloseGlyph />
          </IconButton>
        </div>
      )}
    </div>
  );
}

export interface FinishedProps {
  /** The work is done: the card folds into one row. Taken back, it opens again. */
  done: boolean;
  /** What happened: "Applied". */
  words: ReactNode;
  /** What it was, softer, after the words: "2 files". */
  note?: ReactNode;
  /** A small key at the end of the row: Undo, Change. */
  action?: ReactNode;
  /** A wide card with no padding of its own, split in two panes: the row brings the padding. */
  flush?: boolean;
  /** Everything that was in the card. What it needs only until it is done, its keys, gets the class kit-finished-until. */
  children: ReactNode;
}

/** How long the card takes to fold into its row, in ms. */
const FINISHED_FOLD = 320;

/**
 * Wraps all that is in a card. Once the work is done the card folds into one row that says so, and a press opens what it
 * was. The card itself needs `position: relative` and `isolation: isolate`, for the light behind it.
 */
export function Finished({ done, words, note, action, flush = false, children }: FinishedProps) {
  const [open, setOpen] = useState(false);
  const [was, setWas] = useState(done);
  if (was !== done) {
    setWas(done);
    setOpen(false);
  }
  const bodyId = useId();
  const root = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // What holds focus in here, kept when it is folded away, and what held it when the work was done.
  const held = useRef<HTMLElement | null>(null);
  const pressed = useRef<HTMLElement | null>(null);
  // Whether a person pressed last, and not a script: only then may the page be moved.
  const byHand = useRef(false);
  const before = useRef(done);

  // Folded, the card takes focus to its row; taken back, to the key that was pressed. Focus elsewhere stays there.
  useLayoutEffect(() => {
    if (before.current === done) return;
    before.current = done;
    const from = held.current;
    const active = document.activeElement;
    if (!from || (active && active !== document.body && !root.current?.contains(active))) return;
    if (done) {
      pressed.current = from;
      row.current?.focus({ preventScroll: true });
      return;
    }
    const back = pressed.current?.isConnected ? pressed.current : body.current?.querySelector<HTMLElement>(FOCUSABLE);
    back?.focus({ preventScroll: true });
  }, [done]);

  // On a small screen the top of a long card can be scrolled away, and the row it folds into with it. Once the fold has
  // closed the row is brought back on screen. Where it shows already, nothing moves.
  useEffect(() => {
    if (!done || !byHand.current) return;
    byHand.current = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(
      () => row.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }),
      FINISHED_FOLD,
    );
    return () => window.clearTimeout(timer);
  }, [done]);

  return (
    <div
      ref={root}
      className="kit-finished"
      data-done={done}
      data-open={open}
      data-flush={flush || undefined}
      onClickCapture={(event) => {
        byHand.current = event.isTrusted;
      }}
      onFocus={(event) => {
        held.current = event.target;
      }}
      onBlur={(event) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        // A control taken away or folded shut loses focus too: that is not the person leaving the card.
        if (event.target.isConnected && event.target.closest('[inert]') === null) held.current = null;
      }}
    >
      <span className="kit-light" data-on={done} aria-hidden />
      <div className="kit-finished-row" inert={!done}>
        <div className="kit-finished-row-in">
          <button
            ref={row}
            type="button"
            className="kit-finished-key"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen(!open)}
            onKeyDown={holdOnce}
          >
            <svg className="kit-finished-tick" viewBox="0 0 16 16" aria-hidden>
              <path d="M3.6 8.3l2.7 2.7 5.6-5.9" />
            </svg>
            <span className="kit-finished-words">
              {words}
              {note && <span className="kit-finished-note"> {note}</span>}
            </span>
            <Chevron className="kit-finished-chevron" />
          </button>
          {action && <span className="kit-finished-action">{action}</span>}
        </div>
      </div>
      <div ref={body} id={bodyId} className="kit-finished-body" inert={done && !open}>
        <div className="kit-finished-in">{children}</div>
      </div>
    </div>
  );
}
