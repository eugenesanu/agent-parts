'use client';

import { useEffect, useRef, type MouseEvent, type RefObject } from 'react';
import { ArrowUpRight } from 'lucide-react';

import { buttonLook } from '@/parts/kit/ui';

import { FindKey, SiteLink, Wordmark } from './shell';
import { REPO_URL } from './site';

const PAGES = [
  { href: '/parts/', name: 'Parts' },
  { href: '/introduction/', name: 'Introduction' },
  { href: '/installation/', name: 'Installation' },
  { href: '/skill/', name: 'Skill' },
  { href: '/design-system/', name: 'Design system' },
  { href: '/about/', name: 'About' },
];
/** From here up the bar shows its links itself, as in globals.css. */
const WIDE = '(min-width: 640px)';

/**
 * The phone's menu: a drawer that looks to lie behind the page. The page shrinks to a card and slides left, and the
 * drawer opens from the right along the page's own edge, in the same time on the same curve.
 *
 * <html data-menu> says where it is, and globals.css moves everything from that: "still" while the page is held to the
 * screen and has not left yet, "open", and "leaving" until the page is back in place. On its way out the dialog is
 * already shut, so the page answers at once and the keyboard is back on the key that opened it.
 */
export function useSiteMenu(path: string) {
  const page = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The card stays on the screen when the page moves under it: a new page starting at its top, a phone turned.
    const follow = () => {
      if (document.documentElement.dataset.menu) pin(page.current);
    };
    const drop = () => finish(page.current, drawer.current);
    const wide = window.matchMedia(WIDE);
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
    wide.addEventListener('change', drop);
    return () => {
      window.removeEventListener('scroll', follow);
      window.removeEventListener('resize', follow);
      wide.removeEventListener('change', drop);
      delete document.documentElement.dataset.menu;
    };
  }, []);

  const open = () => {
    const root = document.documentElement;
    const dialog = drawer.current;
    if (!dialog || dialog.open) return;
    pin(page.current);
    root.dataset.menu ??= 'still';
    dialog.showModal();
    // Drawn once where they start, so the page, its edge and the drawer all have a place to move from.
    void getComputedStyle(root, '::after').transform;
    void panel.current?.offsetWidth;
    root.dataset.menu = 'open';
    panel.current?.querySelector<HTMLElement>('nav a')?.focus({ preventScroll: true });
  };

  const close = () => {
    const root = document.documentElement;
    if (root.dataset.menu !== 'open') return;
    root.dataset.menu = 'leaving';
    drawer.current?.close();
    const moving = [page.current, panel.current].flatMap((node) => node?.getAnimations() ?? []);
    // Opened again before the page was back: it stays held.
    void Promise.allSettled(moving.map((move) => move.finished)).then(() => {
      if (root.dataset.menu === 'leaving') finish(page.current, drawer.current);
    });
  };

  // Back or forward under an open menu.
  const shut = useRef(close);
  useEffect(() => {
    shut.current = close;
  });
  useEffect(() => shut.current(), [path]);

  return { page, drawer, panel, open, close };
}

/** Cuts the page to the part of it on screen, and shrinks it about the middle of that. */
function pin(page: HTMLElement | null) {
  if (!page) return;
  const top = window.scrollY;
  const foot = top + window.innerHeight;
  page.style.transformOrigin = `50% ${(top + foot) / 2}px`;
  page.style.clipPath = `inset(${top}px 0 calc(100% - ${foot}px) round var(--site-menu-corner))`;
}

function finish(page: HTMLElement | null, drawer: HTMLDialogElement | null) {
  delete document.documentElement.dataset.menu;
  page?.style.removeProperty('transform-origin');
  page?.style.removeProperty('clip-path');
  drawer?.close();
}

/** Two lines. On the open menu's own key they turn into a cross. */
function Burger() {
  return (
    <span className="site-burger" aria-hidden>
      <i />
      <i />
    </span>
  );
}

/** The key in the top bar, on a phone only. */
export function MenuKey({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      {...buttonLook({}, 'site-menu-key')}
      aria-label="Menu"
      aria-haspopup="dialog"
      onClick={(event) => {
        // Safari leaves the focus where it was on a press: held here, the dialog gives it back to this key.
        event.currentTarget.focus({ preventScroll: true });
        onOpen();
      }}
    >
      <Burger />
    </button>
  );
}

/** The drawer. It stands beside the page, never in it, or it would shrink and slide with it. */
export function MenuDrawer({
  drawer,
  panel,
  path,
  inParts,
  onClose,
  onSearch,
}: {
  drawer: RefObject<HTMLDialogElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  path: string;
  /** On a shelf or a part, which have no line of their own here. */
  inParts: boolean;
  onClose: () => void;
  onSearch: () => void;
}) {
  // A press on the page beside the drawer, or on a link in it. A link opened in another tab leaves the menu open.
  const press = (event: MouseEvent<HTMLDialogElement>) => {
    const link = event.target instanceof Element && event.target.closest('a');
    const away = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.target === drawer.current || (link && !away)) onClose();
  };
  const current = (href: string) => {
    if (href === `${path}/`) return 'page';
    return href === '/parts/' && inParts ? 'true' : undefined;
  };

  return (
    <dialog
      ref={drawer}
      className="site-menu"
      aria-label="Menu"
      onClick={press}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Shut by the browser itself, which may not ask first.
      onClose={onClose}
    >
      <div ref={panel} className="site-menu-panel">
        {/* As high as the top bar, with the same two keys, so the cross lands where the menu's key was. */}
        <div className="site-bar site-menu-bar">
          <Wordmark />
          <div className="flex items-center gap-[6px]">
            <FindKey onOpen={onSearch} />
            <button type="button" {...buttonLook({}, 'site-menu-key')} aria-label="Close menu" onClick={onClose}>
              <Burger />
            </button>
          </div>
        </div>
        <nav aria-label="Pages" className="site-menu-list">
          {PAGES.map(({ href, name }) => (
            <SiteLink key={href} href={href} aria-current={current(href)} className="site-menu-link">
              {name}
            </SiteLink>
          ))}
        </nav>
        <div className="site-menu-foot">
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
            <ArrowUpRight aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </dialog>
  );
}
