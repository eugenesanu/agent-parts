'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type AnimationEvent,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SVGProps,
} from 'react';

/* The pieces every part is built from. Their look lives in kit.css; these only set the class and the attributes. */

function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(' ');
}

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonSize = 'small' | 'medium' | 'large';

export interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** As wide as the row it stands in. */
  wide?: boolean;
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
  ref?: Ref<HTMLButtonElement>;
}

/** A key. Secondary is the default; a card has one primary key at most. */
export function Button({ variant, size, wide, className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} {...buttonLook({ variant, size, wide }, className)} {...rest} />;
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
  ref?: Ref<HTMLButtonElement>;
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
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const step = OPTION_STEPS[event.key];
    if (step === undefined || event.defaultPrevented) return;
    const tiles = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
    const at = tiles.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next = tiles[(at + step + tiles.length) % tiles.length];
    next.focus();
    next.click();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={move} {...rest}>
      <OptionGroupContext.Provider value={{ value, pick: onValueChange }}>{children}</OptionGroupContext.Provider>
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
    ? { role: 'radio', 'aria-checked': on, tabIndex: on || group.value === undefined ? 0 : -1 }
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
    onChange(items[next].value);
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

/** A text field, with its label, Optional, a hint above or below, and an error. */
export function Field({
  label,
  optional,
  optionalLabel = 'Optional',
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
  // Optional and the prefix are read with the name: "Budget, Optional, €".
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
    const done = setTimeout(() => el.removeAttribute('data-shake'), 500);
    return () => clearTimeout(done);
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
  placement?: 'start' | 'end';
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
    const first = panel.current.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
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
    >
      <rect x="8" y="8" width="14" height="14" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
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
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = () => {
    if (copied) return;
    void copyText(text).then((done) => {
      if (!done) return;
      setCopied(true);
      onCopied?.();
      timer.current = setTimeout(() => setCopied(false), COPIED_FOR);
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
