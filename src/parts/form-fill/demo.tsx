'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { FilePage, FormFill, type FormField } from './form-fill';

const FILE = { name: 'Invoice OK-1182.pdf' };

const BLANK: FormField[] = [
  { id: 'company', label: 'Company name', value: '', wide: true, autoComplete: 'organization' },
  { id: 'vat', label: 'VAT number', value: '' },
  { id: 'terms', label: 'Payment terms', value: '' },
  { id: 'address', label: 'Address', value: '', wide: true, autoComplete: 'street-address' },
  { id: 'email', label: 'Email for invoices', value: '', type: 'email', autoComplete: 'email' },
  { id: 'phone', label: 'Phone', value: '', type: 'tel', autoComplete: 'tel' },
  { id: 'iban', label: 'IBAN', value: '', wide: true },
  { id: 'account', label: 'Name on the account', value: '', wide: true },
];

/** What the agent reads off the invoice, and where. */
const FOUND: Record<string, Partial<FormField>> = {
  company: { value: 'Okapi Print Studio Ltd', from: { page: 1, quote: 'Okapi Print Studio Ltd' } },
  address: {
    value: 'Unit 3, 14 Calder Street, Dublin 8',
    from: { page: 1, quote: 'Unit 3, 14 Calder Street, Dublin 8' },
  },
  email: { value: 'billing@okapi.example', from: { page: 1, quote: 'billing@okapi.example' } },
  vat: { value: 'IE 0000000X', from: { page: 1, quote: 'IE 0000000X' } },
  terms: { value: '30 days', from: { page: 1, quote: 'within 30 days' } },
  account: {
    value: 'Okapi Print Ltd',
    from: { page: 1, quote: 'Okapi Print Ltd' },
    check: 'Not the company’s full name. Confirm it with them before the first payment.',
  },
  iban: { value: 'IE00 OKPB 9900 0112 3456 78', from: { page: 1, quote: 'IE00 OKPB 9900 0112 3456 78' } },
};
/** The order the values stand in on the page, so they come in as the agent reads down it. */
const ORDER = ['company', 'address', 'email', 'vat', 'terms', 'account', 'iban'];

const filled = (ids: string[]) =>
  BLANK.map((field) => (ids.includes(field.id) ? { ...field, ...FOUND[field.id], by: 'agent' as const } : field));

/** The agent's values so far, over what a person has typed while it reads: what they typed stays theirs. */
const fillOver = (ids: string[], typed: FormField[]) =>
  filled(ids).map((field) => typed.find((mine) => mine.id === field.id && mine.by === 'you') ?? field);

const FULL = filled(ORDER);
const PHONE = '+353 1 555 0142';
const READY = FULL.map((field) =>
  field.id === 'account'
    ? { ...field, checked: true }
    : field.id === 'phone'
      ? { ...field, value: PHONE, by: 'you' as const }
      : field,
);

interface Frame {
  file: { name: string } | null;
  fields: FormField[];
  reading: boolean;
  lit: string | null;
  dragging: boolean;
  sent: boolean;
}

const EMPTY: Frame = { file: null, fields: BLANK, reading: false, lit: null, dragging: false, sent: false };
const FILLED: Frame = { ...EMPTY, file: FILE, fields: FULL };

const STATES: Record<string, Frame> = {
  empty: EMPTY,
  over: { ...EMPTY, dragging: true },
  reading: { ...EMPTY, file: FILE, fields: filled(ORDER.slice(0, 4)), reading: true },
  filled: FILLED,
  source: { ...FILLED, lit: 'account' },
  ready: { ...FILLED, fields: READY },
  added: { ...FILLED, fields: READY, sent: true },
};

/** The width the part is drawn at on a home card, and how tall it is there, before the card shrinks it. */
const TILE_WIDE = 820;
const TILE_TALL = 673;
const TILE_SCALE = 440 / TILE_WIDE;

function Invoice() {
  return (
    <FilePage number={1}>
      <header className="fm-inv-head">
        <div>
          <p className="fm-inv-from">Okapi Print Studio Ltd</p>
          <p>Unit 3, 14 Calder Street, Dublin 8</p>
          <p>billing@okapi.example</p>
          <p>
            <span className="fm-inv-key">VAT</span>IE 0000000X
          </p>
        </div>
        <div className="fm-inv-meta">
          <p className="fm-inv-kind">Invoice</p>
          <p>OK-1182</p>
          <p>14 Nov 2026</p>
        </div>
      </header>
      <div className="fm-inv-to">
        <p className="fm-inv-key">Bill to</p>
        <p>Halden Freight Ltd</p>
        <p>2 Dock Road, Dublin 1</p>
      </div>
      <table className="fm-inv-items">
        <thead>
          <tr>
            <th>Item</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Shipping labels, 4,000</td>
            <td>€320.00</td>
          </tr>
          <tr>
            <td>A5 brochures, 2,500</td>
            <td>€610.00</td>
          </tr>
          <tr>
            <td>Window decals, 6</td>
            <td>€180.00</td>
          </tr>
          <tr className="fm-inv-sum">
            <td>Subtotal</td>
            <td>€1,110.00</td>
          </tr>
          <tr className="fm-inv-sum">
            <td>VAT 23%</td>
            <td>€255.30</td>
          </tr>
          <tr className="fm-inv-sum fm-inv-total">
            <td>Total due</td>
            <td>€1,365.30</td>
          </tr>
        </tbody>
      </table>
      <div className="fm-inv-pay">
        <p>Payment due within 30 days of the invoice date.</p>
        <p>
          <span className="fm-inv-key">Account name</span>Okapi Print Ltd
        </p>
        <p>
          <span className="fm-inv-key">IBAN</span>IE00 OKPB 9900 0112 3456 78
        </p>
        <p>
          <span className="fm-inv-key">BIC</span>OKPBIE00
        </p>
      </div>
    </FilePage>
  );
}

export function FormFillDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
  from,
}: {
  /** "play", or one state: "empty", "over", "reading", "filled", "source", "ready", "added". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "fill" drops a file and reads it; "check" goes over what the agent left. For a recording. */
  auto?: string;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // What plays by itself. A plain play drops a file and reads it. The Reading state, picked on the stage, reads from
  // the drop; as a picture it stands half read.
  const film = view === 'reading' && !frozen ? 'fill' : state ? null : auto === 'check' ? 'check' : 'fill';
  const first = film === 'fill' ? EMPTY : film === 'check' ? FILLED : (state ?? EMPTY);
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

  /** The agent reads the invoice: the values come in as it goes down the page. There is no agent behind the demo,
   *  so any file a person drops is read as this one. */
  const readFrom = useCallback(
    (at: number) => {
      // A first file keeps what a person typed before it came. Another file is another supplier: the form starts over.
      later(at, () =>
        put({
          ...now.current,
          file: FILE,
          dragging: false,
          reading: true,
          fields: now.current.file ? BLANK : fillOver([], now.current.fields),
        }),
      );
      ORDER.forEach((_, index) => {
        later(at + 700 + index * 620, () =>
          put({ ...now.current, fields: fillOver(ORDER.slice(0, index + 1), now.current.fields) }),
        );
      });
      later(at + 700 + ORDER.length * 620 + 300, () => put({ ...now.current, reading: false }));
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (!film) return clear;

    const press = (selector: string) => stage.current?.querySelector<HTMLButtonElement>(selector)?.click();

    if (film === 'fill') {
      later(900, () => put({ ...now.current, dragging: true }));
      readFrom(2000);
    } else {
      later(700, () => put({ ...now.current, lit: 'account' }));
      later(2100, () => press('.fm-ok'));
      later(2900, () => put({ ...now.current, lit: 'phone' }));
      [...PHONE].forEach((_, index) => {
        later(3300 + index * 55, () =>
          put({
            ...now.current,
            fields: now.current.fields.map((field) =>
              field.id === 'phone' ? { ...field, value: PHONE.slice(0, index + 1), by: 'you' } : field,
            ),
          }),
        );
      });
      later(3300 + PHONE.length * 55 + 500, () => put({ ...now.current, lit: null }));
      later(3300 + PHONE.length * 55 + 1100, () => press('.fm-key'));
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a film starts over only on a new view, play or auto.
  }, [state, film, nonce, clear, later, put, readFrom]);

  const part = (
    <FormFill
      key={shot}
      title="New supplier"
      subtitle="Bank and tax details, to pay them"
      fields={frame.fields}
      onFieldsChange={(fields) => put({ ...now.current, fields })}
      file={frame.file}
      onFile={() => {
        clear();
        readFrom(0);
      }}
      reading={frame.reading}
      lit={frame.lit}
      onLitChange={(lit) => put({ ...now.current, lit })}
      dragging={frame.dragging || undefined}
      sent={frame.sent}
      sentNote={frame.fields.find((field) => field.id === 'company')?.value}
      onSend={() => put({ ...now.current, sent: true })}
      still={Boolean(state) && frozen}
      arrive={from === undefined}
    >
      <Invoice />
    </FormFill>
  );

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      {variant === 'tile' ? (
        // Shrunk with a transform, so what the part measures on its page still lines up.
        <div style={{ width: 440, height: TILE_TALL * TILE_SCALE }}>
          <div style={{ width: TILE_WIDE, transform: `scale(${TILE_SCALE})`, transformOrigin: '0 0' }}>{part}</div>
        </div>
      ) : (
        part
      )}
    </div>
  );
}
