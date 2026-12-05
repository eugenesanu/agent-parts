'use client';

import { useEffect, useId, useMemo, useRef, useState, type SVGProps } from 'react';

import { buttonLook, ClearMirror, useClearMirror } from '@/parts/kit/ui';

import { FlowCard } from './flow-card';
import { FLOWS } from './flows';
import { PART_ORDER, PartCard, SHELF_OF } from './part-card';
import { PART_COPY } from './part-copy';
import { PARTS } from './parts';
import { buildIndex, search, termsOf } from './search';
import { Segmented, tabId } from './segmented';
import { SHELVES } from './shelves';

const ALL = 'All';

/** What the empty search offers instead: words that each find a good handful. */
const TRY = ['Approval', 'Streaming', 'Voice'];

const INDEX = buildIndex([
  ...FLOWS.map((flow) => ({ slug: flow.slug, name: flow.name, shelf: 'Flow', blurb: flow.blurb, detail: flow.nav })),
  ...PART_ORDER.map((slug) => {
    const copy = PART_COPY[slug];
    return {
      slug,
      name: PARTS[slug].name,
      shelf: SHELF_OF[slug] ?? '',
      blurb: copy.blurb,
      detail: [copy.useWhen, ...copy.does].join(' '),
    };
  }),
]);

function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        d="M10.5 3.25A7.25 7.25 0 1 1 10.5 17.75A7.25 7.25 0 1 1 10.5 3.25ZM10.5 6.5A4 4 0 1 0 10.5 14.5A4 4 0 1 0 10.5 6.5Z"
      />
      <path d="M16.1 16.1L20.5 20.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden
      {...props}
    >
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

export function LibraryPage() {
  const [shelf, setShelf] = useState(ALL);
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const { snapshot, clearing, capture, end } = useClearMirror(field);
  const panel = useId();
  // Only shelves that already hold a part get a filter.
  const shelves = [
    ALL,
    ...SHELVES.map((item) => item.name).filter((name) => PART_ORDER.some((slug) => SHELF_OF[slug] === name)),
  ];

  const asked = termsOf(query).join(' ');
  const searching = asked !== '';
  const hits = useMemo(() => (asked ? search(INDEX, asked.split(' ')) : []), [asked]);
  const rank = new Map(hits.map((hit, at) => [hit.slug, at]));
  const partShown = (slug: string) => (shelf === ALL || SHELF_OF[slug] === shelf) && (!searching || rank.has(slug));
  const flowShown = (slug: string) => shelf === ALL && (!searching || rank.has(slug));
  const count = PART_ORDER.filter(partShown).length + FLOWS.filter((flow) => flowShown(flow.slug)).length;
  // Matches the picked shelf hides: the empty page offers them.
  const elsewhere = hits.length - count;
  const typed = query.trim();

  // The cards are drawn once and only hidden or moved after that, so typing never draws a part again.
  const partCards = useMemo(() => PART_ORDER.map((slug) => <PartCard key={slug} slug={slug} />), []);
  const flowCards = useMemo(() => FLOWS.map((flow) => <FlowCard key={flow.slug} slug={flow.slug} />), []);

  // A link can carry a search: /parts/?q=voice. The address follows what is typed, without a new history step.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get('q');
    if (linked) setQuery(linked);
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (typed) url.searchParams.set('q', typed);
    else url.searchParams.delete('q');
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }, [typed]);

  // "/" or ⌘K from anywhere on the page goes to the search.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
      const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;
      const k = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);
      if (!slash && !k) return;
      event.preventDefault();
      field.current?.focus();
      field.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const type = (value: string) => {
    // A new search looks in every shelf.
    if (!typed && value.trim()) setShelf(ALL);
    setQuery(value);
  };
  const tryWord = (word: string) => {
    setShelf(ALL);
    setQuery(word);
  };

  return (
    <div className="mx-auto max-w-[980px]">
      <h1 className="text-[36px] font-medium leading-[44px] tracking-[-0.025em]">Interface parts for AI agents</h1>
      <p className="mt-2 max-w-[560px] text-base text-soft">
        Small, finished pieces for the moments an agent asks, acts, fails and answers. Each one comes with its states,
        its code and a prompt.
      </p>

      <div role="search" className="site-search mt-7">
        <SearchIcon className="site-search-icon" />
        <input
          ref={field}
          type="search"
          value={query}
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            if (query) {
              event.preventDefault();
              setQuery('');
            } else field.current?.blur();
          }}
          placeholder="Search parts: voice, approval, undo…"
          aria-label="Search parts"
          autoComplete="off"
          spellCheck={false}
          className="site-search-input"
          data-clearing={clearing || undefined}
        />
        <ClearMirror snapshot={snapshot} onDone={end} />
        <kbd className="site-search-key" data-hidden={Boolean(query)} aria-hidden>
          /
        </kbd>
        {/* Stays in place when there is nothing to clear, so it can grow in and out. */}
        <button
          type="button"
          className="site-search-clear kit-clear-key"
          data-shown={Boolean(query)}
          aria-hidden={!query || undefined}
          disabled={!query}
          aria-label="Clear search"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            capture();
            setQuery('');
          }}
        >
          <CloseIcon />
        </button>
      </div>

      {/* The shelves are tabs over the grid. On a phone the track runs past the edge and scrolls sideways. */}
      <div className="-mx-5 mt-3 overflow-x-auto px-5 sm:mx-0 sm:px-0" style={{ scrollbarWidth: 'none' }}>
        <div className="w-max py-0.5">
          <Segmented
            tabs
            panel={panel}
            label="Shelf"
            items={shelves.map((name) => ({ id: name, label: name }))}
            value={shelf}
            onChange={setShelf}
          />
        </div>
      </div>

      {/* How many a search found. Read out as it changes; the empty page below says the rest. */}
      <p role="status" className={searching && count > 0 ? 'mt-5 text-[13px] leading-5 text-faint' : 'sr-only'}>
        {searching &&
          (count ? `${count} ${count === 1 ? 'result' : 'results'} for “${typed}”` : `Nothing for “${typed}”`)}
      </p>

      <div
        id={panel}
        role="tabpanel"
        aria-labelledby={tabId(panel, shelf)}
        hidden={count === 0}
        className={`${searching ? 'mt-3' : 'mt-6'} grid gap-x-5 gap-y-9 sm:grid-cols-2`}
      >
        {/* Whole stories built from the parts open the grid, each as wide as the grid. They belong to no shelf. A
            search moves every card into its place by rank, matching flows first. */}
        {FLOWS.map((flow, at) => (
          <div
            key={flow.slug}
            className="sm:col-span-2"
            hidden={!flowShown(flow.slug)}
            style={searching ? { order: (rank.get(flow.slug) ?? 0) - 1000 } : undefined}
          >
            {flowCards[at]}
          </div>
        ))}
        {PART_ORDER.map((slug, at) => (
          <div key={slug} hidden={!partShown(slug)} style={searching ? { order: rank.get(slug) ?? 0 } : undefined}>
            {partCards[at]}
          </div>
        ))}
      </div>

      {count === 0 && (
        <div className="site-empty">
          <span className="site-empty-mark" aria-hidden>
            <SearchIcon />
          </span>
          <h2 className="mt-5 text-[17px] font-medium leading-6 text-ink">
            {elsewhere > 0 ? `No “${typed}” in ${shelf}` : `Nothing matches “${typed}”`}
          </h2>
          <p className="mt-1.5 max-w-[380px] text-[14px] leading-5 text-soft">
            {elsewhere > 0
              ? `${elsewhere} ${elsewhere === 1 ? 'part matches' : 'parts match'} in other shelves.`
              : 'Try one word, or start from one of these.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {elsewhere > 0 ? (
              <button type="button" {...buttonLook({ variant: 'primary' })} onClick={() => setShelf(ALL)}>
                Show all {elsewhere}
              </button>
            ) : (
              TRY.map((word) => (
                <button key={word} type="button" className="kit-chip" onClick={() => tryWord(word)}>
                  {word}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
