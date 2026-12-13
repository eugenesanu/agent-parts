'use client';

import { memo, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { ReceiptRead, type PhotoBox, type ReceiptField, type ReceiptPhoto } from './receipt-read';

/** The receipt, drawn at 300 by 480. Its words sit at known places, so the boxes the agent hands back are exact. */
const W = 300;
const H = 480;
const LEFT = 22;
const RIGHT = 278;
/** A monospaced letter is 0.6 of its size wide. Every line is drawn at exactly that length. */
const wide = (text: string, size: number) => text.length * 0.6 * size;

const PHOTO: ReceiptPhoto = { name: 'IMG_2184.jpg', width: W, height: H, angle: -7 };

/** The box round words drawn on a baseline, as shares of the photo. */
function boxAt(
  x: number,
  y: number,
  size: number,
  text: string,
  anchor: 'start' | 'middle' | 'end' = 'start',
): PhotoBox {
  const width = wide(text, size);
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  const top = y - size * 0.8;
  return [(left - 3) / W, (top - 2.5) / H, (width + 6) / W, (size + 5) / H];
}

const ITEMS: [string, string][] = [
  ['2 Flat white', '7.20'],
  ['Soup of the day', '7.50'],
  ['Chicken sandwich', '9.80'],
  ['Sourdough toast', '5.40'],
  ['Sparkling water', '3.90'],
  ['Lemon tart', '4.00'],
];
const ITEM_TOP = 163;
const ITEM_STEP = 17;
const ITEM_LAST = ITEM_TOP + (ITEMS.length - 1) * ITEM_STEP;

const BLANK: ReceiptField[] = [
  { id: 'merchant', label: 'Merchant', value: '' },
  { id: 'category', label: 'Category', value: '' },
  { id: 'date', label: 'Date', value: '', wide: true },
  { id: 'total', label: 'Total', value: '' },
  { id: 'vat', label: 'VAT', value: '' },
  {
    id: 'purpose',
    label: 'What it was for',
    value: '',
    wide: true,
    ask: 'Not on the receipt. Who was it with, and why?',
  },
];

/** What the agent reads off the photo, and where. */
const FOUND: Record<string, Partial<ReceiptField>> = {
  merchant: { value: 'Café Lumen', box: boxAt(W / 2, 44, 18, 'CAFÉ LUMEN', 'middle') },
  date: {
    value: '28 Nov 2026',
    box: boxAt(LEFT + wide('Date ', 11), 114, 11, '28/11/2026'),
    check: 'The print is faded here. It could be the 28th or the 23rd.',
    options: ['28 Nov 2026', '23 Nov 2026'],
  },
  category: {
    value: 'Meals',
    box: [(LEFT - 4) / W, (ITEM_TOP - 13) / H, (RIGHT - LEFT + 8) / W, (ITEM_LAST - ITEM_TOP + 18) / H],
    check: 'Not printed on it. Guessed from what was bought.',
  },
  vat: { value: '€4.50', box: boxAt(RIGHT, 298, 11, '4.50', 'end') },
  total: { value: '€37.80', box: boxAt(RIGHT, 324, 15, 'EUR 37.80', 'end') },
};
/** The order the values stand in on the receipt, so they come in as the agent reads down it. */
const ORDER = ['merchant', 'date', 'category', 'vat', 'total'];

const filled = (ids: string[]) =>
  BLANK.map((field) => (ids.includes(field.id) ? { ...field, ...FOUND[field.id], by: 'agent' as const } : field));

const FULL = filled(ORDER);
const PURPOSE = 'Lunch with Okapi Print about the labels';
const READY = FULL.map((field) =>
  field.id === 'date' || field.id === 'category'
    ? { ...field, checked: true }
    : field.id === 'purpose'
      ? { ...field, value: PURPOSE, by: 'you' as const }
      : field,
);

interface Frame {
  photo: ReceiptPhoto | null;
  fields: ReceiptField[];
  squared: boolean;
  reading: boolean;
  lit: string | null;
  dragging: boolean;
  sent: boolean;
}

const EMPTY: Frame = {
  photo: null,
  fields: BLANK,
  squared: false,
  reading: false,
  lit: null,
  dragging: false,
  sent: false,
};
const FILLED: Frame = { ...EMPTY, photo: PHOTO, squared: true, fields: FULL };

const STATES: Record<string, Frame> = {
  empty: EMPTY,
  over: { ...EMPTY, dragging: true },
  edges: { ...EMPTY, photo: PHOTO, reading: true },
  reading: { ...EMPTY, photo: PHOTO, squared: true, reading: true },
  filled: FILLED,
  source: { ...FILLED, lit: 'date' },
  ready: { ...FILLED, fields: READY },
  added: { ...FILLED, fields: READY, sent: true },
};

/** Paper grain, as a small picture laid edge to edge. A noise filter would be worked out again with every frame the
 *  photo moves; a picture is drawn once. */
const GRAIN =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABAAgMAAADXB5lNAAAADFBMVEUAAAAAAAAAAAAAAAA16TeWAAAABHRSTlMECxEZBxaV/AAABB5JREFUeNoN0u9PE2ccAPCvSySTxWQvKNJu8mKzMCrywkQztsxkjBKom4bau/aeAo7Cc7RX6o9sdLNMF42tWCdbWZ8rd1gF0ufoXUNNNuhol7lonBOMMRCtaReTuayMYvTVTHRZlvk3fD6gOjpWmOfFUvnYPEpaMy+DK/I5P557lnla601k9eUiePD5uqQsk+a3nZTQuxmo5q+WLIFTKtWc4sYtETN0u/5WK3H+iJVheTxXKoMSH5HkIbVigi3c/xpPvQ+OIvZZbJPsHOvmjUzEAijvzje7y/4D56buy9ZYDtTJi2ifRWEjuJt8s9RxFCa8RBh7EAtFQvGUuD0hwe5J3LjvES8WW6yB/xQbB2fdUk1QRRI7JIVTbQ1x6C4wDFYToXaL/T3ONaxAV/1ln4O5uMYmTiZ5F38B6JWLMTf9lRKta7Z99MAi+G0YnxG1x4E8T5fvzSAg6djOhgtkRZi2S2qkYII9Jh5FM+F+E/YEdbRpH9zu4XDMibUdrP4Sl2NlOC8fsX/7B20YvqZJomdcgHWDzviz54ThMzuvIMmWhhT/itN/3YtQX6yUFNkEPAx/dJ3EBY58Ke6yiXoHUOwLu7m6DvKsXtI8nABr/W9qOrLr1izLBGsCNgzOO1lF1qhzdlFzkt9wC6g9cjRzUiOXyMAPEipyEOwrmQ1acor3zRzKTdA1sJl1yubduaNSvNq5hBkPLMz70RjJqAmb8DEK+xXYO11RR79aajjsPJciQrsNGKy12i3OcrU+ujUeJOswKLtEhOQVaZRty/aST4CMTgfF2tMRvtdpVC+sMIBT2cFsbkLRTrQflb6bV8DUTSfS5ltb/nmnYdOGyzc3QGCKreTiV+l+fjaOR61fwO9ixxkU31ipDzJ6ZDUoQBcDucJWda8xJPr0UroO7Cjx/CSvR/962B+tt164OPioSS/30r9aDmeIWs1C8gPefOjdrp6x5mmO6//QCdt4RIhQfXZkOJRs8ggI7NPygL5VpFyWPHgxNw1dUUNe6ecQVoRUYPuACVSPNPhSZ8CRyVwL1mtIgLaYQDHnJqFZyVSFz2vwVOZnXl8X/azK31DFmbuwFeVbzWN6iqtaQq0q5WGFdY3zhXmPlaouVEnGgCMLptxCNRncLK2rf7YNgFdFaK0xV6ccK2+6Nj5mhuz+CVp1unbkBnbMcI1sEUbu5NeRHOnsbWCJQTMOAVp+6/hcNvUkeSoovtofXQJx8SeJl3p9unt7OKUztAJuH4OUh7qa7az/IGvsVkBzrz6SfeiN450FU/h7zgF9nE7oyHi1+tGBJ7JB/QVwkmU+vdktiqZlMr1asQrUk96RSMUZzB0ULmnCJDxPVPkyQ5n6XqvlsWc59xq4HSrjKNaK2/izBsk7fBvSOWZ2U0wtRZscenmdXvkfM8v1pzhN1UEAAAAASUVORK5CYII=';

/** The width the part is drawn at on a home card, and how tall it is there, before the card shrinks it. */
const TILE_WIDE = 820;
const TILE_TALL = 609;
const TILE_SCALE = 440 / TILE_WIDE;

/** Words on the receipt, drawn at exactly their monospaced length so their boxes hold in any font. */
function Line({
  x,
  y,
  size = 11,
  at = 'start',
  bold,
  text,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  at?: 'start' | 'middle' | 'end';
  bold?: boolean;
  text: string;
  /** The same words split into pieces, when some are printed fainter. */
  children?: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      textAnchor={at}
      textLength={wide(text, size)}
      lengthAdjust="spacingAndGlyphs"
      className={bold ? 'rr-r-bold' : undefined}
    >
      {children ?? text}
    </text>
  );
}

/** Two pieces on one line: one at the left edge, one at the right. */
function Row({
  y,
  left,
  right,
  size = 11,
  bold,
}: {
  y: number;
  left: string;
  right: string;
  size?: number;
  bold?: boolean;
}) {
  return (
    <>
      <Line x={LEFT} y={y} size={size} bold={bold} text={left} />
      <Line x={RIGHT} y={y} size={size} at="end" bold={bold} text={right} />
    </>
  );
}

const Rule = ({ y }: { y: number }) => (
  <line x1={LEFT} x2={RIGHT} y1={y} y2={y} stroke="#232323" strokeOpacity="0.45" strokeDasharray="3 3" />
);

/** The paper's torn top and bottom, a tooth every 10. */
const EDGE = (() => {
  const tooth = 10;
  const deep = 5;
  let path = `M0 ${deep}`;
  for (let x = 0; x < W; x += tooth) path += ` L${x + tooth / 2} 0 L${x + tooth} ${deep}`;
  path += ` L${W} ${H - deep}`;
  for (let x = W; x > 0; x -= tooth) path += ` L${x - tooth / 2} ${H} L${x - tooth} ${H - deep}`;
  return `${path} Z`;
})();

/** A barcode that is the same every time it is drawn. */
const BARS = (() => {
  const widths = [
    2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 2, 1, 1, 3, 1, 1, 2, 1, 2, 3, 1, 1, 2, 1, 1, 2, 3, 1,
  ];
  const bars: { x: number; w: number }[] = [];
  let x = 76;
  widths.forEach((width, index) => {
    if (index % 2 === 0) bars.push({ x, w: width * 1.2 });
    x += width * 1.2 + 1.6;
  });
  return bars;
})();

/** A photo of a till receipt from a café: thermal print on thin paper, the date half faded, a crease across it. It
 *  never changes, so it is drawn once however often the form round it is. */
const Receipt = memo(function Receipt() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg className="rr-receipt" viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7f5f0" />
          <stop offset="1" stopColor="#e6e2d9" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.45" stopColor="#000" stopOpacity="0.06" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.07" />
        </linearGradient>
        <clipPath id={`${id}k`}>
          <path d={EDGE} />
        </clipPath>
        <pattern id={`${id}g`} width="64" height="64" patternUnits="userSpaceOnUse">
          <image href={GRAIN} width="64" height="64" />
        </pattern>
      </defs>

      <path d={EDGE} fill={`url(#${id}p)`} />
      <g clipPath={`url(#${id}k)`}>
        <rect width={W} height={H} fill={`url(#${id}g)`} />
        <rect y={265} width={W} height={7} fill={`url(#${id}c)`} />
        <rect width={W} height={H} fill={`url(#${id}s)`} />
      </g>

      <Line x={W / 2} y={44} size={18} at="middle" bold text="CAFÉ LUMEN" />
      <Line x={W / 2} y={64} size={10.5} at="middle" text="12 Harbour Row, Dublin 2" />
      <Line x={W / 2} y={79} size={10.5} at="middle" text="VAT IE 0000000X" />
      <Rule y={94} />
      <Line x={LEFT} y={114} text="Date 28/11/2026">
        Date <tspan className="rr-r-faded">28</tspan>
        <tspan className="rr-r-worn">/11/2026</tspan>
      </Line>
      <Line x={RIGHT} y={114} at="end" text="13:42" />
      <Row y={129} left="Table 7" right="Server Aoife" />
      <Rule y={143} />
      {ITEMS.map(([name, price], index) => (
        <Row key={name} y={ITEM_TOP + index * ITEM_STEP} left={name} right={price} />
      ))}
      <Rule y={263} />
      <Row y={282} left="Net" right="33.30" />
      <Row y={298} left="VAT 13.5%" right="4.50" />
      <Row y={324} size={15} bold left="TOTAL" right="EUR 37.80" />
      <Rule y={340} />
      <Row y={360} size={10.5} left="VISA **** 4417" right="CONTACTLESS" />
      <Row y={375} size={10.5} left="AUTH 091F2" right="APPROVED" />
      <Line x={W / 2} y={404} size={10.5} at="middle" text="Thank you, see you soon!" />
      <g fill="#232323" fillOpacity="0.85">
        {BARS.map((bar) => (
          <rect key={bar.x} x={bar.x} y={420} width={bar.w} height={30} />
        ))}
      </g>
    </svg>
  );
});

export function ReceiptReadDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "empty", "over", "edges", "reading", "filled", "source", "ready", "added". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "read" drops a photo and reads it; "check" goes over what the agent left. For a recording. */
  auto?: string;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  // What plays by itself. A plain play drops a photo and reads it. The Edges and Reading states, picked on the stage,
  // read from the drop; as pictures they stand still.
  const film =
    (view === 'edges' || view === 'reading') && !frozen ? 'read' : state ? null : auto === 'check' ? 'check' : 'read';
  const first = film === 'read' ? EMPTY : film === 'check' ? FILLED : (state ?? EMPTY);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** The agent finds the receipt's edges, squares it, scans it once from the top, and then its values come, all at
   *  once: the part lands them one after the other. There is no agent behind the demo, so any photo a person drops is
   *  read as this one. */
  const readFrom = useCallback(
    (at: number) => {
      later(at, () =>
        put({ ...now.current, photo: PHOTO, dragging: false, squared: false, reading: true, fields: BLANK }),
      );
      later(at + 1300, () => put({ ...now.current, squared: true }));
      later(at + 3560, () => put({ ...now.current, fields: FULL }));
      later(at + 4800, () => put({ ...now.current, reading: false }));
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (!film) return clear;

    const press = (selector: string) => stage.current?.querySelector<HTMLButtonElement>(selector)?.click();

    if (film === 'read') {
      later(900, () => put({ ...now.current, dragging: true }));
      readFrom(2000);
    } else {
      later(700, () => put({ ...now.current, lit: 'date' }));
      later(2600, () => press('.rr-picks[data-on="true"] .rr-pick'));
      later(3300, () => put({ ...now.current, lit: 'category' }));
      later(4700, () => press('.rr-picks[data-on="true"] .rr-ok'));
      later(5400, () => put({ ...now.current, lit: 'purpose' }));
      [...PURPOSE].forEach((_, index) => {
        later(5800 + index * 45, () =>
          put({
            ...now.current,
            fields: now.current.fields.map((field) =>
              field.id === 'purpose' ? { ...field, value: PURPOSE.slice(0, index + 1), by: 'you' } : field,
            ),
          }),
        );
      });
      later(5800 + PURPOSE.length * 45 + 500, () => put({ ...now.current, lit: null }));
      later(5800 + PURPOSE.length * 45 + 1100, () => press('.rr-key'));
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a film starts over only on a new view, play or auto.
  }, [state, film, nonce, clear, later, put, readFrom]);

  const part = (
    <ReceiptRead
      key={shot}
      title="New expense"
      subtitle="To claim it back"
      fields={frame.fields}
      onFieldsChange={(fields) => put({ ...now.current, fields })}
      photo={frame.photo}
      onPhoto={() => {
        clear();
        readFrom(0);
      }}
      squared={frame.squared}
      reading={frame.reading}
      lit={frame.lit}
      onLitChange={(lit) => put({ ...now.current, lit })}
      dragging={frame.dragging || undefined}
      sent={frame.sent}
      sentNote={frame.fields.find((field) => field.id === 'total')?.value}
      onSend={() => put({ ...now.current, sent: true })}
      still={Boolean(state) && frozen}
    >
      <Receipt />
    </ReceiptRead>
  );

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      {variant === 'tile' ? (
        // Shrunk with a transform, so what the part measures on its table still lines up.
        <div style={{ width: 440, height: TILE_TALL * TILE_SCALE }}>
          <div style={{ width: TILE_WIDE, transform: `scale(${TILE_SCALE})`, transformOrigin: '0 0' }}>{part}</div>
        </div>
      ) : (
        part
      )}
    </div>
  );
}
