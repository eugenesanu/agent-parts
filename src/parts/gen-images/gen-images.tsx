'use client';

import { ChevronLeft, ChevronsLeftRight, Download, Maximize2, Minimize2 } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './gen-images.css';

export interface GenImage {
  id: string;
  /** What the person calls it: "2". It is printed on the image and in “From 2”. */
  label: string;
  /** The picture, an <img> in an app. It fills a square. */
  image: ReactNode;
  /** What is in it, for a screen reader. */
  alt: string;
  /** False while it is being made: a quiet shimmer holds its place. */
  ready: boolean;
}

export interface GenVariation {
  id: string;
  image: ReactNode;
  alt: string;
  ready: boolean;
}

/**
 * grid: the images, or the first of them being made. pairing: marking two to compare. compare: those two under one
 * line. picked: one image large, with its variations under it. used: the person pressed Use this.
 */
export type GenView = 'grid' | 'pairing' | 'compare' | 'picked' | 'used';
export type GenStrength = 'subtle' | 'strong';
/**
 * How an image shows it is being made, and how it arrives. dots: a halftone screen while it works, then the picture
 * shows through dots that grow until they close up. steps: a soft light while it works, then three rough looks, each
 * sharper. top: a scan line while it works, then the picture comes down over a blurred first look. glow: soft clouds
 * while it works, then the picture settles out of its own colours.
 */
export type GenMaking = 'dots' | 'steps' | 'top' | 'glow';

export interface GenImagesProps {
  /** What was made: "Open day poster". */
  title: string;
  /** What the images are: "Riso print, 1080 × 1080". */
  detail: string;
  images: GenImage[];
  view: GenView;
  /** The image shown large, by id. */
  picked?: string | null;
  /** Variations made from the picked image. */
  variations?: GenVariation[];
  strength?: GenStrength;
  /** The image Use this would use: the picked one, or one of its variations. */
  chosen?: string | null;
  /** The images marked to compare, in the order they were marked. */
  marked?: string[];
  /** Where the compare line starts, from 0 (left) to 1. */
  defaultSplit?: number;
  /** Once used, where the image went: "Added to the open day post". */
  usedDetail?: string;
  /** For a picture: shows this image's Use, Vary and Look closer as if the pointer were on it. */
  reveal?: string | null;
  /** How an image shows it is being made, and how it arrives. Halftone dots unless you pick another. */
  making?: GenMaking;
  /** Return the request, here, from onVary, onDownload or onUseThis, and the key takes no second press until it has settled. */
  onUse?: (id: string) => void | Promise<unknown>;
  onVary?: (id: string) => void | Promise<unknown>;
  onCompare?: () => void;
  onCancel?: () => void;
  onMark?: (ids: string[]) => void;
  onAll?: () => void;
  onStrength?: (strength: GenStrength) => void;
  onChoose?: (id: string) => void;
  onDownload?: (id: string) => void | Promise<unknown>;
  onUseThis?: (id: string) => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  making: (count: number) => `Making ${count} images`,
  pickTwo: 'Pick two to compare',
  drag: 'Drag the line to compare',
  compare: 'Compare',
  cancel: 'Cancel',
  all: (count: number) => `All ${count}`,
  used: 'Used',
  use: 'Use',
  vary: 'Vary',
  closer: 'Look closer',
  smaller: 'Back to all',
  variations: 'Variations',
  makingVariations: 'Making variations',
  strength: 'How different',
  subtle: 'Subtle',
  strong: 'Strong',
  image: (label: string) => `Image ${label}`,
  from: (label: string) => `From ${label}`,
  backTo: (label: string) => `Back to ${label}`,
  unmark: 'Press again to unmark',
  download: 'Download',
  useThis: 'Use this',
  useOne: (label: string) => `Use ${label}`,
  useLabel: (label: string) => `Use image ${label}`,
  varyLabel: (label: string) => `Vary image ${label}`,
  closerLabel: (label: string) => `Look closer at image ${label}`,
  markLabel: (label: string, alt: string) => `Image ${label}: ${alt}`,
  line: 'Compare line',
  lineText: (left: string, right: string, share: number) => `${share}% image ${left}, ${100 - share}% image ${right}`,
  pair: (left: string, right: string) => `Image ${left} and image ${right}`,
  /** Read once on each change. */
  saidReady: (count: number) => `${count} images ready.`,
  saidAll: (count: number) => `All ${count} images.`,
  saidCloser: (label: string) => `Image ${label}, shown large. Escape goes back.`,
  saidPairing: 'Pick two images to compare.',
  saidMarked: (label: string) => `Image ${label} marked. Pick one more.`,
  saidCompare: (left: string, right: string) =>
    `Comparing image ${left} and image ${right}. Move the line with the arrow keys.`,
  saidPicked: (label: string) => `Image ${label}, shown large.`,
  saidVarying: (label: string, strength: GenStrength) => `Making ${strength} variations of image ${label}.`,
  saidVaried: (count: number, label: string) => `${count} variations of image ${label} ready.`,
  saidChosen: (label: string, variation: number) =>
    variation > 0 ? `Variation ${variation} from image ${label} chosen.` : `Image ${label} chosen.`,
  saidUsed: (detail: string) => `Used. ${detail}.`,
};

/** How long Download shows its check. */
const DOWNLOADED_MS = 1600;
/** One arrow press moves the compare line this far; with Shift, further. */
const STEP = 0.05;
const BIG_STEP = 0.2;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The picked option's check, drawn from the short arm through the long one, so it ticks itself. */
function Tick() {
  return (
    <span className="gi-tick" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M4 12l5 5L20 6" pathLength={1} />
      </svg>
    </span>
  );
}

function Picture({ image, alt }: { image: ReactNode; alt?: string }) {
  return (
    <span className="gi-pic" role={alt ? 'img' : undefined} aria-label={alt} aria-hidden={alt ? undefined : true}>
      {image}
    </span>
  );
}

/** Where a grid image sits, for the large one to grow from. */
function origin(index: number) {
  return {
    '--gi-fx': index % 2 === 1 ? 'calc(50% + 4px)' : '0px',
    '--gi-fy': index >= 2 ? 'calc(50% + 4px)' : '0px',
  } as CSSProperties;
}

export function GenImages({
  title,
  detail,
  images,
  view,
  picked = null,
  variations = [],
  strength = 'subtle',
  chosen = null,
  marked = [],
  defaultSplit = 0.5,
  usedDetail = '',
  reveal = null,
  making = 'dots',
  onUse,
  onVary,
  onCompare,
  onCancel,
  onMark,
  onAll,
  onStrength,
  onChoose,
  onDownload,
  onUseThis,
  still = false,
  words: ownWords,
}: GenImagesProps) {
  const words = { ...WORDS, ...ownWords };
  const ready = images.length > 0 && images.every((item) => item.ready);
  // An image that was being made a moment ago arrives with its reveal; one already made when the card drew does not.
  const [made, setMade] = useState(() => images.filter((item) => item.ready).map((item) => item.id));
  const [fresh, setFresh] = useState<string[]>([]);
  // Revealed once: it keeps still, so the plain fade-in for a made image never plays after its reveal.
  const [revealed, setRevealed] = useState<string[]>([]);
  const newly = images.filter((item) => item.ready && !made.includes(item.id)).map((item) => item.id);
  if (newly.length > 0) {
    setMade([...made, ...newly]);
    if (!still) setFresh([...fresh, ...newly]);
  }
  const pickedAt = images.findIndex((item) => item.id === picked);
  const source = pickedAt >= 0 ? images[pickedAt] : null;
  const chosenAt = variations.findIndex((item) => item.id === chosen);
  const big = chosenAt >= 0 ? variations[chosenAt] : source;
  const bigId = big?.id ?? null;
  const varying = variations.some((item) => !item.ready);
  const pair = marked
    .slice(0, 2)
    .map((id) => images.find((item) => item.id === id))
    .filter((item): item is GenImage => Boolean(item));
  const [left, right] = pair;
  const large = view === 'picked' || view === 'used';

  const root = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const shrinkKey = useRef<HTMLButtonElement>(null);
  /** Where focus goes after the press that changed the view: set by the handlers, spent by the layout effect. */
  const move = useRef<string | null>(null);

  // A look closer at one image, inside the grid. It ends when the view changes.
  const [expanded, setExpanded] = useState<string | null>(null);
  // Made smaller, the look closer goes back into its place in the grid the way it came out, then leaves.
  const [leaving, setLeaving] = useState<string | null>(null);
  // The large image grows out of its place in the grid; from anywhere else it fades in.
  const [seenView, setSeenView] = useState(view);
  const [enter, setEnter] = useState<'grow' | 'fade' | 'none'>('none');
  if (seenView !== view) {
    setSeenView(view);
    if (view === 'picked' && seenView !== 'used') setEnter(seenView === 'grid' && !expanded ? 'grow' : 'fade');
    if (expanded) setExpanded(null);
    if (leaving) setLeaving(null);
  }
  const expandedAt = view === 'grid' ? images.findIndex((item) => item.id === expanded) : -1;
  const closer = expandedAt >= 0 ? images[expandedAt] : null;
  const leavingAt = !closer && view === 'grid' ? images.findIndex((item) => item.id === leaving) : -1;
  const look = closer ?? (leavingAt >= 0 ? images[leavingAt]! : null);

  // A new choice fades in over the last one, which stays under it until it is whole.
  const [shown, setShown] = useState({ id: bigId, under: null as string | null });
  if (shown.id !== bigId) setShown({ id: bigId, under: shown.id });
  const underItem =
    shown.under === null
      ? null
      : shown.under === source?.id
        ? source
        : (variations.find((item) => item.id === shown.under) ?? null);

  // The compare line starts in its place again for every new pair.
  const pairKey = marked.slice(0, 2).join('|');
  const [split, setSplit] = useState({ pair: pairKey, at: defaultSplit });
  if (split.pair !== pairKey) setSplit({ pair: pairKey, at: defaultSplit });
  const [glide, setGlide] = useState(false);
  const dragging = useRef(false);

  // The keys keep their words while they fold away.
  const keysOpen = (view === 'picked' && Boolean(big)) || (view === 'compare' && pair.length === 2);
  const [keysFor, setKeysFor] = useState<'picked' | 'compare'>(view === 'compare' ? 'compare' : 'picked');
  if (keysOpen && keysFor !== view) setKeysFor(view === 'compare' ? 'compare' : 'picked');

  const [downloaded, setDownloaded] = useState(false);
  useEffect(() => {
    if (!downloaded) return;
    const timer = window.setTimeout(() => setDownloaded(false), DOWNLOADED_MS);
    return () => window.clearTimeout(timer);
  }, [downloaded]);

  // Said once on a change, never on the first draw.
  const change = [view, ready, picked, chosen, strength, varying, marked.join(','), expanded].join('|');
  const [heard, setHeard] = useState({ change, line: '', view, ready, varying, chosen, strength, expanded });
  if (heard.change !== change) {
    let line = '';
    const label = source?.label ?? '';
    if (view === 'used') line = words.saidUsed(usedDetail);
    else if (view === 'compare' && left && right) line = words.saidCompare(left.label, right.label);
    else if (view === 'pairing')
      line = heard.view !== 'pairing' ? words.saidPairing : left && !right ? words.saidMarked(left.label) : '';
    else if (view === 'picked' && source) {
      if (heard.view !== 'picked' || strength !== heard.strength)
        line = varying ? words.saidVarying(label, strength) : words.saidPicked(label);
      else if (heard.varying && !varying) line = words.saidVaried(variations.length, label);
      else if (chosen !== heard.chosen) line = words.saidChosen(label, chosenAt + 1);
    } else if (view === 'grid') {
      if (ready && !heard.ready) line = words.saidReady(images.length);
      else if (heard.view !== 'grid') line = words.saidAll(images.length);
      else if (closer && expanded !== heard.expanded) line = words.saidCloser(closer.label);
    }
    setHeard({ change, line, view, ready, varying, chosen, strength, expanded });
  }

  // A control that leaves never takes the focus with it: it goes to the head, the line that says what changed, or to
  // the control that takes the place of the one pressed.
  useLayoutEffect(() => {
    const target = move.current;
    move.current = null;
    if (target === 'shrink') {
      shrinkKey.current?.focus({ preventScroll: true });
      return;
    }
    if (target?.startsWith('closer:')) {
      const id = target.slice('closer:'.length);
      root.current?.querySelector<HTMLElement>(`.gi-tile[data-id="${id}"] .gi-closer`)?.focus({ preventScroll: true });
      return;
    }
    const active = document.activeElement;
    const stranded = active && root.current?.contains(active) && active.closest('[inert]');
    if (target === 'head' || stranded) head.current?.focus({ preventScroll: true });
  }, [view, expanded, keysOpen]);

  // One guard for what changes the view or makes images: each view puts other keys where the last ones were. The closer
  // look has its own, and so have Download and the strength switch: they work while the app is still busy with the rest.
  const press = usePress(view);
  const zoom = usePress(view);
  const take = usePress(`${view}|${bigId}`);
  const tune = usePress(`${view}|${strength}`);
  // A marked image, and a chosen variation, take the next press as a way back: a double click must not undo itself.
  const once = (event: MouseEvent<HTMLButtonElement>, run: () => void) => {
    if (event.detail < 2) run();
  };

  const open = (id: string) => {
    move.current = 'shrink';
    setLeaving(null);
    setExpanded(id);
  };
  const shrink = () => {
    if (!expanded) return;
    move.current = `closer:${expanded}`;
    if (!still) setLeaving(expanded);
    setExpanded(null);
  };
  const use = (id: string) => {
    move.current = 'head';
    return onUse?.(id);
  };
  const vary = (id: string) => {
    move.current = 'head';
    return onVary?.(id);
  };
  const mark = (id: string) => {
    onMark?.(marked.includes(id) ? marked.filter((item) => item !== id) : [...marked, id].slice(-2));
  };
  const choose = (id: string) => {
    if (!source) return;
    // The chosen variation pressed again goes back to the image it came from.
    onChoose?.(id === chosen && id !== source.id ? source.id : id);
  };

  const setAt = (at: number, smooth: boolean) => {
    setGlide(smooth);
    setSplit((last) => ({ ...last, at: clamp(at) }));
  };
  const place = (event: PointerEvent<HTMLDivElement>, smooth: boolean) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect && rect.width > 0) setAt((event.clientX - rect.left) / rect.width, smooth);
  };
  const slide = (event: KeyboardEvent<HTMLSpanElement>) => {
    const step = event.shiftKey ? BIG_STEP : STEP;
    const to: Record<string, number> = {
      ArrowLeft: split.at - step,
      ArrowDown: split.at - step,
      ArrowRight: split.at + step,
      ArrowUp: split.at + step,
      PageDown: split.at - BIG_STEP,
      PageUp: split.at + BIG_STEP,
      Home: 0,
      End: 1,
    };
    if (!(event.key in to)) return;
    event.preventDefault();
    setAt(to[event.key]!, true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    holdOnce(event);
    if (event.key !== 'Escape') return;
    if (closer) {
      event.preventDefault();
      shrink();
    } else if (view === 'pairing') {
      event.preventDefault();
      onCancel?.();
    }
  };

  // The corner holds one key that turns into the next thing it can do, or the Used pill.
  const corner =
    view === 'grid' && ready
      ? { id: 'compare', text: words.compare, back: false, press: () => onCompare?.() }
      : view === 'pairing'
        ? { id: 'cancel', text: words.cancel, back: false, press: () => onCancel?.() }
        : view === 'compare' || view === 'picked'
          ? { id: 'all', text: words.all(images.length), back: true, press: () => onAll?.() }
          : null;

  const line =
    view === 'grid' && !ready
      ? { id: 'making', text: words.making(images.length), working: true }
      : view === 'pairing'
        ? { id: 'pairing', text: words.pickTwo, working: false }
        : view === 'compare'
          ? { id: 'compare', text: words.drag, working: false }
          : view === 'used'
            ? { id: 'used', text: usedDetail, working: false }
            : { id: 'detail', text: detail, working: false };

  const gridOn = view === 'grid' || view === 'pairing';
  const bigTag = chosenAt >= 0 && source ? words.from(source.label) : (source?.label ?? '');

  return (
    <div ref={root} className="gi" data-view={view} data-making={making} data-still={still} onKeyDown={onKeyDown}>
      <div className="gi-head">
        <div ref={head} className="gi-heading" tabIndex={-1}>
          <div className="gi-title">{title}</div>
          <div className="gi-detail">
            <Shimmer key={line.id} on={line.working} className="gi-swap">
              {line.text}
            </Shimmer>
          </div>
        </div>
        <div className="gi-corner">
          {corner && (
            <button
              type="button"
              className="gi-key"
              data-size="small"
              // The key turns into the next thing it can do: the second click of a double click would press that.
              onClick={(event) => press(event, corner.press)}
            >
              <span key={corner.id} className="gi-swap gi-corner-words">
                {corner.back && <ChevronLeft aria-hidden />}
                {corner.text}
              </span>
            </button>
          )}
          {view === 'used' && (
            <span className="gi-pill">
              <svg className="gi-draw" viewBox="0 0 16 16" aria-hidden>
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
              {words.used}
            </span>
          )}
        </div>
      </div>

      <div className="gi-stage">
        {/* The grid stays under everything else, so going back to it is a fade, not a rebuild. */}
        <div className="gi-grid" data-on={gridOn && !closer} inert={!gridOn || Boolean(closer)}>
          {images.map((item, index) => {
            const on = marked.includes(item.id);
            return (
              <div
                key={item.id}
                className="gi-tile"
                data-id={item.id}
                data-ready={item.ready}
                data-reveal={reveal === item.id}
                data-fresh={fresh.includes(item.id) ? 'true' : revealed.includes(item.id) ? 'done' : 'false'}
                style={{ '--gi-i': index } as CSSProperties}
                onAnimationEnd={(event) => {
                  if (event.animationName.startsWith('gi-made-')) {
                    setFresh((now) => now.filter((id) => id !== item.id));
                    setRevealed((now) => (now.includes(item.id) ? now : [...now, item.id]));
                  }
                }}
              >
                {/* Arriving, a soft copy of the picture lies under it: the first look it comes out of. */}
                {fresh.includes(item.id) && (
                  <span className="gi-first" aria-hidden>
                    {item.image}
                  </span>
                )}
                {!item.ready ? (
                  <span className="gi-wait" aria-hidden />
                ) : view === 'pairing' ? (
                  <button
                    type="button"
                    className="gi-face"
                    aria-pressed={on}
                    aria-label={words.markLabel(item.label, item.alt)}
                    data-tip={on ? words.unmark : undefined}
                    onClick={(event) => once(event, () => mark(item.id))}
                  >
                    <Picture image={item.image} />
                    <span className="gi-tag">{item.label}</span>
                    <Tick />
                  </button>
                ) : (
                  <>
                    <div className="gi-face" data-look="closer" onClick={(event) => zoom(event, () => open(item.id))}>
                      <Picture image={item.image} alt={item.alt} />
                    </div>
                    <span className="gi-tag">{item.label}</span>
                    <div className="gi-acts">
                      <button
                        type="button"
                        className="gi-act"
                        data-act="use"
                        aria-label={words.useLabel(item.label)}
                        onClick={(event) => press(event, () => use(item.id))}
                      >
                        {words.use}
                      </button>
                      <button
                        type="button"
                        className="gi-act"
                        data-act="vary"
                        aria-label={words.varyLabel(item.label)}
                        onClick={(event) => press(event, () => vary(item.id))}
                      >
                        {words.vary}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="gi-act gi-closer"
                      data-tip={words.closer}
                      aria-label={words.closerLabel(item.label)}
                      onClick={(event) => zoom(event, () => open(item.id))}
                    >
                      <Maximize2 aria-hidden />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {look && (
          <div
            className="gi-layer gi-look"
            data-leaving={!closer}
            inert={!closer}
            style={origin(closer ? expandedAt : leavingAt)}
            onAnimationEnd={(event) => {
              if (!closer && event.target === event.currentTarget) setLeaving(null);
            }}
          >
            <div className="gi-face" data-look="smaller" onClick={(event) => zoom(event, shrink)}>
              <Picture image={look.image} alt={look.alt} />
            </div>
            <span className="gi-tag">{look.label}</span>
            <div className="gi-acts" data-on="true">
              <button
                type="button"
                className="gi-act"
                data-act="use"
                aria-label={words.useLabel(look.label)}
                onClick={(event) => press(event, () => use(look.id))}
              >
                {words.use}
              </button>
              <button
                type="button"
                className="gi-act"
                data-act="vary"
                aria-label={words.varyLabel(look.label)}
                onClick={(event) => press(event, () => vary(look.id))}
              >
                {words.vary}
              </button>
            </div>
            <button
              ref={shrinkKey}
              type="button"
              className="gi-act gi-closer"
              data-on="true"
              data-tip={words.smaller}
              aria-label={words.smaller}
              onClick={(event) => zoom(event, shrink)}
            >
              <Minimize2 aria-hidden />
            </button>
          </div>
        )}

        {large && big && (
          <div className="gi-layer gi-big" data-enter={enter} style={origin(Math.max(0, pickedAt))}>
            {underItem && shown.under !== bigId && (
              <span className="gi-under">
                <Picture image={underItem.image} />
              </span>
            )}
            <span
              key={bigId}
              className="gi-now"
              data-swap={Boolean(shown.under)}
              onAnimationEnd={() => setShown((last) => ({ ...last, under: null }))}
            >
              <Picture image={big.image} alt={big.alt} />
            </span>
            <span className="gi-tag">{bigTag}</span>
          </div>
        )}

        {view === 'compare' && left && right && (
          <div
            ref={box}
            className="gi-layer gi-compare"
            role="group"
            aria-label={words.pair(left.label, right.label)}
            data-glide={glide}
            style={{ '--gi-split': split.at } as CSSProperties}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              dragging.current = true;
              place(event, true);
            }}
            onPointerMove={(event) => {
              if (dragging.current) place(event, false);
            }}
            onPointerUp={() => {
              dragging.current = false;
            }}
            onPointerCancel={() => {
              dragging.current = false;
            }}
          >
            <Picture image={right.image} alt={right.alt} />
            <span className="gi-cut">
              <span className="gi-cut-in">
                <Picture image={left.image} alt={left.alt} />
              </span>
            </span>
            <span className="gi-line">
              <span
                className="gi-handle"
                role="slider"
                tabIndex={0}
                aria-label={words.line}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(split.at * 100)}
                aria-valuetext={words.lineText(left.label, right.label, Math.round(split.at * 100))}
                onKeyDown={slide}
              >
                <ChevronsLeftRight aria-hidden />
              </span>
            </span>
            <span className="gi-tag" data-side="start">
              {left.label}
            </span>
            <span className="gi-tag">{right.label}</span>
          </div>
        )}
      </div>

      {/* The image they came from first, then what was made from it. The chosen one is pressed in, with a check. */}
      <div className="gi-fold" data-open={view === 'picked' && Boolean(source)} inert={view !== 'picked'}>
        <div className="gi-fold-in">
          {source && (
            <>
              <div className="gi-strip-head">
                <Shimmer key={varying ? 'making' : 'made'} on={varying} className="gi-strip-label gi-swap">
                  {varying ? words.makingVariations : words.variations}
                </Shimmer>
                <div
                  className="gi-switch"
                  role="group"
                  aria-label={words.strength}
                  style={{ '--gi-at': strength === 'strong' ? 1 : 0 } as CSSProperties}
                  onKeyDown={arrows}
                >
                  {(['subtle', 'strong'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={strength === value}
                      // It comes in under the pointer that pressed Use, and each change makes the images again.
                      onClick={(event) => strength !== value && tune(event, () => onStrength?.(value))}
                    >
                      {words[value]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="gi-strip" role="group" aria-label={words.variations} onKeyDown={arrows}>
                <Thumb
                  caption={words.image(source.label)}
                  on={chosenAt < 0}
                  image={source.image}
                  alt={source.alt}
                  onPress={(event) => once(event, () => choose(source.id))}
                />
                {variations.map((item) =>
                  item.ready ? (
                    <Thumb
                      key={item.id}
                      caption={words.from(source.label)}
                      on={item.id === chosen}
                      tip={item.id === chosen ? words.backTo(source.label) : undefined}
                      image={item.image}
                      alt={item.alt}
                      fresh
                      onPress={(event) => once(event, () => choose(item.id))}
                    />
                  ) : (
                    <div key={item.id} className="gi-cell">
                      <span className="gi-thumb">
                        <span className="gi-wait" aria-hidden />
                      </span>
                      <span className="gi-caption">{words.from(source.label)}</span>
                    </div>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="gi-fold" data-open={keysOpen} inert={!keysOpen}>
        <div className="gi-fold-in">
          <div className="gi-actions">
            {keysFor === 'compare' && left && right ? (
              <>
                <button type="button" className="gi-key" onClick={(event) => press(event, () => use(left.id))}>
                  {words.useOne(left.label)}
                </button>
                <button type="button" className="gi-key" onClick={(event) => press(event, () => use(right.id))}>
                  {words.useOne(right.label)}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="gi-key"
                  onClick={(event) => {
                    if (!bigId) return;
                    // The check waits for the download: one that fails never shows it.
                    take(event, () => Promise.resolve(onDownload?.(bigId)).then(() => setDownloaded(true)));
                  }}
                >
                  <span key={downloaded ? 'done' : 'ready'} className="gi-key-icon">
                    {downloaded ? (
                      <svg viewBox="0 0 24 24" aria-hidden>
                        <path d="M4 12l5 5L20 6" />
                      </svg>
                    ) : (
                      <Download aria-hidden />
                    )}
                  </span>
                  {words.download}
                </button>
                <button
                  type="button"
                  className="gi-key"
                  data-main="true"
                  onClick={(event) => {
                    if (!bigId) return;
                    press(event, () => {
                      move.current = 'head';
                      return onUseThis?.(bigId);
                    });
                  }}
                >
                  {words.useThis}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <span className="gi-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

function Thumb({
  caption,
  on,
  tip,
  image,
  alt,
  fresh = false,
  onPress,
}: {
  caption: string;
  on: boolean;
  tip?: string | undefined;
  image: ReactNode;
  alt: string;
  /** Just made: it fades in where its shimmer was. */
  fresh?: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <div className="gi-cell" data-on={on}>
      <span className="gi-thumb" data-fresh={fresh}>
        <button
          type="button"
          className="gi-face"
          aria-pressed={on}
          aria-label={`${caption}: ${alt}`}
          data-tip={tip}
          onClick={onPress}
        >
          <Picture image={image} />
          <Tick />
        </button>
      </span>
      <span className="gi-caption">{caption}</span>
    </div>
  );
}

/** Left and Right move along a row of buttons; Home and End go to its ends. */
function arrows(event: KeyboardEvent<HTMLDivElement>) {
  const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
  const step = keys[event.key];
  if (step === undefined) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
  const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (from < 0) return;
  event.preventDefault();
  const to = Number.isFinite(step)
    ? (from + step + buttons.length) % buttons.length
    : step < 0
      ? 0
      : buttons.length - 1;
  buttons[to]?.focus();
}
