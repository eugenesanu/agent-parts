'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  Columns3,
  Copy,
  GripVertical,
  MoreVertical,
  X,
} from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './data-table.css';

export type Tone = 'soft' | 'green' | 'amber' | 'red';

/** A state said in coloured words, never a badge. */
export interface Status {
  label: string;
  tone: Tone;
  /** A band of light runs across the words while the row is still at work. */
  live?: boolean;
}

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** What sorting compares, Copy copies and a row's label reads. Without it the column does neither. */
  value?: (row: T) => string | number;
  sortable?: boolean;
  /** Amounts and counts line up at the right. */
  end?: boolean;
  /** Ids and codes, in a fixed-width face. */
  mono?: boolean;
  /** Starts out of the table. The Columns menu brings it in. */
  hidden?: boolean;
  /** A copy key slides in at the cell's end under the pointer. On a phone, "Copy …" heads the row's menu. */
  copy?: boolean;
  /** Steps out of the table while the part is narrower than this, so the others keep their room. */
  dropBelow?: number;
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Red, last, after a line. */
  danger?: boolean;
}

export interface BulkAction {
  id: string;
  label: string;
  icon?: ReactNode;
  /** The lit white key, last in the bar. One per view. */
  primary?: boolean;
  /** Asks first, inside the bar itself. */
  confirm?: { question: (count: number, noun: string) => string; note: string; key: string };
}

export interface View<T> {
  id: string;
  label: string;
  /** One row and many: ["run", "runs"]. */
  noun: [string, string];
  rows: T[];
  rowId: (row: T) => string;
  /** The first is the row's title: it never hides, and on a phone it heads the row. */
  columns: Column<T>[];
  /** A picture before the title: an icon tile, an avatar. Rows grow to fit it. */
  leading?: (row: T) => ReactNode;
  /** One grey line under the title. */
  sub?: (row: T) => ReactNode;
  /** How a row reads on a phone: its title, one line under it, a value at the end and its state under that. */
  phone?: {
    line?: (row: T) => ReactNode;
    end?: (row: T) => ReactNode;
    status?: (row: T) => Status | null;
    /** Headings over the rows. A heading counts its rows only from 4 up: fewer are counted at a glance. */
    group?: (row: T) => string;
    /** For a list read by its amounts: the end is bold and the title is not. */
    endBold?: boolean;
  };
  menu?: (row: T) => MenuItem[];
  /** Ticks to pick rows, and the keys the bar offers for them. */
  bulk?: BulkAction[];
  /** Rows move by their grip, the arrow keys or the menu. Sorting is off: the order is the point. */
  reorder?: boolean;
  empty?: { title: string; note?: string };
}

interface TableColumn {
  id: string;
  header: string;
  end: boolean;
  mono: boolean;
  sortable: boolean;
  copy: boolean;
  hidden: boolean;
  dropBelow?: number | undefined;
}

interface TableRow {
  id: string;
  /** The title as plain words, for the controls that name the row. */
  label: string;
  cells: Record<string, ReactNode>;
  values: Record<string, string | number | undefined>;
  leading?: ReactNode;
  sub?: ReactNode;
  line?: ReactNode;
  end?: ReactNode;
  status: Status | null;
  group?: string | undefined;
  menu: MenuItem[];
}

/** One view, its rows already drawn: the part holds views of different rows side by side. Make one with tableView. */
export interface TableView {
  id: string;
  label: string;
  noun: [string, string];
  columns: TableColumn[];
  rows: TableRow[];
  pictured: boolean;
  tall: boolean;
  endBold: boolean;
  grouped: boolean;
  bulk: BulkAction[];
  reorder: boolean;
  empty?: { title: string; note?: string } | undefined;
}

export function tableView<T>(view: View<T>): TableView {
  const [first] = view.columns;
  return {
    id: view.id,
    label: view.label,
    noun: view.noun,
    columns: view.columns.map((column, index) => ({
      id: column.id,
      header: column.header,
      end: !!column.end,
      mono: !!column.mono,
      sortable: !!column.sortable && !!column.value && !view.reorder,
      copy: !!column.copy && !!column.value,
      hidden: index > 0 && !!column.hidden,
      dropBelow: index > 0 ? column.dropBelow : undefined,
    })),
    rows: view.rows.map((row, index) => {
      const values = Object.fromEntries(view.columns.map((column) => [column.id, column.value?.(row)]));
      const title = first ? values[first.id] : undefined;
      return {
        id: view.rowId(row),
        label: title !== undefined && title !== '' ? String(title) : `${view.noun[0]} ${index + 1}`,
        cells: Object.fromEntries(view.columns.map((column) => [column.id, column.cell(row)])),
        values,
        leading: view.leading?.(row),
        sub: view.sub?.(row),
        line: view.phone?.line?.(row),
        end: view.phone?.end?.(row),
        status: view.phone?.status?.(row) ?? null,
        group: view.phone?.group?.(row),
        menu: view.menu?.(row) ?? [],
      };
    }),
    pictured: !!view.leading,
    tall: !!view.leading || !!view.sub,
    endBold: !!view.phone?.endBold,
    grouped: !!view.phone?.group && !view.reorder,
    bulk: view.bulk ?? [],
    reorder: !!view.reorder,
    empty: view.empty,
  };
}

export interface Sort {
  column: string;
  desc: boolean;
}

export interface DataTableProps {
  views: TableView[];
  view: string;
  onView: (id: string) => void;
  /** The ticked rows of the view on show. */
  selected: string[];
  onSelect: (ids: string[]) => void;
  sort: Sort | null;
  onSort: (sort: Sort | null) => void;
  /** A key in the bar was pressed, and its question answered yes. */
  onBulk: (action: string, ids: string[]) => void;
  /** An item in a row's menu was picked. */
  onMenu: (item: string, id: string) => void;
  /** The rows of the view on show, in their new order. */
  onReorder: (ids: string[]) => void;
  /** Bones stand in for the rows while they load. */
  loading?: boolean;
  /** Opens this row's panel from the start, for a picture or a docs page. */
  defaultOpen?: string | null;
  /** Opens this bar key's question from the start. */
  defaultAsking?: string | null;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  views: 'Tables',
  selected: (count: number) => `${count} selected`,
  clear: 'Clear',
  cancel: 'Cancel',
  columns: 'Columns',
  bulk: 'Picked rows',
  actions: (label: string) => `Actions for ${label}`,
  selectAll: (noun: string) => `Select all ${noun}`,
  select: (label: string) => `Select ${label}`,
  move: (label: string) => `Move ${label}`,
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveHint: 'Arrow keys move it up or down, Home and End to the top or foot.',
  tab: (label: string, count: number) => `${label}, ${count}`,
  reorder: 'Order',
  // "Copy ID" keeps its capitals; "Copy email" does not.
  copy: (header: string) => `Copy ${header === header.toUpperCase() ? header : header.toLowerCase()}`,
  copied: (header: string) => `${header} copied`,
  notCopied: 'Could not copy',
  moved: (label: string, at: number, total: number) => `${label} moved to position ${at} of ${total}.`,
  stays: (label: string, at: number, total: number) => `${label} is at position ${at} of ${total}.`,
  close: 'Close',
  empty: 'Nothing here yet',
};

type Words = typeof WORDS;

/** Below this width the table is a list: a name and one short line per row. */
const PHONE_BELOW = 600;
const LEAVE_MS = 320;
const BAR_EXIT_MS = 200;
const PANEL_EXIT_MS = 200;
const MENU_EXIT_MS = 150;
const TOAST_MS = 1800;
const DRAG_FROM = 4;
const EDGE = 48;
const MIN_COUNTED = 4;
const GLIDE = { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };

/* Three blurs stacked under the bar, each stronger and each fading out lower, so the blur builds up evenly from
   the top of the band to its foot. One blur behind a fading mask leaves a hard line where it reaches full strength. */
const BAND: CSSProperties[] = [
  { blur: 2, solid: 60, fade: 100 },
  { blur: 4, solid: 40, fade: 80 },
  { blur: 8, solid: 20, fade: 60 },
].map(({ blur, solid, fade }) => {
  const mask = `linear-gradient(to top, black ${solid}%, transparent ${fade}%)`;
  return {
    backdropFilter: `blur(${blur}px)`,
    WebkitBackdropFilter: `blur(${blur}px)`,
    maskImage: mask,
    WebkitMaskImage: mask,
  };
});

export function DataTable(props: DataTableProps) {
  const {
    views,
    view: viewId,
    onView,
    selected,
    onSelect,
    sort,
    onSort,
    onBulk,
    onMenu,
    onReorder,
    loading = false,
    defaultOpen = null,
    defaultAsking = null,
    still = false,
  } = props;
  const words: Words = { ...WORDS, ...props.words };
  const view = views.find((item) => item.id === viewId) ?? views[0]!;
  const first = view.columns[0]!;

  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const selectAll = useRef<HTMLButtonElement>(null);
  const columnsKey = useRef<HTMLButtonElement>(null);
  const titles = useRef(new Map<string, HTMLButtonElement>());
  const dots = useRef(new Map<string, HTMLButtonElement>());
  const grips = useRef(new Map<string, HTMLButtonElement>());
  const lastTicked = useRef<string | null>(null);
  const focusAfter = useRef<{ to: 'grip' | 'dots' | 'title' | 'columns'; id: string } | null>(null);
  const panelId = useId();

  const width = useWidth(root);
  const phone = width !== null && width < PHONE_BELOW;
  const reduced = useReducedMotion();
  const calm = still || reduced;

  // What a person chose in the Columns menu, per view. A column they turned on stays in on a narrow box too.
  const [chosen, setChosen] = useState<Record<string, Record<string, boolean>>>({});
  const chosenHere = chosen[view.id] ?? {};
  const isShown = (column: TableColumn, index: number) =>
    index === 0 ||
    (chosenHere[column.id] ?? (!column.hidden && (width === null || !column.dropBelow || width >= column.dropBelow)));
  const shown = view.columns.filter(isShown);
  const hideable = view.columns.slice(1);

  const order = useMemo(() => sortRows(view, sort), [view, sort]);
  const ids = useMemo(() => order.map((row) => row.id), [order]);
  const rows = useLeaving(order, view.id, calm);
  const picked = view.bulk.length ? ids.filter((id) => selected.includes(id)) : [];
  const hasMenu =
    view.reorder || view.rows.some((row) => row.menu.length > 0) || (phone && view.columns.some((c) => c.copy));

  const [open, setOpen] = useState<string | null>(defaultOpen);
  const openRow = view.rows.find((row) => row.id === open) ?? null;
  const [panelRow, panelLeaving] = usePresence(openRow, PANEL_EXIT_MS, calm);
  const [asking, setAsking] = useState<string | null>(defaultAsking);
  const [menu, setMenu] = useState<{ kind: 'row' | 'columns'; row?: TableRow | undefined; anchor: HTMLElement } | null>(
    null,
  );
  const [menuShown, menuLeaving] = usePresence(menu, MENU_EXIT_MS, calm);
  const [toast, setToast] = useState<{ text: string; turn: number } | null>(null);
  const [toastShown, toastLeaving] = usePresence(toast, 200, calm);
  const [told, setTold] = useState('');
  const [barTall, setBarTall] = useState<number | null>(null);

  const say = useCallback((text: string) => setTold((now) => (now === text ? `${text} ` : text)), []);

  const snap = useGlide(body, ids.join('\n'), calm);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // A question in the bar belongs to the rows it was asked about: it goes when they do.
  if (asking && picked.length === 0) setAsking(null);

  // Code moves the keyboard only when it is on nothing, or already inside the part.
  const mayFocus = () => {
    const now = document.activeElement;
    return !now || now === document.body || !!root.current?.contains(now);
  };

  useLayoutEffect(() => {
    const want = focusAfter.current;
    if (!want) return;
    focusAfter.current = null;
    if (!mayFocus()) return;
    const map = want.to === 'grip' ? grips : want.to === 'dots' ? dots : titles;
    const target =
      want.to === 'columns'
        ? columnsKey.current
        : (map.current.get(want.id) ?? titles.current.get(ids[0] ?? '') ?? selectAll.current);
    target?.focus({ preventScroll: want.to !== 'grip' });
  });

  const switchView = (id: string) => {
    if (id === view.id) return;
    setMenu(null);
    setOpen(null);
    setAsking(null);
    onSelect([]);
    onSort(null);
    onView(id);
  };

  const toggleSort = (column: TableColumn) => {
    snap();
    const next =
      !sort || sort.column !== column.id
        ? { column: column.id, desc: false }
        : !sort.desc
          ? { ...sort, desc: true }
          : null;
    onSort(next);
  };

  const tick = (id: string, range: boolean) => {
    const on = !picked.includes(id);
    const from = lastTicked.current ? ids.indexOf(lastTicked.current) : -1;
    const at = ids.indexOf(id);
    const span = range && from >= 0 ? ids.slice(Math.min(from, at), Math.max(from, at) + 1) : [id];
    lastTicked.current = id;
    onSelect(on ? [...new Set([...picked, ...span])] : picked.filter((item) => !span.includes(item)));
  };

  const tickAll = () => onSelect(picked.length === ids.length ? [] : ids);

  const move = (id: string, from: number, to: number) => {
    const row = view.rows.find((item) => item.id === id);
    if (!row) return;
    const target = Math.min(Math.max(to, 0), ids.length - 1);
    if (target === from) {
      say(words.stays(row.label, from + 1, ids.length));
      return;
    }
    snap();
    const next = [...ids];
    next.splice(target, 0, ...next.splice(from, 1));
    onReorder(next);
    say(words.moved(row.label, target + 1, ids.length));
  };

  const drag = useRowDrag({
    box: body,
    scroller: phone ? null : scroller,
    calm,
    snap,
    onMove: (id, from, to) => move(id, from, to),
  });

  const gripKey = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || drag.dragging) return;
    const from = ids.indexOf(id);
    const to = ({ ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: ids.length - 1 } as Record<string, number>)[
      event.key
    ];
    if (to === undefined) return;
    event.preventDefault();
    focusAfter.current = { to: 'grip', id };
    move(id, from, to);
  };

  const copy = (row: TableRow, column: TableColumn, toast: boolean) => {
    copyText(String(row.values[column.id] ?? '')).then((done) => {
      const text = done ? words.copied(column.header) : words.notCopied;
      say(text);
      if (toast) setToast((now) => ({ text, turn: (now?.turn ?? 0) + 1 }));
    });
  };

  const rowEntries = (row: TableRow): Entry[] => {
    const at = ids.indexOf(row.id);
    const copies: Entry[] = phone
      ? view.columns
          .filter((column) => column.copy && row.values[column.id] !== undefined && row.values[column.id] !== '')
          .map((column) => ({
            id: `copy-${column.id}`,
            label: words.copy(column.header),
            icon: <Copy />,
            run: () => copy(row, column, true),
          }))
      : [];
    const own: Entry[] = row.menu.map((item) => ({ ...item, run: () => onMenu(item.id, row.id) }));
    const moves: Entry[] =
      view.reorder && at >= 0
        ? [
            {
              id: 'move-up',
              label: words.moveUp,
              icon: <ArrowUp />,
              disabled: at === 0,
              run: () => move(row.id, at, at - 1),
            },
            {
              id: 'move-down',
              label: words.moveDown,
              icon: <ArrowDown />,
              disabled: at === ids.length - 1,
              run: () => move(row.id, at, at + 1),
            },
          ]
        : [];
    const danger = own.findIndex((item) => item.danger);
    return danger < 0
      ? [...copies, ...own, ...moves]
      : [...copies, ...own.slice(0, danger), ...moves, ...own.slice(danger)];
  };

  const columnEntries = (): Entry[] =>
    hideable.map((column, index) => {
      const on = isShown(column, index + 1);
      return {
        id: column.id,
        label: column.header,
        checked: on,
        keep: true,
        run: () => setChosen((now) => ({ ...now, [view.id]: { ...now[view.id], [column.id]: !on } })),
      };
    });

  // A menu hangs over the keys of the rows below it, and its key shuts it again. The second click of a double click on
  // the key, or on an item that has just shut the menu, opens nothing.
  const pressOpen = usePress();
  const openMenu = (kind: 'row' | 'columns', anchor: HTMLElement, row?: TableRow) => {
    setMenu((now) => (now && now.anchor === anchor ? null : { kind, row, anchor }));
  };

  const closeMenu = (back: boolean) => {
    if (back && menu) {
      focusAfter.current = menu.kind === 'columns' ? { to: 'columns', id: '' } : { to: 'dots', id: menu.row?.id ?? '' };
    }
    setMenu(null);
  };

  const openPanel = (id: string) => {
    setMenu(null);
    setOpen(id);
  };

  const closePanel = () => {
    if (open) focusAfter.current = { to: 'title', id: open };
    setOpen(null);
  };
  // The dim comes in under the pointer that opened the row: the second click of a double click must not shut it.
  const pressDim = usePress(open);

  const runBulk = (action: string) => {
    onBulk(action, picked);
    setAsking(null);
    onSelect([]);
  };

  const onRootKey = (event: KeyboardEvent<HTMLDivElement>) => {
    holdOnce(event);
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (asking) {
      event.preventDefault();
      setAsking(null);
    } else if (picked.length) {
      event.preventDefault();
      onSelect([]);
    }
  };

  const menuEntries = menuShown
    ? menuShown.kind === 'columns'
      ? columnEntries()
      : menuShown.row
        ? rowEntries(view.rows.find((row) => row.id === menuShown.row?.id) ?? menuShown.row)
        : []
    : [];

  const panel = panelRow && (
    <Panel
      row={panelRow}
      first={first}
      columns={view.columns.slice(1)}
      phone={phone}
      leaving={panelLeaving}
      words={words}
      onClose={closePanel}
      onDim={(event) => pressDim(event, closePanel)}
      mayFocus={mayFocus}
    />
  );

  const titleCell = (row: TableRow) => (
    <div className="dt-first">
      {row.leading && <span className="dt-lead">{row.leading}</span>}
      <div className="dt-first-text">
        <button
          ref={(node) => register(titles, row.id, node)}
          type="button"
          className="dt-title"
          aria-haspopup="dialog"
          onClick={(event) => pressOpen(event, () => openPanel(row.id))}
        >
          <span className="dt-title-words">{row.cells[first.id]}</span>
          <Arrow />
        </button>
        {row.sub != null && <span className="dt-sub">{row.sub}</span>}
      </div>
    </div>
  );

  const dotsKey = (row: TableRow) => (
    <button
      ref={(node) => register(dots, row.id, node)}
      type="button"
      className="dt-dots"
      aria-label={words.actions(row.label)}
      aria-haspopup="menu"
      aria-expanded={menu?.kind === 'row' && menu.row?.id === row.id}
      onClick={(event) => {
        const anchor = event.currentTarget;
        pressOpen(event, () => openMenu('row', anchor, row));
      }}
    >
      <MoreVertical aria-hidden />
    </button>
  );

  const gripKeyFor = (row: TableRow) => (
    <button
      ref={(node) => register(grips, row.id, node)}
      type="button"
      className="dt-grip"
      aria-label={words.move(row.label)}
      aria-describedby={`${panelId}-move`}
      data-dragging={drag.dragging === row.id || undefined}
      onPointerDown={(event) => drag.start(event, row.id)}
      onKeyDown={(event) => gripKey(event, row.id)}
    >
      <GripVertical aria-hidden />
    </button>
  );

  const empty = (
    <div className="dt-empty">
      <p className="dt-empty-title">{view.empty?.title ?? words.empty}</p>
      {view.empty?.note && <p className="dt-empty-note">{view.empty.note}</p>}
    </div>
  );

  const allState = picked.length === 0 ? false : picked.length === ids.length ? true : 'mixed';

  return (
    <div
      ref={root}
      className="dt"
      data-phone={phone}
      data-ready={width !== null}
      data-still={still}
      data-dragging={drag.dragging !== null}
      onKeyDown={onRootKey}
    >
      <div className="dt-head">
        <Tabs
          views={views}
          value={view.id}
          onChange={switchView}
          label={words.views}
          panel={panelId}
          named={words.tab}
        />
        {!phone && hideable.length > 0 && (
          <button
            ref={columnsKey}
            type="button"
            className="dt-key"
            data-look="quiet"
            aria-haspopup="menu"
            aria-expanded={menu?.kind === 'columns'}
            onClick={(event) => {
              const anchor = event.currentTarget;
              pressOpen(event, () => openMenu('columns', anchor));
            }}
          >
            <Columns3 aria-hidden />
            {words.columns}
          </button>
        )}
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${view.id}`} className="dt-pane">
        {phone ? (
          <div ref={body} key={view.id} className="dt-phone" inert={(!!panelRow && !panelLeaving) || undefined}>
            {loading ? (
              <ul className="dt-list" aria-busy>
                {Array.from({ length: view.rows.length || 5 }, (_, index) => (
                  <li key={index} className="dt-li dt-li-bone">
                    <div className="dt-li-row">
                      {view.pictured && <span className="dt-bone dt-bone-tile" />}
                      <span className="dt-li-main">
                        <span className="dt-bone" style={{ width: '58%' }} />
                        <span className="dt-bone dt-bone-small" style={{ width: '36%' }} />
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : rows.length === 0 ? (
              <div className="dt-list">{empty}</div>
            ) : (
              groupRows(rows, view.grouped).map((group) => (
                <section key={group.label ?? ''} className="dt-section">
                  {group.label !== null && (
                    <h3 className="dt-group">
                      {group.count >= MIN_COUNTED ? `${group.label} · ${group.count}` : group.label}
                    </h3>
                  )}
                  <ul className="dt-list" aria-label={group.label ?? view.label}>
                    {group.items.map(({ row, leaving }, index) => {
                      const entries = rowEntries(row);
                      return (
                        <li
                          key={row.id}
                          className="dt-li"
                          data-row-id={row.id}
                          data-leaving={leaving || undefined}
                          inert={leaving || undefined}
                          style={{ '--dt-i': index } as CSSProperties}
                        >
                          <div className="dt-li-row">
                            {view.reorder && <span className="dt-li-grip">{gripKeyFor(row)}</span>}
                            {row.leading && <span className="dt-lead">{row.leading}</span>}
                            <div className="dt-li-main">
                              <button
                                ref={(node) => register(titles, row.id, node)}
                                type="button"
                                className="dt-li-title"
                                data-bold={!view.endBold}
                                aria-haspopup="dialog"
                                onClick={(event) => pressOpen(event, () => openPanel(row.id))}
                              >
                                <span className="dt-title-words">{row.cells[first.id]}</span>
                                <Arrow />
                              </button>
                              {row.line != null && <div className="dt-li-line">{row.line}</div>}
                            </div>
                            {(row.end != null || row.status) && (
                              <div className="dt-li-end">
                                {row.end != null && (
                                  <span className="dt-li-value" data-bold={view.endBold}>
                                    {row.end}
                                  </span>
                                )}
                                {row.status && <StatusText {...row.status} />}
                              </div>
                            )}
                            {entries.length > 0 ? (
                              <span className="dt-li-dots">{dotsKey(row)}</span>
                            ) : (
                              <span className="dt-li-pad" />
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )}
          </div>
        ) : (
          <div className="dt-box">
            <div
              ref={scroller}
              className="dt-scroll"
              inert={(!!panelRow && !panelLeaving) || undefined}
              style={barTall === null ? undefined : ({ '--dt-bar-h': `${barTall}px` } as CSSProperties)}
            >
              <div
                key={view.id}
                role="table"
                aria-label={view.label}
                aria-busy={loading || undefined}
                className="dt-grid"
                data-tall={view.tall}
                style={{ '--dt-cols': template(view, shown, hasMenu) } as CSSProperties}
              >
                <div role="rowgroup" className="dt-rg dt-headgroup">
                  <div role="row" className="dt-row dt-headrow">
                    {view.reorder && (
                      <div role="columnheader" className="dt-th dt-th-grip">
                        <span className="dt-sr">{words.reorder}</span>
                      </div>
                    )}
                    {view.bulk.length > 0 && (
                      <div role="columnheader" className="dt-th dt-th-tick">
                        <Tick
                          tickRef={selectAll}
                          checked={allState}
                          label={words.selectAll(view.noun[1])}
                          onToggle={tickAll}
                          disabled={loading || ids.length === 0}
                        />
                      </div>
                    )}
                    {shown.map((column) => {
                      const on = sort?.column === column.id ? (sort.desc ? 'descending' : 'ascending') : undefined;
                      return (
                        <div
                          key={column.id}
                          role="columnheader"
                          aria-sort={on}
                          className="dt-th"
                          data-end={column.end || undefined}
                          data-sorted={!!on || undefined}
                        >
                          {column.sortable ? (
                            <button type="button" className="dt-sort" onClick={() => toggleSort(column)}>
                              {column.header}
                              <span className="dt-sort-icon" key={on ?? 'none'} aria-hidden>
                                {on === 'ascending' ? (
                                  <ChevronUp />
                                ) : on === 'descending' ? (
                                  <ChevronDown />
                                ) : (
                                  <ChevronsUpDown />
                                )}
                              </span>
                            </button>
                          ) : (
                            column.header
                          )}
                        </div>
                      );
                    })}
                    {hasMenu && (
                      <div role="columnheader" className="dt-th dt-th-menu">
                        <span className="dt-sr">{words.actions(view.noun[1])}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div ref={body} role="rowgroup" className="dt-rg dt-body">
                  {loading ? (
                    Array.from({ length: view.rows.length || 6 }, (_, index) => (
                      <div key={index} role="row" className="dt-row dt-bonerow">
                        {view.reorder && <div role="cell" className="dt-td" />}
                        {view.bulk.length > 0 && (
                          <div role="cell" className="dt-td dt-td-tick">
                            <span className="dt-bone dt-bone-tick" />
                          </div>
                        )}
                        {shown.map((column, at) => (
                          <div key={column.id} role="cell" className="dt-td" data-end={column.end || undefined}>
                            {at === 0 && view.pictured && <span className="dt-bone dt-bone-tile" />}
                            <span className="dt-bone" style={{ width: at === 0 ? '62%' : '48px' }} />
                          </div>
                        ))}
                        {hasMenu && <div role="cell" className="dt-td" />}
                      </div>
                    ))
                  ) : rows.length === 0 ? (
                    <div role="row" className="dt-row dt-emptyrow">
                      <div role="cell" className="dt-td dt-td-empty">
                        {empty}
                      </div>
                    </div>
                  ) : (
                    rows.map(({ row, leaving }, index) => {
                      const isPicked = picked.includes(row.id);
                      return (
                        <div
                          key={row.id}
                          role="row"
                          className="dt-row"
                          data-row-id={row.id}
                          data-picked={isPicked || undefined}
                          data-leaving={leaving || undefined}
                          inert={leaving || undefined}
                          style={{ '--dt-i': index } as CSSProperties}
                        >
                          {view.reorder && (
                            <div role="cell" className="dt-td dt-td-grip">
                              {gripKeyFor(row)}
                            </div>
                          )}
                          {view.bulk.length > 0 && (
                            <div role="cell" className="dt-td dt-td-tick">
                              <Tick
                                checked={isPicked}
                                label={words.select(row.label)}
                                onToggle={(range) => tick(row.id, range)}
                              />
                            </div>
                          )}
                          {shown.map((column, at) => {
                            const value = row.values[column.id];
                            const copyable = column.copy && value !== undefined && value !== '';
                            return (
                              <div
                                key={column.id}
                                role="cell"
                                className="dt-td"
                                data-first={at === 0 || undefined}
                                data-end={column.end || undefined}
                                data-mono={column.mono || undefined}
                                data-sorted={sort?.column === column.id || undefined}
                                data-copy={copyable || undefined}
                              >
                                {at === 0 ? titleCell(row) : <span className="dt-cell">{row.cells[column.id]}</span>}
                                {copyable && (
                                  <CopyKey
                                    label={words.copy(column.header)}
                                    onCopy={() =>
                                      copyText(String(value)).then((done) => {
                                        say(done ? words.copied(column.header) : words.notCopied);
                                        return done;
                                      })
                                    }
                                  />
                                )}
                              </div>
                            );
                          })}
                          {hasMenu && (
                            <div role="cell" className="dt-td dt-td-menu">
                              {rowEntries(row).length > 0 && dotsKey(row)}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {view.bulk.length > 0 && (
                <>
                  <div className="dt-room" data-open={picked.length > 0} aria-hidden />
                  <Dock
                    count={picked.length}
                    actions={view.bulk}
                    noun={view.noun}
                    asking={asking}
                    calm={calm}
                    words={words}
                    onAsk={setAsking}
                    onRun={runBulk}
                    onClear={() => onSelect([])}
                    onTall={setBarTall}
                    onGone={() => {
                      if (mayFocus()) (selectAll.current ?? titles.current.get(ids[0] ?? ''))?.focus();
                    }}
                  />
                </>
              )}
            </div>
            {panel}
          </div>
        )}
      </div>

      {phone && panel}

      {menuShown && (
        <Menu
          key={`${menuShown.kind}-${menuShown.row?.id ?? ''}`}
          entries={menuEntries}
          anchor={menuShown.anchor}
          host={root}
          label={menuShown.kind === 'columns' ? words.columns : words.actions(menuShown.row?.label ?? '')}
          leaving={menuLeaving}
          onClose={closeMenu}
        />
      )}

      {toastShown && (
        <div className="dt-toast" data-state={toastLeaving ? 'closed' : 'open'} aria-hidden>
          <Check aria-hidden />
          {toastShown.text}
        </div>
      )}

      <span className="dt-sr" role="status">
        {told}
      </span>
      <span className="dt-sr" aria-live="polite">
        {picked.length ? words.selected(picked.length) : ''}
      </span>
      {views.some((item) => item.reorder) && (
        <span id={`${panelId}-move`} hidden>
          {words.moveHint}
        </span>
      )}
    </div>
  );
}

/** A state in coloured words, for a cell or a phone row. */
export function StatusText({ label, tone, live = false }: Status) {
  return (
    <span className="dt-status" data-tone={tone} data-live={live || undefined}>
      {label}
    </span>
  );
}

/** A square tile for the picture before a title: an icon, or an agent's first letter, on its own tint. */
export function LeadTile({ children, tint }: { children: ReactNode; tint?: string }) {
  return (
    <span className="dt-tile" style={tint ? ({ '--dt-tint': tint } as CSSProperties) : undefined}>
      {children}
    </span>
  );
}

function register(map: RefObject<Map<string, HTMLButtonElement>>, id: string, node: HTMLButtonElement | null) {
  if (node) map.current.set(id, node);
  else map.current.delete(id);
}

function template(view: TableView, shown: TableColumn[], hasMenu: boolean) {
  return [
    view.reorder ? '44px' : '',
    view.bulk.length ? '48px' : '',
    'minmax(200px, 1fr)',
    ...shown.slice(1).map(() => 'auto'),
    hasMenu ? '52px' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function sortRows(view: TableView, sort: Sort | null): TableRow[] {
  const column = view.columns.find((item) => item.id === sort?.column);
  if (!sort || !column?.sortable) return view.rows;
  const way = sort.desc ? -1 : 1;
  return [...view.rows].sort((a, b) => {
    const x = a.values[column.id];
    const y = b.values[column.id];
    const xNone = x === undefined || x === '';
    const yNone = y === undefined || y === '';
    // Rows with nothing to compare stay at the foot, whichever way the column is sorted.
    if (xNone || yNone) return xNone === yNone ? 0 : xNone ? 1 : -1;
    return way * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)));
  });
}

interface Shown {
  row: TableRow;
  leaving: boolean;
}

/** Keeps a row that left in its place for a moment, so it folds away instead of vanishing. */
function useLeaving(rows: TableRow[], viewId: string, calm: boolean): Shown[] {
  const [before, setBefore] = useState({ rows, viewId });
  const [gone, setGone] = useState<{ row: TableRow; after: string | null }[]>([]);
  if (before.rows !== rows || before.viewId !== viewId) {
    setBefore({ rows, viewId });
    const ids = new Set(rows.map((row) => row.id));
    const same = before.viewId === viewId;
    const left =
      same && !calm
        ? before.rows.flatMap((row, at) => (ids.has(row.id) ? [] : [{ row, after: before.rows[at - 1]?.id ?? null }]))
        : [];
    const kept = same ? gone.filter((item) => !ids.has(item.row.id)) : [];
    if (left.length || kept.length !== gone.length) setGone([...kept, ...left]);
  }

  useEffect(() => {
    if (!gone.length) return;
    const timer = window.setTimeout(() => setGone([]), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [gone]);

  return useMemo(() => {
    if (!gone.length) return rows.map((row) => ({ row, leaving: false }));
    const out: Shown[] = [];
    const placed = new Set<string>();
    const add = (row: TableRow, leaving: boolean) => {
      out.push({ row, leaving });
      placed.add(row.id);
      for (const item of gone) if (item.after === row.id && !placed.has(item.row.id)) add(item.row, true);
    };
    for (const item of gone) if (item.after === null && !placed.has(item.row.id)) add(item.row, true);
    for (const row of rows) add(row, false);
    for (const item of gone) if (!placed.has(item.row.id)) add(item.row, true);
    return out;
  }, [rows, gone]);
}

function groupRows(rows: Shown[], grouped: boolean) {
  if (!grouped) return [{ label: null, count: rows.length, items: rows }];
  const groups = new Map<string, Shown[]>();
  for (const item of rows) {
    const label = item.row.group ?? '';
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  return Array.from(groups, ([label, items]) => ({
    label,
    count: items.filter((item) => !item.leaving).length,
    items,
  }));
}

/**
 * Rows glide to a new place instead of jumping: after a sort, a move, or a drop. Each render notes where every row
 * stands; when the order changes, each row starts from its old place and eases into the new one.
 */
function useGlide(box: RefObject<HTMLElement | null>, orderKey: string, calm: boolean) {
  const tops = useRef(new Map<string, number>());
  const lastKey = useRef(orderKey);
  const running = useRef(new WeakMap<Element, Animation>());

  const snap = () => {
    const node = box.current;
    if (!node) return;
    const origin = node.getBoundingClientRect().top;
    const next = new Map<string, number>();
    node.querySelectorAll<HTMLElement>('[data-row-id]').forEach((row) => {
      next.set(row.dataset.rowId ?? '', row.getBoundingClientRect().top - origin);
    });
    tops.current = next;
  };

  useLayoutEffect(() => {
    const node = box.current;
    const changed = lastKey.current !== orderKey;
    lastKey.current = orderKey;
    if (node && changed && !calm) {
      const rows = Array.from(node.querySelectorAll<HTMLElement>('[data-row-id]'));
      rows.forEach((row) => running.current.get(row)?.cancel());
      const origin = node.getBoundingClientRect().top;
      for (const row of rows) {
        const before = tops.current.get(row.dataset.rowId ?? '');
        if (before === undefined || row.dataset.leaving) continue;
        const shift = before - (row.getBoundingClientRect().top - origin);
        if (Math.abs(shift) < 0.5) continue;
        running.current.set(
          row,
          row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0)' }], GLIDE),
        );
      }
    }
    snap();
  });

  return snap;
}

interface DragNow {
  id: string;
  startY: number;
  clientY: number;
  live: boolean;
  from: number;
  to: number;
  rows: HTMLElement[];
  tops: number[];
  heights: number[];
  slot: number;
  frame: number;
}

/**
 * Drags a row by its grip. The row lifts and follows the pointer; the rows it passes glide out of its way; on release
 * it glides into its new place. Near the top or foot of the box the list scrolls by itself. Escape puts it back.
 */
function useRowDrag({
  box,
  scroller,
  calm,
  snap,
  onMove,
}: {
  box: RefObject<HTMLElement | null>;
  scroller: RefObject<HTMLElement | null> | null;
  calm: boolean;
  snap: () => void;
  onMove: (id: string, from: number, to: number) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const now = useRef<DragNow | null>(null);
  const latest = useRef({ scroller, calm, snap, onMove });
  useLayoutEffect(() => {
    latest.current = { scroller, calm, snap, onMove };
  });
  const stop = useRef<() => void>(() => {});
  const settle = useRef<number>(undefined);

  useEffect(
    () => () => {
      const drag = now.current;
      stop.current();
      window.clearTimeout(settle.current);
      now.current = null;
      if (!drag?.live) return;
      window.cancelAnimationFrame(drag.frame);
      document.body.style.cursor = '';
    },
    [],
  );

  const contentY = (clientY: number) => {
    const port = latest.current.scroller?.current;
    return port ? clientY - port.getBoundingClientRect().top + port.scrollTop : clientY + window.scrollY;
  };

  const place = () => {
    const drag = now.current;
    if (!drag?.live) return;
    const { rows, tops, heights, from, slot } = drag;
    const dy = contentY(drag.clientY) - drag.startY;
    rows[from]!.style.transform = `translateY(${dy}px)`;
    const middle = tops[from]! + heights[from]! / 2 + dy;
    let to = from;
    for (let i = from + 1; i < rows.length; i++) if (middle > tops[i]! + heights[i]! / 2) to = i;
    for (let i = from - 1; i >= 0; i--) if (middle < tops[i]! + heights[i]! / 2) to = i;
    drag.to = to;
    rows.forEach((row, i) => {
      if (i === from) return;
      const shift = from < i && i <= to ? -slot : to <= i && i < from ? slot : 0;
      row.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };

  const edge = () => {
    const drag = now.current;
    if (!drag?.live) return;
    const port = latest.current.scroller?.current;
    const area = port?.getBoundingClientRect();
    const top = area ? area.top : 0;
    const bottom = area ? area.bottom : window.innerHeight;
    const speed =
      drag.clientY < top + EDGE
        ? -Math.ceil((top + EDGE - drag.clientY) / 4)
        : drag.clientY > bottom - EDGE
          ? Math.ceil((drag.clientY - bottom + EDGE) / 4)
          : 0;
    if (speed) {
      if (port) port.scrollTop += speed;
      else window.scrollBy(0, speed);
      place();
    }
    drag.frame = window.requestAnimationFrame(edge);
  };

  const lift = (drag: DragNow) => {
    const rows = Array.from(box.current?.querySelectorAll<HTMLElement>('[data-row-id]') ?? []).filter(
      (row) => !row.dataset.leaving,
    );
    const from = rows.findIndex((row) => row.dataset.rowId === drag.id);
    if (from < 0 || rows.length < 2) return false;
    const rects = rows.map((row) => row.getBoundingClientRect());
    drag.rows = rows;
    drag.tops = rects.map((rect) => contentY(rect.top));
    drag.heights = rects.map((rect) => rect.height);
    drag.slot =
      from < rows.length - 1 ? drag.tops[from + 1]! - drag.tops[from]! : drag.tops[from]! - drag.tops[from - 1]!;
    drag.from = from;
    drag.to = from;
    drag.live = true;
    const glide = latest.current.calm ? '' : `transform ${GLIDE.duration}ms ${GLIDE.easing}`;
    rows.forEach((row, i) => {
      if (i !== from) row.style.transition = glide;
    });
    rows[from]!.dataset.lifted = 'true';
    document.body.style.cursor = 'grabbing';
    setDragging(drag.id);
    drag.frame = window.requestAnimationFrame(edge);
    return true;
  };

  const finish = (commit: boolean) => {
    const drag = now.current;
    stop.current();
    now.current = null;
    if (!drag?.live) return;
    window.cancelAnimationFrame(drag.frame);
    document.body.style.cursor = '';
    setDragging(null);
    const lifted = drag.rows[drag.from]!;
    delete lifted.dataset.lifted;
    if (commit && drag.to !== drag.from) {
      // Notes where every row stands right now, so each one glides from there into its new place.
      latest.current.snap();
      drag.rows.forEach((row) => {
        row.style.transition = '';
        row.style.transform = '';
      });
      latest.current.onMove(drag.id, drag.from, drag.to);
      return;
    }
    const glide = latest.current.calm ? '' : `transform ${GLIDE.duration}ms ${GLIDE.easing}`;
    drag.rows.forEach((row) => {
      row.style.transition = glide;
      row.style.transform = '';
    });
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => drag.rows.forEach((row) => (row.style.transition = '')), GLIDE.duration);
  };

  const start = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0 || now.current) return;
    const drag: DragNow = {
      id,
      startY: contentY(event.clientY),
      clientY: event.clientY,
      live: false,
      from: 0,
      to: 0,
      rows: [],
      tops: [],
      heights: [],
      slot: 0,
      frame: 0,
    };
    now.current = drag;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the window still hears it move.
    }

    const onMoveEvent = (moveEvent: PointerEvent) => {
      drag.clientY = moveEvent.clientY;
      if (!drag.live) {
        if (Math.abs(contentY(moveEvent.clientY) - drag.startY) < DRAG_FROM) return;
        if (!lift(drag)) return finish(false);
      }
      moveEvent.preventDefault();
      place();
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    const onKey = (keyEvent: globalThis.KeyboardEvent) => {
      if (keyEvent.key !== 'Escape' || !drag.live) return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      finish(false);
    };
    window.addEventListener('pointermove', onMoveEvent);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    stop.current = () => {
      window.removeEventListener('pointermove', onMoveEvent);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      stop.current = () => {};
    };
  };

  return { dragging, start };
}

/** Keeps a value on screen for a moment after it goes, so what shows it can leave with motion. */
function usePresence<V>(value: V | null, ms: number, calm: boolean): [V | null, boolean] {
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);
  useEffect(() => {
    if (value !== null || kept === null) return;
    const timer = window.setTimeout(() => setKept(null), calm ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [value, kept, ms, calm]);
  return [value ?? kept, value === null && kept !== null];
}

/** The part's own width, unchanged by any scale a card puts on it. */
function useWidth(node: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    setWidth(element.offsetWidth);
    const watch = new ResizeObserver(([entry]) => {
      const size = entry!.borderBoxSize?.[0]?.inlineSize ?? entry!.contentRect.width;
      setWidth(Math.round(size));
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, [node]);
  return width;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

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

/** The ↗ that slides out of the end of a title under the pointer: the row opens. */
function Arrow() {
  return (
    <span aria-hidden className="dt-arrow-slot">
      <ArrowUpRight className="dt-arrow" />
    </span>
  );
}

function Tick({
  checked,
  label,
  onToggle,
  tickRef,
  disabled = false,
}: {
  checked: boolean | 'mixed';
  label: string;
  /** True when Shift was held: the rows between this tick and the last one go with it. */
  onToggle: (range: boolean) => void;
  tickRef?: RefObject<HTMLButtonElement | null>;
  disabled?: boolean;
}) {
  return (
    <button
      ref={tickRef}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={disabled || undefined}
      className="dt-tick"
      data-state={checked === 'mixed' ? 'mixed' : checked ? 'on' : 'off'}
      onClick={(event) => {
        if (!disabled) onToggle(event.shiftKey);
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden>
        <path className="dt-tick-mark" d="M4.4 8.4l2.4 2.4 4.8-5.2" pathLength={1} />
        <path className="dt-tick-dash" d="M4.75 8h6.5" />
      </svg>
    </button>
  );
}

function CopyKey({ label, onCopy }: { label: string; onCopy: () => Promise<boolean> }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(false), 1400);
    return () => window.clearTimeout(timer);
  }, [done]);
  return (
    <span className="dt-copy" data-done={done}>
      <button
        type="button"
        className="dt-copy-key"
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation();
          onCopy().then(setDone);
        }}
      >
        <span key={String(done)} className="dt-swap" aria-hidden>
          {done ? <Check /> : <Copy />}
        </span>
      </button>
    </span>
  );
}

function Tabs({
  views,
  value,
  onChange,
  label,
  panel,
  named,
}: {
  views: TableView[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  panel: string;
  named: (label: string, count: number) => string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => {
      const on = node.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!on) return;
      const next = { left: on.offsetLeft, width: on.offsetWidth };
      setPill((now) => (now && now.left === next.left && now.width === next.width ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [value, views.length]);

  const at = Math.max(
    views.findIndex((item) => item.id === value),
    0,
  );
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = (
      { ArrowRight: at + 1, ArrowLeft: at - 1 + views.length, Home: 0, End: views.length - 1 } as Record<string, number>
    )[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = next % views.length;
    onChange(views[to]!.id);
    track.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
  };

  return (
    <div ref={track} role="tablist" aria-label={label} className="dt-tabs" data-ready={pill !== null} onKeyDown={onKey}>
      {pill && (
        <span aria-hidden className="dt-tabs-pill" style={{ width: pill.width, translate: `${pill.left}px 0` }} />
      )}
      {views.map((item, index) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            id={`${panel}-${item.id}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panel}
            tabIndex={index === at ? 0 : -1}
            aria-label={named(item.label, item.rows.length)}
            className="dt-tab"
            onClick={() => onChange(item.id)}
          >
            {item.label}
            <span className="dt-tab-count">
              <Digits text={String(item.rows.length)} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface Entry {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** A switch: the menu stays open, and a tick shows its state. */
  checked?: boolean;
  keep?: boolean;
  run: () => void;
}

/**
 * A menu that grows from the corner of the key that opened it, under it or, with no room, above it. The keyboard goes
 * to the first item; the arrow keys walk the items; Escape and Tab close it and give the keyboard back to the key.
 */
function Menu({
  entries,
  anchor,
  host,
  label,
  leaving,
  onClose,
}: {
  entries: Entry[];
  anchor: HTMLElement;
  host: RefObject<HTMLElement | null>;
  label: string;
  leaving: boolean;
  onClose: (back: boolean) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    const box = host.current?.getBoundingClientRect();
    const self = panel.current;
    if (!box || !self) return;
    const at = anchor.getBoundingClientRect();
    const tall = self.offsetHeight + 12;
    const up = window.innerHeight - at.bottom < tall && at.top > tall;
    setPlace({
      right: Math.max(box.right - at.right, 0),
      ...(up ? { bottom: box.bottom - at.top + 6 } : { top: at.bottom - box.top + 6 }),
      transformOrigin: up ? 'right bottom' : 'right top',
    });
  }, [anchor, host]);

  useEffect(() => {
    if (!place || leaving) return;
    const firstItem = panel.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])');
    firstItem?.focus({ preventScroll: true });
  }, [place, leaving]);

  useEffect(() => {
    if (leaving) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || anchor.contains(target)) return;
      close.current(false);
    };
    const away = (event: Event) => {
      if (event.target instanceof Node && panel.current?.contains(event.target)) return;
      close.current(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', away, true);
    window.addEventListener('resize', away);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', away);
    };
  }, [anchor, leaving]);

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => items[(index + items.length) % items.length]?.focus();
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(items.length - 1);
    else if (event.key === 'Escape' || event.key === 'Tab') onClose(true);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={panel}
      className="dt-menu"
      role="menu"
      aria-label={label}
      data-open={!leaving}
      inert={leaving || undefined}
      style={place ?? { visibility: 'hidden' }}
      onKeyDown={onKey}
    >
      {entries.map((entry, index) => (
        <Fragment key={entry.id}>
          {entry.danger && index > 0 && !entries[index - 1]!.danger && (
            <div className="dt-menu-line" role="separator" />
          )}
          <button
            type="button"
            role={entry.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={entry.checked}
            aria-disabled={entry.disabled || undefined}
            tabIndex={-1}
            className="dt-menu-item"
            data-danger={entry.danger || undefined}
            onClick={() => {
              if (entry.disabled) return;
              if (!entry.keep) onClose(true);
              entry.run();
            }}
          >
            {entry.icon && <span className="dt-menu-icon">{entry.icon}</span>}
            <span className="dt-menu-label">{entry.label}</span>
            {entry.checked !== undefined && (
              <span className="dt-menu-mark" data-on={entry.checked}>
                <Check aria-hidden />
              </span>
            )}
          </button>
        </Fragment>
      ))}
    </div>
  );
}

/**
 * The bar for the picked rows. It rises from the foot of the box once a row is picked, over a blur that builds up
 * under it, so it reads over whatever rows pass beneath. It holds its last count while it leaves.
 */
function Dock({
  count,
  actions,
  noun,
  asking,
  calm,
  words,
  onAsk,
  onRun,
  onClear,
  onTall,
  onGone,
}: {
  count: number;
  actions: BulkAction[];
  noun: [string, string];
  asking: string | null;
  calm: boolean;
  words: Words;
  onAsk: (id: string | null) => void;
  onRun: (id: string) => void;
  onClear: () => void;
  /** The bar's height, whenever it changes, so the box keeps room for all of it. */
  onTall: (height: number) => void;
  onGone: () => void;
}) {
  const [shown, leaving] = usePresence(count > 0 ? count : null, BAR_EXIT_MS, calm);
  const bar = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const keys = useRef(new Map<string, HTMLButtonElement>());
  const cancel = useRef<HTMLButtonElement>(null);
  const [wide, setWide] = useState<number | null>(null);
  const backTo = useRef<string | null>(null);
  const ask = actions.find((action) => action.id === asking && action.confirm);
  // The bar rises over the last rows in view, and a question takes the keys' place with its red key where another key
  // was: the second click of a double click, or a press right after either, never acts or clears what was picked.
  const press = usePress(ask ? ask.id : count > 0 ? 'pick' : null);

  // A bar that leaves with the keyboard in it hands the keyboard to the table before it goes inert. The key that was
  // pressed may already be gone, which leaves the keyboard on nothing.
  const gone = useRef(onGone);
  useLayoutEffect(() => {
    gone.current = onGone;
  });
  useLayoutEffect(() => {
    const now = document.activeElement;
    if (leaving && (bar.current?.contains(now) || !now || now === document.body)) gone.current();
  }, [leaving]);

  // A question that wraps makes the bar taller than one line: the room under the rows grows with it, so the last row
  // can still be read above the bar while it asks.
  const tall = useRef(onTall);
  useLayoutEffect(() => {
    tall.current = onTall;
  });
  const up = shown !== null;
  useLayoutEffect(() => {
    const node = bar.current;
    if (!node) return;
    const measure = () => tall.current(node.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [up]);

  useLayoutEffect(() => {
    const node = face.current;
    if (!node) return;
    const measure = () => setWide(node.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [shown, ask]);

  useLayoutEffect(() => {
    const now = document.activeElement;
    if (!bar.current?.contains(now) && now !== document.body) return;
    if (ask) cancel.current?.focus();
    else if (backTo.current) keys.current.get(backTo.current)?.focus();
    backTo.current = null;
  }, [ask]);

  if (shown === null) return null;
  const state = leaving ? 'closed' : 'open';
  const ordered = [...actions.filter((action) => !action.primary), ...actions.filter((action) => action.primary)];

  return (
    <div className="dt-dock">
      <div className="dt-band" data-state={state} aria-hidden>
        {BAND.map((style, index) => (
          <span key={index} style={style} />
        ))}
      </div>
      <div
        ref={bar}
        className="dt-bar"
        data-state={state}
        role="region"
        aria-label={words.bulk}
        inert={leaving || undefined}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          if (ask) {
            backTo.current = ask.id;
            onAsk(null);
          } else onClear();
        }}
      >
        <div className="dt-bar-room" style={wide === null ? undefined : { width: wide }}>
          <div ref={face} key={ask ? `ask-${ask.id}` : 'pick'} className="dt-face">
            {ask?.confirm ? (
              <>
                <span className="dt-ask">
                  <span className="dt-ask-question">
                    {ask.confirm.question(shown, shown === 1 ? noun[0] : noun[1])}
                  </span>
                  <span className="dt-ask-note">{ask.confirm.note}</span>
                </span>
                <span className="dt-bar-keys">
                  <button
                    ref={cancel}
                    type="button"
                    className="dt-key"
                    data-look="quiet"
                    onClick={(event) =>
                      press(event, () => {
                        backTo.current = ask.id;
                        onAsk(null);
                      })
                    }
                  >
                    {words.cancel}
                  </button>
                  <button
                    type="button"
                    className="dt-key"
                    data-look="red"
                    onClick={(event) => press(event, () => onRun(ask.id))}
                  >
                    {ask.icon}
                    {ask.confirm.key}
                  </button>
                </span>
              </>
            ) : (
              <>
                <span className="dt-count">
                  <Digits text={words.selected(shown)} />
                </span>
                <span className="dt-bar-keys">
                  <button type="button" className="dt-key" data-look="quiet" onClick={(event) => press(event, onClear)}>
                    {words.clear}
                  </button>
                  {ordered.map((action) => (
                    <button
                      key={action.id}
                      ref={(node) => register(keys, action.id, node)}
                      type="button"
                      className="dt-key"
                      data-look={action.primary ? 'lit' : undefined}
                      onClick={(event) => press(event, () => (action.confirm ? onAsk(action.id) : onRun(action.id)))}
                    >
                      {action.icon}
                      {action.label}
                    </button>
                  ))}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A row opened: every column of it, the hidden ones too. A panel at the side of the box, or a sheet on a phone. */
function Panel({
  row,
  first,
  columns,
  phone,
  leaving,
  words,
  onClose,
  onDim,
  mayFocus,
}: {
  row: TableRow;
  first: TableColumn;
  columns: TableColumn[];
  phone: boolean;
  leaving: boolean;
  words: Words;
  onClose: () => void;
  /** A press on the dimmed table round the panel. */
  onDim: (event: { detail: number }) => void;
  mayFocus: () => boolean;
}) {
  const titleId = useId();
  const closeKey = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!leaving && mayFocus()) closeKey.current?.focus({ preventScroll: true });
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="dt-sheet" data-phone={phone} data-state={leaving ? 'closed' : 'open'} inert={leaving || undefined}>
      <div className="dt-dim" aria-hidden onClick={onDim} />
      <div
        className="dt-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          // Tab stays inside the panel, going round the close key and any link or button a cell draws.
          if (event.key === 'Tab') {
            const stops = [
              ...event.currentTarget.querySelectorAll<HTMLElement>(
                'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])',
              ),
            ];
            const firstStop = stops[0];
            const lastStop = stops[stops.length - 1];
            if (!firstStop || !lastStop) event.preventDefault();
            else if (document.activeElement === (event.shiftKey ? firstStop : lastStop)) {
              event.preventDefault();
              (event.shiftKey ? lastStop : firstStop).focus();
            }
          }
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}
      >
        <div className="dt-panel-head">
          {row.leading && <span className="dt-lead">{row.leading}</span>}
          <div className="dt-panel-name">
            <h3 id={titleId} className="dt-panel-title">
              {row.cells[first.id]}
            </h3>
            {row.sub != null && <p className="dt-panel-sub">{row.sub}</p>}
          </div>
          <button ref={closeKey} type="button" className="dt-close" aria-label={words.close} onClick={onClose}>
            <X aria-hidden />
          </button>
        </div>
        <dl className="dt-facts">
          {columns.map((column) => (
            <div key={column.id} className="dt-fact">
              <dt>{column.header}</dt>
              <dd data-mono={column.mono || undefined} data-end={column.end || undefined}>
                {row.cells[column.id] ?? '—'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** One digit that rolls to the next: in from below when the number rises, from above when it falls. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }
  return (
    <span className="dt-roll" style={{ '--dt-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="dt-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="dt-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** Text in which only the digits that changed move. */
function Digits({ text }: { text: string }) {
  const pieces = text.split(/(\d)/).filter(Boolean);
  return (
    <>
      {pieces.map((piece, index) => {
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}
