'use client';

import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type MouseEvent,
  type SVGProps,
} from 'react';
import dynamic from 'next/dynamic';

import { BotIcon, DocIcon, PackageIcon, PersonCardIcon, PlayIcon, SearchNoneIcon, WrenchIcon } from '@/parts/kit/icons';
import { buttonLook, ClearMirror, Dialog, useClearMirror } from '@/parts/kit/ui';

import { CopyButton } from './copy-button';
import { FLOWS, flowHref } from './flows';
import { CloseIcon, SearchIcon } from './glyphs';
import { PartCanvas } from './part-card';
import { PART_COPY } from './part-copy';
import { PARTS, preloadPart } from './parts';
import { buildIndex, search, termsOf, TRY } from './search';
import { SHELVES } from './shelves';
import { SiteLink } from './shell';
import { installLine } from './site';

// A flow's app is large: it loads only when the list stops on a flow.
const FlowStage = dynamic(() => import('./flow-card').then((mod) => mod.FlowStage));

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface Entry {
  href: string;
  kind: 'part' | 'flow' | 'page';
  slug: string;
  name: string;
  /** The shelf a part stands on, or what else it is. */
  group: string;
  blurb: string;
  /** Everything else its page says, for the search only. */
  detail: string;
  icon: Icon;
}

interface Section {
  title: string;
  entries: Entry[];
}

const PART_ENTRIES: Entry[] = SHELVES.flatMap((shelf) =>
  shelf.items
    .filter((item) => item.slug in PARTS)
    .map((item) => {
      const copy = PART_COPY[item.slug];
      return {
        href: `/${item.slug}/`,
        kind: 'part' as const,
        slug: item.slug,
        name: PARTS[item.slug].name,
        group: shelf.name,
        blurb: copy?.blurb ?? '',
        detail: [
          copy?.useWhen ?? '',
          ...(copy?.does ?? []),
          ...PARTS[item.slug].states.map((state) => state.label),
        ].join(' '),
        icon: shelf.icon,
      };
    }),
);

const FLOW_ENTRIES: Entry[] = FLOWS.map((flow) => ({
  href: flowHref(flow.slug),
  kind: 'flow',
  slug: flow.slug,
  name: flow.name,
  group: 'Flow',
  blurb: flow.blurb,
  detail: flow.nav,
  icon: PlayIcon,
}));

const page = (slug: string, name: string, blurb: string, detail: string, icon: Icon): Entry => ({
  href: `/${slug}/`,
  kind: 'page',
  slug,
  name,
  group: 'Page',
  blurb,
  detail,
  icon,
});

const PAGE_ENTRIES: Entry[] = [
  page(
    'introduction',
    'Introduction',
    'What Agent Parts is, what is in it, and how to use a part.',
    'start overview guide how',
    DocIcon,
  ),
  page(
    'installation',
    'Installation',
    'Add a part to a project with one line, or copy its files.',
    'install setup shadcn cli npx registry mcp copy files react',
    PackageIcon,
  ),
  page(
    'skill',
    'Skill',
    'Agent Parts inside your coding agent: it picks the part, puts it in, and audits a screen you have.',
    'agent skill skills claude code cursor codex plugin audit review checklist human in the loop npx',
    BotIcon,
  ),
  page(
    'design-system',
    'Design system',
    'The colours and pieces every part is built from: keys, links, chips, options, pills and switches.',
    'kit tokens colors buttons icons dialog toast fields menus glow gradient border',
    WrenchIcon,
  ),
  page('about', 'About', 'Who designs and builds Agent Parts.', 'author designer', PersonCardIcon),
];

const ENTRIES = [...FLOW_ENTRIES, ...PART_ENTRIES, ...PAGE_ENTRIES];
const BY_HREF = new Map(ENTRIES.map((entry) => [entry.href, entry]));
const INDEX = buildIndex(
  ENTRIES.map((entry) => ({
    slug: entry.href,
    name: entry.name,
    shelf: entry.group,
    blurb: entry.blurb,
    detail: entry.detail,
  })),
);

/** The whole site, in the sidebar's order, for an empty field. Pages come last: people come here for parts. */
const BROWSE: Section[] = [
  { title: 'Flows', entries: FLOW_ENTRIES },
  ...SHELVES.map((shelf) => ({
    title: shelf.name,
    entries: PART_ENTRIES.filter((entry) => entry.group === shelf.name),
  })),
  { title: 'Pages', entries: PAGE_ENTRIES },
].filter((section) => section.entries.length);

const RECENT_KEY = 'agent-parts-recent';
const RECENT_MAX = 4;

function readRecent(): string[] {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter((href): href is string => typeof href === 'string' && BY_HREF.has(href)).slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

function remember(href: string) {
  try {
    const list = [href, ...readRecent().filter((other) => other !== href)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Storage off: the list just starts empty next time.
  }
}

const plain = (word: string) => word.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** The text with the start of each word that a typed word begins marked, so the eye finds why it matched. */
function Marked({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  return (
    <>
      {text.split(/([^\p{L}\p{N}]+)/u).map((piece, at) => {
        const word = plain(piece);
        const hit = terms.reduce((best, term) => (word.startsWith(term) && term.length > best ? term.length : best), 0);
        if (!hit) return <Fragment key={at}>{piece}</Fragment>;
        return (
          <Fragment key={at}>
            <mark>{piece.slice(0, hit)}</mark>
            {piece.slice(hit)}
          </Fragment>
        );
      })}
    </>
  );
}

function watchMedia(query: string) {
  return {
    subscribe: (change: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', change);
      return () => list.removeEventListener('change', change);
    },
    read: () => window.matchMedia(query).matches,
  };
}
/** Wide enough for the large view beside the list: below it, nothing is drawn there at all. */
const WIDE = watchMedia('(min-width: 768px)');
const CALM = watchMedia('(prefers-reduced-motion: reduce)');
const useMedia = (media: ReturnType<typeof watchMedia>) =>
  useSyncExternalStore(media.subscribe, media.read, () => false);

/**
 * What the list is on, large: the part itself, a flow's app, or a page's mark. It stands still until the person moves
 * through the list or points at it, and always under reduced motion.
 */
function Preview({ entry, playing, onPlay }: { entry: Entry; playing: boolean; onPlay: () => void }) {
  // A pointer that comes back onto the stage plays the film again.
  const [nonce, setNonce] = useState(1);
  const open = useRef<HTMLAnchorElement>(null);
  const Mark = entry.icon;
  return (
    <div className="site-find-show">
      {/* Not a link: a part's film presses its own keys, and those presses would bubble up and open it. Only a press on
          the stage itself, which is all a pointer can reach, opens the page. */}
      <div
        aria-hidden
        className="site-find-stage"
        data-kind={entry.kind}
        onMouseEnter={() => {
          onPlay();
          setNonce((value) => value + 1);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) open.current?.click();
        }}
      >
        {entry.kind === 'part' && <PartCanvas slug={entry.slug} playing={playing} nonce={nonce} />}
        {entry.kind === 'flow' && <FlowStage slug={entry.slug} playing={playing} />}
        {entry.kind === 'page' && (
          <span className="site-empty-mark">
            <Mark />
          </span>
        )}
      </div>
      <div className="site-find-words">
        <h3 className="min-w-0 flex-1 truncate text-title font-medium leading-6 tracking-title text-ink">
          {entry.name}
        </h3>
        {entry.kind === 'part' && <CopyButton text={installLine(entry.slug)} label="Copy install" />}
        <SiteLink ref={open} data-find href={entry.href} {...buttonLook({ variant: 'primary', size: 'small' })}>
          Open
        </SiteLink>
      </div>
    </div>
  );
}

/**
 * The search over the whole site. The list moves with the arrow keys or the pointer, Enter opens what it is on (⌘
 * Enter in a new tab), Escape clears the field and then closes. Beside the list, the part it is on plays.
 */
export function Find({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [wasOpen, setWasOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  /** The last move came from the keys, so the list scrolls to keep the row in sight. A pointer never scrolls it. */
  const keyed = useRef(false);
  /** The last move came from the pointer, so the large view waits longer: a pointer on its way to Open crosses rows. */
  const pointed = useRef(false);
  const wide = useMedia(WIDE);
  const calm = useMedia(CALM);
  const [moved, setMoved] = useState(false);
  const { snapshot, clearing, capture, end } = useClearMirror(field);
  const own = useId();
  const listId = `${own}-list`;
  const rowId = (at: number) => `${own}-row-${at}`;

  // The large view follows the list a moment behind, so holding an arrow down does not start every part on the way.
  const [shown, setShown] = useState<Entry | undefined>(undefined);

  // Each open starts from an empty field, with what was opened last on top, and the large view already on its first row.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const mine = readRecent();
      end();
      setMoved(false);
      setQuery('');
      setActive(0);
      setRecent(mine);
      setShown(BY_HREF.get(mine[0] ?? '') ?? BROWSE[0]?.entries[0]);
    }
  }

  const terms = termsOf(query);
  const asked = terms.join(' ');
  const typed = query.trim();
  const hits = useMemo(() => (asked ? search(INDEX, asked.split(' ')) : []), [asked]);
  const sections = useMemo<Section[]>(() => {
    if (asked) return [{ title: '', entries: hits.flatMap((hit) => BY_HREF.get(hit.slug) ?? []) }];
    const mine = recent.flatMap((href) => BY_HREF.get(href) ?? []);
    return mine.length ? [{ title: 'Recent', entries: mine }, ...BROWSE] : BROWSE;
  }, [asked, hits, recent]);
  const rows = useMemo(() => sections.flatMap((section) => section.entries), [sections]);
  const at = Math.min(active, rows.length - 1);
  const current = rows[at];

  useEffect(() => {
    if (current === shown) return;
    const timer = window.setTimeout(() => setShown(current), shown && current ? (pointed.current ? 160 : 70) : 0);
    return () => window.clearTimeout(timer);
  }, [current, shown]);

  useEffect(() => {
    for (const near of [rows[at], rows[at + 1], rows[at - 1]]) if (near?.kind === 'part') preloadPart(near.slug);
  }, [rows, at]);

  // One soft slab slides under the row the list is on. A new list puts it in place at once.
  const lastRows = useRef<Entry[] | null>(null);
  useLayoutEffect(() => {
    const mark = glow.current;
    const row = current ? document.getElementById(rowId(at)) : null;
    if (!mark) return;
    const jump = lastRows.current !== rows;
    lastRows.current = rows;
    mark.hidden = !row;
    if (!row) return;
    mark.dataset.jump = String(jump);
    mark.style.transform = `translateY(${row.offsetTop}px)`;
    mark.style.height = `${row.offsetHeight}px`;
    if (keyed.current) {
      keyed.current = false;
      if (at === 0) list.current?.scrollTo({ top: 0 });
      else row.scrollIntoView({ block: 'nearest' });
    }
  });

  const type = (value: string) => {
    pointed.current = false;
    setMoved(true);
    setQuery(value);
    setActive(0);
    list.current?.scrollTo({ top: 0 });
  };

  const move = (step: number) => {
    if (!rows.length) return;
    keyed.current = true;
    pointed.current = false;
    setMoved(true);
    setActive((at + step + rows.length) % rows.length);
  };

  // A plain press on a row or on Open goes there, so the window steps aside. A press for a new tab leaves it open.
  const followed = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-find]');
    if (!link || event.button !== 0) return;
    const href = link.getAttribute('href');
    if (href && BY_HREF.has(href)) remember(href);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    onOpenChange(false);
  };

  const count = rows.length;
  let row = -1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Search Agent Parts" className="site-find">
      <div
        className="site-find-frame"
        onClick={followed}
        onMouseDown={(event) => {
          // A press anywhere but the field, the large view's keys or the list's scroll bar leaves the focus in the field,
          // so the keys and typing go on working. A row still opens on the click.
          const target = event.target as HTMLElement;
          if (target.closest('input, .site-find-words')) return;
          if (target === list.current && event.nativeEvent.offsetX > target.clientWidth) return;
          event.preventDefault();
        }}
      >
        <div className="site-find-field">
          <div className="site-find-well">
            <SearchIcon className="site-find-icon" />
            <input
              ref={field}
              data-autofocus
              type="search"
              role="combobox"
              aria-expanded={count > 0}
              aria-controls={count ? listId : undefined}
              aria-activedescendant={current ? rowId(at) : undefined}
              aria-autocomplete="list"
              aria-label="Search parts, flows and pages"
              placeholder="Search parts"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              value={query}
              onChange={(event) => type(event.target.value)}
              onKeyDown={(event) => {
                // Keys that pick or cancel a word in an input method stay with it: not even the window hears them.
                if (event.nativeEvent.isComposing || event.keyCode === 229) {
                  event.stopPropagation();
                  return;
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  move(event.key === 'ArrowDown' ? 1 : -1);
                } else if (event.key === 'Enter' && current) {
                  event.preventDefault();
                  if (event.metaKey || event.ctrlKey || event.shiftKey) {
                    remember(current.href);
                    window.open(current.href, '_blank', 'noopener');
                  } else document.getElementById(rowId(at))?.click();
                } else if (event.key === 'Escape' && query) {
                  // The window keeps its place: the first Escape only empties the field.
                  event.preventDefault();
                  capture();
                  type('');
                }
              }}
              className="site-find-input"
              data-clearing={clearing || undefined}
            />
            <ClearMirror snapshot={snapshot} onDone={end} />
            <kbd className="site-find-esc" data-hidden={Boolean(query)} aria-hidden>
              esc
            </kbd>
            <button
              type="button"
              className="site-search-clear site-find-clear kit-clear-key"
              data-shown={Boolean(query)}
              aria-hidden={!query || undefined}
              disabled={!query}
              aria-label="Clear search"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                capture();
                type('');
              }}
            >
              <CloseIcon />
            </button>
          </div>
          <button type="button" className="site-find-cancel" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </div>

        <p role="status" className="sr-only">
          {asked ? (count ? `${count} ${count === 1 ? 'result' : 'results'}` : `Nothing matches “${typed}”`) : ''}
        </p>

        {count === 0 ? (
          <div className="site-find-empty">
            <span className="site-empty-mark" aria-hidden>
              <SearchNoneIcon />
            </span>
            <h2 className="mt-5 text-base font-medium leading-6 text-ink">Nothing matches “{typed}”</h2>
            <p className="mt-1.5 max-w-[340px] text-row leading-5 text-soft">
              Try one word, or start from one of these.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {TRY.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="kit-chip"
                  onClick={() => {
                    type(word);
                    field.current?.focus();
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="site-find-main">
            <div ref={list} className="site-find-list">
              <div
                id={listId}
                role="listbox"
                aria-label={asked ? 'Results' : 'Everything on the site'}
                className="site-find-rows"
              >
                <div ref={glow} className="site-find-glow" aria-hidden hidden />
                {sections.map((section) => {
                  const rowsHere = section.entries.map((entry) => {
                    row += 1;
                    const index = row;
                    const Mark = entry.icon;
                    return (
                      <SiteLink
                        key={`${section.title}${entry.href}`}
                        id={rowId(index)}
                        data-find
                        href={entry.href}
                        role="option"
                        aria-selected={index === at}
                        tabIndex={-1}
                        className="site-find-row"
                        onPointerMove={() => {
                          if (index === at) return;
                          pointed.current = true;
                          setMoved(true);
                          setActive(index);
                        }}
                      >
                        <span className="site-find-tile" aria-hidden>
                          <Mark />
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          <Marked text={entry.name} terms={terms} />
                        </span>
                      </SiteLink>
                    );
                  });
                  if (!section.title) return rowsHere;
                  const headId = `${own}-${section.title.replace(/\W/g, '-')}`;
                  return (
                    <div key={section.title} role="group" aria-labelledby={headId} className="site-find-section">
                      <div id={headId} role="presentation" className="site-find-title">
                        {section.title}
                      </div>
                      {rowsHere}
                    </div>
                  );
                })}
              </div>
            </div>
            {wide && (
              <div
                className="site-find-preview"
                onPointerEnter={() => {
                  // Reached across other rows: the view keeps what it showed when the pointer set off.
                  const back = shown ? rows.indexOf(shown) : -1;
                  if (back >= 0 && back !== at) setActive(back);
                }}
              >
                {shown && (
                  <Preview key={shown.href} entry={shown} playing={moved && !calm} onPlay={() => setMoved(true)} />
                )}
              </div>
            )}
          </div>
        )}

        <div className="site-find-foot" aria-hidden>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            Move
          </span>
          <span>
            <kbd>↵</kbd>
            Open
          </span>
          <span>
            <kbd>esc</kbd>
            {query ? 'Clear' : 'Close'}
          </span>
          <span className="ml-auto">
            {asked
              ? `${count} ${count === 1 ? 'result' : 'results'}`
              : `${PART_ENTRIES.length} parts and ${FLOW_ENTRIES.length} flows`}
          </span>
        </div>
      </div>
    </Dialog>
  );
}
