'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { FlowIcon } from '@/parts/kit/icons';
import { holdOnce, usePress } from '@/parts/kit/ui';
import './agent-picker.css';

export interface PickerModel {
  id: string;
  /** What the key says once it is picked, for example "Kestrel 5.2". */
  name: string;
  /** One short line on what it is good at. */
  role?: string;
}

export interface EffortLevel {
  id: string;
  name: string;
  /** A short tag after the name, for example "Recommended". */
  tag?: string;
}

/** Which list is open: the models, one of the lists beside them, or none. */
export type PickerOpen = 'models' | 'effort' | 'subagents' | null;

export interface AgentPickerProps {
  /** The models the agent can run on. Sub-agents pick from the same list. */
  models: PickerModel[];
  /** The id of the head agent's model. */
  model: string;
  onModelChange?: (id: string) => void;
  /** How hard the agent works. Leave out and the list has no effort row. */
  efforts?: EffortLevel[];
  effort?: string;
  onEffortChange?: (id: string) => void;
  /**
   * The model sub-agents run on, or null for none. With sub-agents the head plans each big task, hands parts of it
   * out and checks the work.
   */
  subagents?: string | null;
  /** Leave out and the list has no sub-agents row. */
  onSubagentsChange?: (id: string | null) => void;
  /** Leave out to let the part keep it. */
  open?: PickerOpen;
  onOpenChange?: (open: PickerOpen) => void;
  /** Where the list opens: over the key (a prompt box at the foot of a chat) or under it. */
  side?: 'top' | 'bottom';
  /** Lights one row as if the pointer rested on it, a model's id, "effort" or "subagents", for a film. */
  point?: string | null;
  /** Your own mark for sub-agents, on their row and on the key. */
  subagentsIcon?: ReactNode;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Model',
  effort: 'Effort',
  effortNote: 'More effort is more thorough, but slower and uses more of your limit.',
  subagents: 'Sub-agents',
  subagentsNote: 'The head plans and checks. Sub-agents do the parts.',
  off: 'Off',
  /** The key's name for a screen reader: what it shows, in words. */
  key: (model: string, effort?: string, subagents?: string) =>
    [`Model: ${model}`, effort && `effort ${effort}`, subagents && `sub-agents on ${subagents}`]
      .filter(Boolean)
      .join(', '),
  picked: (model: string) => `${model} picked`,
  effortSet: (effort: string) => `Effort set to ${effort}`,
  subagentsSet: (model?: string) => (model ? `Sub-agents run on ${model}` : 'Sub-agents off'),
};

/** The room between the list and a list beside it, and the least room either keeps from the edge of what crops it. */
const GAP = 6;
const EDGE = 8;
/**
 * How long the pointer rests on a row before the list beside it opens, in ms: long enough to pass over a row on the
 * way down. Closing waits longer, so a pointer crossing a row on its way into an open list keeps it.
 */
const OPEN_MS = 50;
const CLOSE_MS = 120;

type Side = 'effort' | 'subagents';

interface Place {
  left: number;
  bottom: number;
  flip: 'right' | 'left' | 'over';
}

/** A check that draws itself, as a tick being made. */
function Tick() {
  return (
    <svg className="ag-tick" viewBox="0 0 24 24" aria-hidden>
      <path d="M20 6 9 17l-5-5" pathLength={1} />
    </svg>
  );
}

/**
 * The effort mark: one bar per level, rising in height, lit up to the picked level. A level that changes lights or
 * dims its bars one after another, from the lowest.
 */
function Meter({ levels, lit }: { levels: number; lit: number }) {
  const count = Math.max(1, levels);
  const wide = 3;
  const gap = count > 1 ? (18 - count * wide) / (count - 1) : 0;
  return (
    <svg className="ag-meter" viewBox="0 0 24 24" aria-hidden>
      {Array.from({ length: count }, (_, at) => {
        const tall = count > 1 ? 6 + (12 * at) / (count - 1) : 18;
        return (
          <rect
            key={at}
            x={3 + at * (wide + gap)}
            y={21 - tall}
            width={wide}
            height={tall}
            rx={1.5}
            data-on={at < lit}
            style={{ transitionDelay: `${at * 36}ms` }}
          />
        );
      })}
    </svg>
  );
}

const rowsIn = (box: HTMLElement | null) => [...(box?.querySelectorAll<HTMLElement>('.ag-row') ?? [])];

export function AgentPicker({
  models,
  model,
  onModelChange,
  efforts,
  effort,
  onEffortChange,
  subagents = null,
  onSubagentsChange,
  open: openProp,
  onOpenChange,
  side = 'top',
  point = null,
  subagentsIcon,
  words: ownWords,
  still = false,
}: AgentPickerProps) {
  const words = { ...WORDS, ...ownWords };
  const [own, setOwn] = useState<PickerOpen>(null);
  const open = openProp === undefined ? own : openProp;
  const head = models.find((item) => item.id === model) ?? models[0];
  const level = efforts?.find((item) => item.id === effort);
  const helper = models.find((item) => item.id === subagents);
  const hasEffort = Boolean(efforts?.length);
  const hasSubagents = Boolean(onSubagentsChange);
  const mark = subagentsIcon ?? <FlowIcon />;

  const root = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const float = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const effortList = useRef<HTMLDivElement>(null);
  const subagentsList = useRef<HTMLDivElement>(null);
  const effortRow = useRef<HTMLButtonElement>(null);
  const subagentsRow = useRef<HTMLButtonElement>(null);
  const hover = useRef(0);
  const mouse = useRef(false);
  // Where the focus goes once a list has opened or closed. Only a person's own press sets it: a list a film opens
  // leaves the focus where it is.
  const focusTo = useRef<'menu' | 'model' | 'first' | 'last' | 'side' | 'opener' | 'key' | null>(null);
  const backTo = useRef<Side>('effort');
  const [said, setSaid] = useState('');
  // Where each list beside the models sits. A list that closes keeps its place while it fades.
  const [places, setPlaces] = useState<Partial<Record<Side, Place>>>({});

  // The words on the key rise in when they change, never when the part first draws.
  const shown = `${model}|${effort}|${subagents}`;
  const [swap, setSwap] = useState({ shown, on: false });
  if (swap.shown !== shown) setSwap({ shown, on: true });
  // The same for the lists: one that stands open from the start does not grow in.
  const [grow, setGrow] = useState({ open, on: false });
  if (grow.open !== open) setGrow({ open, on: true });

  const ids = useId();
  const menuId = `${ids}-menu`;
  const listOf = (which: Side) => (which === 'effort' ? effortList : subagentsList);
  const rowOf = (which: Side) => (which === 'effort' ? effortRow : subagentsRow);

  const setOpen = (next: PickerOpen) => {
    window.clearTimeout(hover.current);
    if (openProp === undefined) setOwn(next);
    onOpenChange?.(next);
  };

  useEffect(() => () => window.clearTimeout(hover.current), []);

  // A press anywhere outside the part closes the lists.
  useEffect(() => {
    if (open === null) return;
    const away = (event: globalThis.PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  });

  // A list beside the models sits level with the row that opened it, on the side with room inside the window or
  // the nearest box that crops (a side panel, a card). Where neither side has room (a phone), it lies over the
  // models. Measured without transforms, so a list still growing in measures whole.
  useLayoutEffect(() => {
    if (open !== 'effort' && open !== 'subagents') return;
    const sub = listOf(open).current;
    const opener = rowOf(open).current;
    if (!root.current || !float.current || !sub || !opener) return;
    let low = 0;
    let high = document.documentElement.clientWidth;
    for (let box = root.current.parentElement; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflowX === 'visible') continue;
      const edges = box.getBoundingClientRect();
      low = Math.max(low, edges.left);
      high = Math.min(high, edges.right);
      break;
    }
    low += EDGE;
    high -= EDGE;
    const start = root.current.getBoundingClientRect().left + float.current.offsetLeft;
    const wide = float.current.offsetWidth;
    const subWide = sub.offsetWidth;
    // The list's last row lines up with the row that opened it.
    const bottom = Math.max(0, float.current.offsetHeight - (opener.offsetTop + opener.offsetHeight) - GAP);
    const put = (left: number, flip: Place['flip']) =>
      setPlaces((now) => ({ ...now, [open]: { left, bottom, flip } satisfies Place }));
    if (start + wide + GAP + subWide <= high) put(wide + GAP, 'right');
    else if (start - GAP - subWide >= low) put(-subWide - GAP, 'left');
    else put(Math.max(low, high - subWide) - start, 'over');
  }, [open]);

  // Before the browser drops focus from a list that turned inert, and after one opened, put it where it belongs.
  useLayoutEffect(() => {
    const to = focusTo.current;
    focusTo.current = null;
    if (!to) return;
    const rows = rowsIn(menu.current);
    const sideRows = open === 'effort' || open === 'subagents' ? rowsIn(listOf(open).current) : [];
    const checked = (list: HTMLElement[]) => list.find((row) => row.getAttribute('aria-checked') === 'true');
    const target =
      to === 'key'
        ? key.current
        : to === 'menu'
          ? menu.current
          : to === 'first'
            ? rows[0]
            : to === 'last'
              ? rows.at(-1)
              : to === 'opener'
                ? rowOf(backTo.current).current
                : to === 'side'
                  ? (checked(sideRows) ?? sideRows[0])
                  : (checked(rows) ?? rows[0]);
    target?.focus({ preventScroll: true });
  }, [open]);

  const show = (next: PickerOpen, to: typeof focusTo.current) => {
    focusTo.current = to;
    setOpen(next);
  };

  const pickModel = (item: PickerModel) => {
    if (item.id !== model) {
      onModelChange?.(item.id);
      setSaid(words.picked(item.name));
    }
    show(null, 'key');
  };

  const pickEffort = (item: EffortLevel) => {
    if (item.id !== effort) {
      onEffortChange?.(item.id);
      setSaid(words.effortSet(item.name));
    }
    show(null, 'key');
  };

  const pickSubagents = (item: PickerModel | null) => {
    const id = item?.id ?? null;
    if (id !== (helper?.id ?? null)) {
      onSubagentsChange?.(id);
      setSaid(words.subagentsSet(item?.name));
    }
    show(null, 'key');
  };

  // The key opens and shuts the lists, and a row beside the models opens and shuts its own: the second click of a
  // double click does not undo the first. Under a mouse a press on the row never shuts its list: the pointer still rests
  // there, and resting there is what opens it.
  const keyPress = usePress(open === null);
  const sidePress = usePress(open);

  // A key pressed from the keyboard clicks with no pointer behind it (detail 0): the head's model takes the focus.
  // Opened with a pointer, the list itself holds it, so no row looks lit.
  const onKeyClick = (event: MouseEvent<HTMLButtonElement>) =>
    keyPress(event, () => {
      if (open !== null) show(null, null);
      else show('models', event.detail === 0 ? 'model' : 'menu');
    });

  const onKeyKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    show('models', event.key === 'ArrowDown' ? 'first' : 'last');
  };

  const move = (event: KeyboardEvent, rows: HTMLElement[]) => {
    const at = rows.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowDown') next = rows[(at + 1) % rows.length];
    else if (event.key === 'ArrowUp') next = at <= 0 ? rows.at(-1) : rows[at - 1];
    else if (event.key === 'Home') next = rows[0];
    else if (event.key === 'End') next = rows.at(-1);
    if (!next) return false;
    event.preventDefault();
    next.focus({ preventScroll: true });
    return true;
  };

  const openSide = (which: Side, fromKeyboard: boolean) => {
    backTo.current = which;
    if (open === which && !fromKeyboard && mouse.current) return;
    if (open === which) show('models', fromKeyboard ? 'opener' : null);
    else show(which, fromKeyboard ? 'side' : null);
  };

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      show(null, 'key');
      return;
    }
    if (event.key === 'Tab') {
      setOpen(null);
      return;
    }
    // A number picks the model it stands beside.
    const named = /^[1-9]$/.test(event.key) ? models[Number(event.key) - 1] : undefined;
    if (named) {
      event.preventDefault();
      pickModel(named);
      return;
    }
    if (event.key === 'ArrowRight') {
      const which =
        document.activeElement === effortRow.current
          ? 'effort'
          : document.activeElement === subagentsRow.current
            ? 'subagents'
            : null;
      if (which) {
        event.preventDefault();
        backTo.current = which;
        show(which, 'side');
        return;
      }
    }
    // Walking the menu with the keys closes a list the pointer left open beside it.
    if (move(event, rowsIn(menu.current)) && open !== 'models') setOpen('models');
  };

  const onSideKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      show('models', 'opener');
      return;
    }
    if (event.key === 'Tab') {
      setOpen(null);
      return;
    }
    if (open === 'effort' || open === 'subagents') move(event, rowsIn(listOf(open).current));
  };

  // Under a mouse a list beside opens while the pointer rests on its row, and closes once it rests on another. Back on
  // the row of the open list, the close that a row on the way asked for is off.
  const rest = (event: PointerEvent, next: PickerOpen) => {
    if (event.pointerType !== 'mouse' || open === null) return;
    window.clearTimeout(hover.current);
    if (open === next) return;
    hover.current = window.setTimeout(() => setOpen(next), next === 'models' ? CLOSE_MS : OPEN_MS);
  };

  const sideProps = (which: Side) => ({
    ref: listOf(which),
    id: `${ids}-${which}`,
    role: 'menu',
    tabIndex: -1,
    className: 'ag-sub',
    'data-open': open === which,
    'data-flip': places[which]?.flip ?? 'right',
    style: places[which] && { left: places[which].left, bottom: places[which].bottom },
    inert: open !== which,
    'aria-label': which === 'effort' ? words.effort : words.subagents,
    'aria-describedby': `${ids}-${which}-note`,
    onKeyDown: onSideKey,
    onPointerEnter: () => window.clearTimeout(hover.current),
  });

  const opener = (which: Side) => ({
    ref: rowOf(which),
    type: 'button' as const,
    role: 'menuitem',
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open === which,
    'aria-controls': `${ids}-${which}`,
    tabIndex: -1,
    className: 'ag-row ag-opener',
    'data-lit': point === which,
    onClick: (event: MouseEvent) => sidePress(event, () => openSide(which, event.detail === 0)),
    onPointerDown: (event: PointerEvent) => {
      mouse.current = event.pointerType === 'mouse';
    },
    onPointerEnter: (event: PointerEvent) => rest(event, which),
  });

  return (
    <div ref={root} className="ag" data-still={still} data-side={side} data-grow={grow.on} onKeyDown={holdOnce}>
      <button
        ref={key}
        type="button"
        className="ag-key"
        data-swap={swap.on}
        aria-haspopup="menu"
        aria-expanded={open !== null}
        aria-controls={menuId}
        aria-label={words.key(head?.name ?? '', level?.name, helper?.name)}
        onClick={onKeyClick}
        onKeyDown={onKeyKey}
      >
        <span key={`m-${model}`} className="ag-key-name">
          {head?.name}
        </span>
        {level && (
          <span key={`e-${level.id}`} className="ag-key-soft">
            <span className="ag-key-name">{level.name}</span>
          </span>
        )}
        {helper && (
          <span key={`s-${helper.id}`} className="ag-key-team">
            {mark}
            <span className="ag-key-name">{helper.name}</span>
          </span>
        )}
        <ChevronDown className="ag-chevron" aria-hidden />
      </button>

      <div ref={float} className="ag-float" data-open={open !== null} inert={open === null}>
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={words.title}
          tabIndex={-1}
          className="ag-menu"
          onKeyDown={onMenuKey}
        >
          <p className="ag-title" aria-hidden>
            {words.title}
          </p>
          {models.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="menuitemradio"
              aria-checked={item.id === model}
              aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
              aria-describedby={item.role ? `${ids}-${item.id}` : undefined}
              tabIndex={-1}
              className="ag-row ag-model"
              data-lit={point === item.id}
              onClick={() => pickModel(item)}
              onPointerEnter={(event) => rest(event, 'models')}
            >
              <span className="ag-words">
                <span className="ag-name">{item.name}</span>
                {item.role && (
                  <span id={`${ids}-${item.id}`} className="ag-role">
                    {item.role}
                  </span>
                )}
              </span>
              <span className="ag-end">
                {index < 9 && (
                  <span className="ag-num" aria-hidden>
                    {index + 1}
                  </span>
                )}
                <Tick />
              </span>
            </button>
          ))}

          {(hasEffort || hasSubagents) && <div role="separator" className="ag-line" />}

          {hasEffort && (
            <button {...opener('effort')}>
              <span className="ag-disc">
                <Meter
                  levels={efforts?.length ?? 0}
                  lit={(efforts?.findIndex((item) => item.id === effort) ?? -1) + 1}
                />
              </span>
              <span className="ag-name">{words.effort}</span>
              <span className="ag-value">{level?.name}</span>
              <ChevronRight className="ag-go" aria-hidden />
            </button>
          )}

          {hasSubagents && (
            <button {...opener('subagents')}>
              <span className="ag-disc" data-on={Boolean(helper)}>
                {mark}
              </span>
              <span className="ag-name">{words.subagents}</span>
              <span className="ag-value">{helper?.name ?? words.off}</span>
              <ChevronRight className="ag-go" aria-hidden />
            </button>
          )}
        </div>

        {hasEffort && (
          <div {...sideProps('effort')}>
            <p id={`${ids}-effort-note`} className="ag-note">
              {words.effortNote}
            </p>
            {efforts?.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={item.id === effort}
                tabIndex={-1}
                className="ag-row ag-level"
                onClick={() => pickEffort(item)}
              >
                <span className="ag-name">{item.name}</span>
                {item.tag && <span className="ag-tag">{item.tag}</span>}
                <span className="ag-end">
                  <Tick />
                </span>
              </button>
            ))}
          </div>
        )}

        {hasSubagents && (
          <div {...sideProps('subagents')}>
            <p id={`${ids}-subagents-note`} className="ag-note">
              {words.subagentsNote}
            </p>
            {[null, ...models].map((item) => (
              <button
                key={item?.id ?? 'off'}
                type="button"
                role="menuitemradio"
                aria-checked={item ? item.id === helper?.id : !helper}
                tabIndex={-1}
                className="ag-row ag-level"
                onClick={() => pickSubagents(item)}
              >
                <span className="ag-name">{item?.name ?? words.off}</span>
                <span className="ag-end">
                  <Tick />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="ag-sr" role="status">
        {said}
      </span>
    </div>
  );
}
