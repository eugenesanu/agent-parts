'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type UIEvent,
} from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, X } from 'lucide-react';

import { DocIcon } from '@/parts/kit/icons';
import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './side-panel.css';

export type SidePanelState = 'closed' | 'open' | 'writing' | 'older';

export interface PanelSection {
  /** Names the section, so a version can say which one it rewrote. */
  id: string;
  title?: string;
  /** The section's text: paragraphs, a list, a small table. The panel sets their type. */
  body: ReactNode;
}

export interface PanelVersion {
  sections: PanelSection[];
  /** One short fact for the card in the chat, as the app words it: "5 sections". */
  detail?: string;
  /** The id of the section this version rewrote. It is marked while it is written, and for 2 seconds after. */
  changed?: string;
}

export interface SidePanelProps {
  /** The chat beside the panel. Put a PanelCard where the agent made each version. */
  children: ReactNode;
  /** The document's name, on every card and over the panel. */
  title: string;
  /** Every version, oldest first. A new one is added at the end; the earlier ones stay as they were. */
  versions: PanelVersion[];
  /** Which version is shown, counted from 1. Leave out to let the part keep it: a new version is then shown at once. */
  version?: number;
  onVersion?: (version: number) => void;
  /** Whether the panel is open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  /** A card in the chat was pressed while the panel was shut: open it on that version. */
  onOpen?: (version: number) => void;
  onClose?: () => void;
  /** The newest version is still being written. */
  writing?: boolean;
  /** Give it to do the copying yourself. Without it, the shown version's text goes on the clipboard. */
  onCopy?: (text: string, version: number) => void;
  /** Draws Copy as just pressed, for a picture. */
  defaultCopied?: boolean;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  /** What the card calls a document with one version. */
  kind: 'Document',
  version: (version: number) => `Version ${version}`,
  writing: 'Writing…',
  /** Read before a card's words, so a screen reader hears what pressing it does. */
  open: 'Open',
  close: 'Close',
  /** The close button on a phone, where the panel covers the chat. */
  back: 'Back to the chat',
  copy: 'Copy',
  copied: 'Copied',
  earlier: 'Earlier version',
  later: 'Later version',
  first: 'No earlier version',
  last: 'No later version',
  of: 'of',
  /** The counter between the chevrons: "2 of 3". */
  counter: (version: ReactNode, versions: ReactNode, of: string): ReactNode => (
    <>
      {version} {of} {versions}
    </>
  ),
  /** Read once by screen readers each time the version changes, and the name of the switch. */
  versions: (version: number, versions: number) => `Version ${version} of ${versions}`,
  opened: (title: string) => `${title} opened`,
  /** The name of the text's scrolling area. */
  body: (title: string, version: number, versions: number) =>
    versions > 1 ? `${title}, version ${version} of ${versions}` : title,
};

/** Below this width, in px, the panel covers the chat instead of standing beside it. The CSS says the same. */
const NARROW = 720;
/** How long the check stands in for the copy icon, in ms. */
const COPIED_MS = 1500;
/** How long a rewritten section stays marked once its words are in, in ms. */
const MARK_MS = 2000;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Copies with the Clipboard API, and the old way where that is not allowed. Says whether it worked. */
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

/** A number that changes: only it moves, in from below going up and from above going down. The first draw stays put. */
function Roll({ value }: { value: number }) {
  const [roll, setRoll] = useState({ value, gone: null as number | null, way: 1, turn: 0 });
  if (roll.value !== value) {
    setRoll({ value, gone: roll.value, way: value > roll.value ? 1 : -1, turn: roll.turn + 1 });
  }
  return (
    <span className="pn-roll" style={{ '--pn-way': roll.way } as CSSProperties}>
      {roll.gone !== null && (
        <span
          key={`gone-${roll.turn}`}
          className="pn-roll-gone"
          onAnimationEnd={() => setRoll((now) => ({ ...now, gone: null }))}
        >
          {roll.gone}
        </span>
      )}
      <span key={roll.turn} className={roll.turn > 0 ? 'pn-roll-now' : undefined}>
        {value}
      </span>
    </span>
  );
}

interface Shared {
  title: string;
  versions: PanelVersion[];
  count: number;
  shown: number;
  open: boolean;
  writing: boolean;
  panelId: string;
  words: typeof WORDS;
  press: (event: { detail: number }, version: number) => void;
}

const PanelContext = createContext<Shared | null>(null);

/** The document in the chat, where the agent made one version of it. Pressing it shows that version beside the chat. */
export function PanelCard({ version }: { version: number }) {
  const shared = useContext(PanelContext);
  if (!shared) return null;
  const { title, versions, count, shown, open, writing, panelId, words, press } = shared;
  const detail = versions[version - 1]?.detail;
  const isOpen = open && shown === version;
  const busy = writing && version === count;
  const name = count > 1 ? words.version(version) : words.kind;
  const line = busy ? words.writing : detail ? `${name} · ${detail}` : name;

  return (
    <button
      type="button"
      className="pn-card"
      data-version={version}
      data-open={isOpen}
      aria-expanded={isOpen}
      aria-controls={panelId}
      // The card that is open shuts the panel when pressed again, and its name says so.
      data-tip={isOpen ? words.close : undefined}
      onClick={(event) => press(event, version)}
      onKeyDown={holdOnce}
    >
      <span className="pn-sr">{isOpen ? words.close : words.open} </span>
      <span className="pn-card-mark" aria-hidden>
        <DocIcon />
      </span>
      <span className="pn-card-words">
        <span className="pn-card-title">{title}</span>
        <Shimmer key={line} on={busy} className="pn-card-line">
          {line}
        </Shimmer>
      </span>
    </button>
  );
}

export function SidePanel({
  children,
  title,
  versions,
  version,
  onVersion,
  open,
  defaultOpen = false,
  onOpen,
  onClose,
  writing = false,
  onCopy,
  defaultCopied = false,
  still = false,
  words: ownWords,
}: SidePanelProps) {
  const words = { ...WORDS, ...ownWords };
  const count = Math.max(versions.length, 1);
  const [ownVersion, setOwnVersion] = useState(count);
  // Left to itself, the part shows each new version as it arrives.
  const [seen, setSeen] = useState(count);
  if (seen !== count) {
    setSeen(count);
    if (count > seen) setOwnVersion(count);
  }
  const shown = Math.min(Math.max(version ?? ownVersion, 1), count);
  const current = versions[shown - 1] ?? { sections: [] };
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const isOpen = open ?? ownOpen;
  const busy = writing && shown === count;

  const [narrow, setNarrow] = useState(false);
  const [copied, setCopied] = useState(defaultCopied);
  const [scrolled, setScrolled] = useState(false);
  // How the shown version came to be there: only a change after the first draw rises in.
  const [arrival, setArrival] = useState<'swap' | undefined>(undefined);
  // The version whose rewritten section is marked: from the start of its writing until 2 seconds after it ends.
  const [marked, setMarked] = useState<number | null>(writing ? count : null);
  const [wasWriting, setWasWriting] = useState(writing);
  if (wasWriting !== writing) {
    setWasWriting(writing);
    if (writing) setMarked(count);
  }

  // One line for screen readers: the panel opening, a change of version, a copy. Each said once, never on the first draw.
  const [said, setSaid] = useState('');
  const place = `${shown}/${count}`;
  const [lastPlace, setLastPlace] = useState(place);
  const [lastOpen, setLastOpen] = useState(isOpen);
  if (lastPlace !== place || lastOpen !== isOpen) {
    if (lastPlace !== place) {
      setArrival('swap');
      setSaid(words.versions(shown, count));
    }
    if (lastOpen !== isOpen && isOpen) setSaid(words.opened(title));
    setLastPlace(place);
    setLastOpen(isOpen);
  }

  const panelId = useId();
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  // Opened by a press on a card: the keyboard goes into the panel. Opened by the agent: it stays where it was, unless
  // the panel now covers it.
  const pressed = useRef(false);
  // While the newest version is written, the text is followed down, until the person scrolls up to read.
  const follow = useRef(true);

  useEffect(() => {
    if (!copied || still) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied, still]);

  useEffect(() => {
    if (writing || marked === null || still) return;
    const timer = window.setTimeout(() => setMarked(null), MARK_MS);
    return () => window.clearTimeout(timer);
  }, [writing, marked, still]);

  // Measured by its own width, like the CSS, so the close button turns into a back arrow where the panel covers the chat.
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => setNarrow(node.clientWidth < NARROW);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  // A layout effect, so focus moves before the browser drops it from a panel, or a chat, that has just turned inert.
  useLayoutEffect(() => {
    const chat = root.current?.querySelector('.pn-chat');
    if (isOpen && (pressed.current || (narrow && chat?.contains(document.activeElement)))) {
      pressed.current = false;
      heading.current?.focus({ preventScroll: true });
    }
    if (!isOpen && panel.current?.contains(document.activeElement)) {
      root.current?.querySelector<HTMLElement>(`.pn-card[data-version="${shown}"]`)?.focus({ preventScroll: true });
    }
  }, [isOpen, shown, narrow]);

  // A version that rewrote one section brings that section into view as its writing starts, and only then.
  const changedNow = writing ? versions[count - 1]?.changed : undefined;
  useLayoutEffect(() => {
    if (!writing) return;
    follow.current = true;
    const body = scroller.current;
    const section = changedNow ? body?.querySelector<HTMLElement>(`[data-section="${CSS.escape(changedNow)}"]`) : null;
    if (!body || !section) return;
    const top = section.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
    if (top >= body.scrollTop && top + section.offsetHeight <= body.scrollTop + body.clientHeight) return;
    body.scrollTo({ top: Math.max(0, top - 20), behavior: still || reducedMotion() ? 'auto' : 'smooth' });
  }, [writing, count, changedNow, still]);

  // A version written from the top is followed down as it grows.
  useLayoutEffect(() => {
    const body = scroller.current;
    if (!busy || current.changed || !body || !follow.current) return;
    body.scrollTop = body.scrollHeight;
  });

  const show = (to: number) => {
    if (to < 1 || to > count || to === shown) return;
    if (version === undefined) setOwnVersion(to);
    onVersion?.(to);
  };

  const close = () => {
    if (open === undefined) setOwnOpen(false);
    onClose?.();
  };

  // The cards and the close key share one guard. A card opens the panel and, open, shuts it: the second click of a
  // double click, or a press just after the panel came, went or turned to another version, would undo the first.
  const guard = usePress(`${isOpen}|${shown}`);
  const press = (event: { detail: number }, to: number) =>
    guard(event, () => {
      if (isOpen && to === shown) {
        close();
        return;
      }
      show(to);
      if (isOpen) return;
      pressed.current = true;
      if (open === undefined) setOwnOpen(true);
      onOpen?.(to);
    });

  const copy = () => {
    if (copied) return;
    const text = doc.current?.innerText.trim() ?? '';
    const done = (worked: boolean) => {
      if (!worked) return;
      setCopied(true);
      setSaid(words.copied);
    };
    if (onCopy) {
      onCopy(text, shown);
      done(true);
    } else {
      copyText(text).then(done);
    }
  };

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const body = event.currentTarget;
    setScrolled(body.scrollTop > 0);
    follow.current = body.scrollHeight - body.scrollTop - body.clientHeight < 32;
  };

  const onPanelKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  const onSwitchKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(shown + (event.key === 'ArrowLeft' ? -1 : 1));
  };

  const state: SidePanelState = !isOpen ? 'closed' : busy ? 'writing' : shown < count ? 'older' : 'open';
  const atFirst = shown === 1;
  const atLast = shown === count;
  const shared: Shared = { title, versions, count, shown, open: isOpen, writing, panelId, words, press };

  const closeButton = (
    <button
      type="button"
      className="pn-icon"
      data-act={narrow ? 'back' : 'close'}
      aria-label={narrow ? words.back : words.close}
      data-tip={narrow ? words.back : words.close}
      onClick={(event) => guard(event, close)}
      onKeyDown={holdOnce}
    >
      {narrow ? <ArrowLeft /> : <X />}
    </button>
  );

  return (
    <div ref={root} className="pn" data-state={state} data-open={isOpen} data-narrow={narrow} data-still={still}>
      <PanelContext.Provider value={shared}>
        <div className="pn-frame">
          {/* Where the panel covers the chat, the chat is out of reach until the panel is shut. */}
          <div className="pn-chat" inert={narrow && isOpen}>
            {children}
          </div>

          <section
            ref={panel}
            id={panelId}
            className="pn-panel"
            aria-labelledby={titleId}
            inert={!isOpen}
            onKeyDown={onPanelKey}
          >
            <div className="pn-head">
              {narrow && closeButton}
              <h2 ref={heading} id={titleId} className="pn-title" tabIndex={-1}>
                {title}
              </h2>
              <span className="pn-tools">
                {count > 1 && (
                  <span
                    className="pn-switch"
                    role="group"
                    aria-label={words.versions(shown, count)}
                    onKeyDown={onSwitchKey}
                  >
                    {/* A chevron with nowhere to go stays in its place, dimmed on purpose, and its name says why. */}
                    <button
                      type="button"
                      className="pn-icon"
                      data-step="-1"
                      aria-label={atFirst ? words.first : words.earlier}
                      data-tip={atFirst ? words.first : words.earlier}
                      aria-disabled={atFirst || undefined}
                      onClick={() => show(shown - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    <span className="pn-count" aria-hidden>
                      {words.counter(<Roll value={shown} />, <Roll value={count} />, words.of)}
                    </span>
                    <button
                      type="button"
                      className="pn-icon"
                      data-step="1"
                      aria-label={atLast ? words.last : words.later}
                      data-tip={atLast ? words.last : words.later}
                      aria-disabled={atLast || undefined}
                      onClick={() => show(shown + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  className="pn-icon"
                  data-act="copy"
                  aria-label={copied ? words.copied : words.copy}
                  data-tip={copied ? words.copied : words.copy}
                  // Copied stays named for as long as the check shows, pointer or not.
                  data-tip-on={copied || undefined}
                  onClick={copy}
                >
                  <span className="pn-glyphs">
                    <Copy className="pn-glyph" data-on={!copied} aria-hidden />
                    <Check className="pn-glyph pn-done" data-on={copied} aria-hidden />
                  </span>
                </button>
                {!narrow && closeButton}
              </span>
            </div>

            <div className="pn-body">
              <div
                ref={scroller}
                className="pn-scroll"
                role="region"
                aria-label={words.body(title, shown, count)}
                aria-busy={busy || undefined}
                tabIndex={0}
                onScroll={onScroll}
              >
                {/* Keyed by the version, so a step to another one rises in; the scroll stays, to compare the same place. */}
                <div ref={doc} key={shown} className="pn-doc" data-arrival={arrival}>
                  {current.sections.map((section) => (
                    <section
                      key={section.id}
                      className="pn-section"
                      data-section={section.id}
                      data-marked={marked === shown && section.id === current.changed}
                    >
                      {section.title && <h3 className="pn-h">{section.title}</h3>}
                      {section.body}
                    </section>
                  ))}
                </div>
              </div>
              <span className="pn-shade" data-on={scrolled} aria-hidden />
            </div>
          </section>
        </div>
      </PanelContext.Provider>

      <span className="pn-sr" role="status">
        {said}
      </span>
    </div>
  );
}
