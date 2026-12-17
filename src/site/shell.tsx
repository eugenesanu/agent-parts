'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { PlayIcon } from '@/parts/kit/icons';
import { buttonLook, type ButtonLook } from '@/parts/kit/ui';
import { FLOWS, flowHref } from './flows';
import { SearchIcon } from './glyphs';
import { preloadPart } from './preload';
import { TEXT_LINK } from './prose';
import { shelfHref, SHELVES, type Shelf } from './shelves';
import { AUTHOR } from './site';
import { MenuDrawer, MenuKey, useSiteMenu } from './site-menu';

// True after a press on a link inside the site, so the next page starts at its top. Back and forward keep their place.
let fromLink = false;

// The search holds every part's words, so it loads only once someone reaches for it: the key under the pointer or the
// keyboard, or ⌘ or Ctrl going down.
// Loaded by hand, not through next/dynamic: React holds a lazy component's first reveal back by about 300 ms.
type FindView = ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>;
const loadFind = () => import('./find').then((mod): FindView => mod.Find);
const warmFind = () => {
  loadFind().catch(() => {});
};

const PART_SLUGS = new Set(SHELVES.flatMap((shelf) => shelf.items.map((item) => item.slug)));

/** A link to another page of the site. That page is fetched when the pointer or the keyboard reaches the link, not before. */
/** A link drawn as a kit key, for pages rendered on the server, which cannot call buttonLook themselves. */
export function KeyLink({
  look,
  className,
  ...props
}: Omit<ComponentProps<typeof Link>, 'prefetch'> & { look?: ButtonLook }) {
  const key = buttonLook(look, className);
  if (typeof props.href === 'string' && /^https?:/.test(props.href)) {
    const { href, children } = props;
    return (
      <a href={href} target="_blank" rel="noreferrer" {...key}>
        {children}
      </a>
    );
  }
  return <SiteLink {...props} {...key} />;
}

export function SiteLink(props: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
  const [near, setNear] = useState(false);
  // A link to a part also starts loading the part's own code, so its page draws at once, on pages that already hold the list of parts.
  const warm = () => {
    setNear(true);
    const slug = typeof props.href === 'string' ? bare(props.href).slice(1) : '';
    if (PART_SLUGS.has(slug)) preloadPart(slug);
  };
  return (
    <Link
      {...props}
      prefetch={near ? null : false}
      onMouseEnter={warm}
      onFocus={warm}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        // A link to the page that is already open has nowhere to go, so it takes the page back to its top.
        if (props.href === window.location.pathname) {
          const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
          return;
        }
        fromLink = true;
      }}
    />
  );
}

export function GitHubMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <SiteLink
      href="/"
      className="flex items-center gap-[10px] text-ink transition-transform duration-press ease-press active:[--kit-press-time:75ms] active:[transform:var(--kit-press-key)]"
    >
      <svg width="22" height="22" viewBox="0 0 40 40" fill="currentColor" aria-hidden>
        <path
          fillRule="evenodd"
          d="M9 0a9 9 0 1 0 0 18A9 9 0 0 0 9 0Zm0 5.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8ZM31 0a9 9 0 1 1 0 18 9 9 0 0 1 0-18ZM5.1 22.3h7.8a4.8 4.8 0 0 1 4.8 4.8v7.8a4.8 4.8 0 0 1-4.8 4.8H5.1a4.8 4.8 0 0 1-4.8-4.8v-7.8a4.8 4.8 0 0 1 4.8-4.8ZM37 22a2.7 2.7 0 0 1 2.7 2.7V37a2.7 2.7 0 0 1-2.7 2.7H24.7A2.7 2.7 0 0 1 22 37 15 15 0 0 1 37 22Z"
        />
      </svg>
      {/* One pixel up: Funnel Display sits low in its line, so the letters centre on the mark. */}
      <span className="site-bar-word relative -top-px whitespace-nowrap font-[family-name:var(--font-brand)] text-base font-semibold leading-none">
        Agent Parts
      </span>
    </SiteLink>
  );
}

/** A path without its last slash, so "/parts/" and "/parts" are the same page. */
const bare = (path: string) => path.replace(/\/+$/, '') || '/';

/** The raised tile beside a group's name. */
function ShelfMark({ icon: Icon }: { icon: Shelf['icon'] }) {
  return (
    <span
      aria-hidden
      className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-pill bg-chip bg-gradient-to-b from-white/[0.06] to-white/0 text-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)]"
    >
      <Icon width={14} height={14} />
    </span>
  );
}

/** A group's name: a label, not a link, in small capitals beside a raised tile. */
function GroupLabel({ icon, children }: { icon: Shelf['icon']; children: ReactNode }) {
  return (
    <div className="mb-1 flex items-center gap-3 px-3 py-[5px] text-tiny font-semibold uppercase tracking-caps text-faint">
      <ShelfMark icon={icon} />
      {children}
    </div>
  );
}

/** A shelf's name over its parts, leading to the shelf's own page. */
function ShelfLink({ shelf, path }: { shelf: Shelf; path: string }) {
  const href = shelfHref(shelf);
  const current = bare(href) === bare(path);
  return (
    <SiteLink
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`mb-1 flex items-center gap-3 rounded-field px-3 py-[5px] text-tiny font-semibold uppercase tracking-caps transition-colors ${
        current ? 'bg-chip text-ink' : 'text-faint hover:bg-chip hover:text-ink'
      }`}
    >
      <ShelfMark icon={shelf.icon} />
      {shelf.name}
    </SiteLink>
  );
}

/** One page in the list. Its line starts where its group's name does. */
function ItemLink({ href, path, children }: { href: string; path: string; children: ReactNode }) {
  const current = bare(href) === bare(path);
  return (
    <SiteLink
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`ml-9 block rounded-field px-3 py-[7px] text-detail font-medium transition-colors ${
        current ? 'bg-chip text-ink' : 'text-gray-700 hover:bg-chip hover:text-ink'
      }`}
    >
      {children}
    </SiteLink>
  );
}

/** A page of the guide, above the groups: its line starts at the list's edge, since it stands under no tile. */
function GuideLink({ href, path, children }: { href: string; path: string; children: ReactNode }) {
  const current = bare(href) === bare(path);
  return (
    <SiteLink
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`block rounded-field px-3 py-[7px] text-detail font-medium transition-colors ${
        current ? 'bg-chip text-ink' : 'text-gray-700 hover:bg-chip hover:text-ink'
      }`}
    >
      {children}
    </SiteLink>
  );
}

function Sidebar({ path }: { path: string }) {
  const list = useRef<HTMLElement>(null);

  // The list keeps its own scroll between pages. It only moves when the open page's line is out of sight.
  useEffect(() => {
    const box = list.current;
    const line = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !line) return;
    const frame = box.getBoundingClientRect();
    const at = line.getBoundingClientRect();
    if (at.top < frame.top || at.bottom > frame.bottom) {
      box.scrollTop += at.top - frame.top - (box.clientHeight - at.height) / 2;
    }
  }, [path]);

  return (
    <nav
      ref={list}
      aria-label="Parts"
      className="site-scroll sticky top-16 hidden h-[calc(100vh-64px)] w-[248px] flex-shrink-0 overflow-y-auto px-4 pb-10 pt-6 lg:block"
    >
      <div className="px-3 pb-2 text-xs text-faint">Getting started</div>
      <GuideLink href="/introduction/" path={path}>
        Introduction
      </GuideLink>
      <GuideLink href="/installation/" path={path}>
        Installation
      </GuideLink>
      <GuideLink href="/skill/" path={path}>
        Skill
      </GuideLink>
      <GuideLink href="/design-system/" path={path}>
        Design system
      </GuideLink>

      <div aria-hidden className="h-6" />
      {/* Whole stories built from the parts. */}
      <div className="pb-3">
        <GroupLabel icon={PlayIcon}>Flows</GroupLabel>
        {FLOWS.map((flow) => (
          <ItemLink key={flow.slug} href={flowHref(flow.slug)} path={path}>
            {flow.nav}
          </ItemLink>
        ))}
      </div>
      {SHELVES.map((shelf) => (
        <div key={shelf.name} className="pb-3">
          <ShelfLink shelf={shelf} path={path} />
          {shelf.items.map((item) => (
            <ItemLink key={item.name} href={`/${item.slug}/`} path={path}>
              {item.name}
            </ItemLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Out of sight until the keyboard reaches it: the first stop on every page, so the list of parts can be passed in one press. */
function SkipLink() {
  return (
    <a href="#main" {...buttonLook({ variant: 'primary' }, 'site-skip')}>
      Skip to content
    </a>
  );
}

/**
 * A page's key in the top bar; on a phone the menu has it instead. `current` is "page" on the key's own page, and "true"
 * on the other pages of the section it leads to.
 */
function NavKey({ href, current, children }: { href: string; current?: 'page' | 'true'; children: ReactNode }) {
  return (
    <SiteLink href={href} aria-current={current} {...buttonLook({}, 'site-bar-page')}>
      {children}
    </SiteLink>
  );
}

/** The key in the top bar that opens the search. Its key cap says the shortcut of the machine it is on. */
export function FindKey({ onOpen }: { onOpen: () => void }) {
  const [mac, setMac] = useState<boolean | null>(null);
  useEffect(() => setMac(onMac()), []);
  return (
    <button
      type="button"
      {...buttonLook({}, 'site-find-key')}
      aria-label="Search"
      aria-haspopup="dialog"
      aria-keyshortcuts={mac === null ? undefined : mac ? 'Meta+K' : 'Control+K'}
      onClick={onOpen}
      onPointerEnter={warmFind}
      onFocus={warmFind}
    >
      <SearchIcon />
      <span className="site-find-key-word">Search</span>
      <kbd className="site-find-key-cap" data-keys={mac === null ? undefined : ''} aria-hidden>
        {mac === false ? 'Ctrl K' : '⌘K'}
      </kbd>
    </button>
  );
}

/** An Apple keyboard, where the search key is ⌘K; elsewhere it is Ctrl K. */
function onMac() {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent);
}

/** True once the page has scrolled away from its top. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 4);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return scrolled;
}

function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-[1296px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 pb-10 pt-8 text-detail text-faint sm:px-7">
      <span>
        Designed and built by{' '}
        {/* Inside a sentence the link carries its underline: soft beside faint is too close to tell by colour. */}
        <a href={AUTHOR.url} target="_blank" rel="noreferrer" className={TEXT_LINK} data-tone="soft">
          {AUTHOR.name}
        </a>
      </span>
      <SiteLink href="/about/" className="text-soft transition-colors hover:text-ink">
        About
      </SiteLink>
    </footer>
  );
}

/**
 * The frame every page shares: the top bar and, on the pages of the library, the list of parts at the left.
 * It sits in the root layout, so moving between pages swaps only the page and leaves the frame as it is.
 * A flow gets no frame.
 */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const path = bare(pathname);
  // The home page and About stand alone; every other address belongs to the library and gets its list.
  // Only real addresses pick another frame: a missing page gets the library's, as its prerendered 404 has it.
  const about = path === '/about';
  // A flow is a small app of its own and takes the whole page, with its own way back.
  const flow = FLOWS.some((item) => bare(flowHref(item.slug)) === path);
  const library = path !== '/' && !about;
  const shelf =
    path === '/parts' ||
    path.startsWith('/parts/') ||
    path === '/introduction' ||
    path === '/installation' ||
    path === '/skill' ||
    path === '/design-system' ||
    PART_SLUGS.has(path.slice(1));
  const scrolled = useScrolled();
  // Off until first asked for, then kept, so a second open is instant.
  const [find, setFind] = useState<'off' | 'open' | 'shut'>('off');
  const [Find, setFindView] = useState<FindView | null>(null);
  const ready = useRef(false);
  const openFind = () => setFind('open');
  const menu = useSiteMenu(path);

  // Asked for before its code is here: it opens as soon as the code lands. A failed load leaves it off, to try again.
  useEffect(() => {
    if (find === 'off' || Find) return;
    let live = true;
    loadFind()
      .then((view) => {
        if (!live) return;
        ready.current = true;
        setFindView(() => view);
      })
      .catch(() => live && setFind('off'));
    return () => {
      live = false;
    };
  }, [find, Find]);

  // ⌘K or Ctrl K opens the search from anywhere, and closes it again. "/" opens it too, away from a field, on a page
  // without a search of its own.
  useEffect(() => {
    const mac = onMac();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Meta' || event.key === 'Control') {
        warmFind();
        return;
      }
      // Escape before the window's code has come in: it does not pop up after all.
      if (event.key === 'Escape' && !ready.current) {
        setFind((now) => (now === 'open' ? 'off' : now));
        return;
      }
      if (event.defaultPrevented || event.altKey) return;
      // The key's place as well as its letter, so the shortcut works on a keyboard that does not type Latin letters.
      const k =
        (mac ? event.metaKey : event.ctrlKey) &&
        !event.shiftKey &&
        (event.key.toLowerCase() === 'k' || event.code === 'KeyK');
      const target = event.target instanceof Element ? event.target : null;
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
      const slash =
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !typing &&
        !document.querySelector('[data-page-search]');
      if (!k && !slash) return;
      event.preventDefault();
      setFind((now) => (k && now === 'open' ? 'shut' : 'open'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const finder = find !== 'off' && Find && (
    <Find open={find === 'open'} onOpenChange={(next) => setFind(next ? 'open' : 'shut')} />
  );

  useEffect(() => {
    const back = () => {
      fromLink = false;
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  useLayoutEffect(() => {
    if (!fromLink) return;
    fromLink = false;
    window.scrollTo(0, 0);
  }, [pathname]);

  if (flow) {
    return (
      <>
        <SkipLink />
        {children}
        {finder}
      </>
    );
  }

  return (
    <>
      <div ref={menu.page} className="site-page flex min-h-screen flex-col">
        <SkipLink />
        {/* See-through over the top of the page; once the page scrolls it gets its own ground and a line under it. */}
        <header data-scrolled={scrolled} className="site-bar sticky top-0 z-10 flex-shrink-0">
          <div className="mx-auto flex h-16 max-w-[1296px] items-center justify-between px-5 sm:px-7">
            <Wordmark />
            <nav aria-label="Site" className="flex items-center gap-2">
              <FindKey onOpen={openFind} />
              <NavKey href="/parts/" current={path === '/parts' ? 'page' : shelf ? 'true' : undefined}>
                See parts
              </NavKey>
              <NavKey href="/about/" current={about ? 'page' : undefined}>
                About
              </NavKey>
              <MenuKey onOpen={menu.open} />
            </nav>
          </div>
        </header>

        {library ? (
          <div className="mx-auto flex w-full max-w-[1296px]">
            <Sidebar path={pathname} />
            <main id="main" className="min-w-0 flex-1 scroll-mt-16 px-7 pb-24 pt-8 lg:pl-6 lg:pr-10">
              {children}
            </main>
          </div>
        ) : (
          <>
            <main id="main" className="min-w-0 flex-1 scroll-mt-16 px-5 pb-24 sm:px-7">
              {children}
            </main>
            <Footer />
          </>
        )}
      </div>
      <MenuDrawer
        drawer={menu.drawer}
        panel={menu.panel}
        path={path}
        inParts={path.startsWith('/parts/') || PART_SLUGS.has(path.slice(1))}
        onClose={menu.close}
        onSearch={() => {
          menu.close();
          openFind();
        }}
      />
      {finder}
    </>
  );
}
