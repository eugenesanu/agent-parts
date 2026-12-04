'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { DocPage, DocumentNotes, type DocNote, type NoteAnchor, type NoteDraft } from './doc-notes';

interface Clause {
  number: string;
  text: string;
}

interface Leaf {
  title?: string;
  lede?: string;
  sections: { heading: string; clauses: Clause[] }[];
}

const DOC = 'Lease · Unit 3, 14 Calder Street';

const LEAVES: Leaf[] = [
  {
    title: 'Lease of Unit 3',
    lede: 'Between Calder Yard Properties Ltd and Okapi Print Studio Ltd, 2 November 2026',
    sections: [
      {
        heading: '1. Term',
        clauses: [
          {
            number: '1.1',
            text: 'The Landlord lets the Premises to the Tenant for a term of five (5) years from 1 January 2027.',
          },
        ],
      },
      {
        heading: '2. Rent and deposit',
        clauses: [
          {
            number: '2.1',
            text: 'The Tenant shall pay rent of €3,400.00 each month, in advance, on the first day of the month.',
          },
          {
            number: '2.2',
            text: 'On each anniversary of the start date the rent shall increase by four per cent (4%) of the rent then payable.',
          },
          {
            number: '2.3',
            text: 'Before the start date the Tenant shall pay a deposit equal to six (6) months’ rent, which the Landlord holds until the lease ends.',
          },
        ],
      },
      {
        heading: '3. Use',
        clauses: [
          {
            number: '3.1',
            text: 'The Tenant shall use the Premises as a print studio and shop, and for no other purpose.',
          },
          { number: '3.2', text: 'The Tenant shall not sublet or share any part of the Premises.' },
          {
            number: '3.3',
            text: 'The Tenant may put up one sign on the front of the building, with the Landlord’s consent.',
          },
        ],
      },
    ],
  },
  {
    sections: [
      {
        heading: '4. Repairs and insurance',
        clauses: [
          {
            number: '4.1',
            text: 'The Tenant shall keep the Premises in good repair, including the roof, the structure and the outside walls.',
          },
          {
            number: '4.2',
            text: 'The Landlord shall insure the building and may recover the premium from the Tenant.',
          },
        ],
      },
      {
        heading: '5. Ending the lease',
        clauses: [
          {
            number: '5.1',
            text: 'The Landlord may end this lease at any time by giving six (6) months’ written notice.',
          },
          {
            number: '5.2',
            text: 'At the end of the lease the Tenant shall return the Premises empty and in the repair required by clause 4.',
          },
        ],
      },
      {
        heading: '6. General',
        clauses: [
          { number: '6.1', text: 'This lease is governed by the law of Ireland.' },
          {
            number: '6.2',
            text: 'A notice under this lease must be in writing and sent to the address at the top of it.',
          },
        ],
      },
    ],
  },
];

const RENT: DocNote = {
  id: 'rent',
  by: 'agent',
  at: { page: 1, quote: 'increase by four per cent (4%)' },
  title: 'Rent goes up 4% every year',
  text: 'It builds on itself. In year five you pay €3,977.52 a month.',
};
const DEPOSIT: DocNote = {
  id: 'deposit',
  by: 'agent',
  at: { page: 1, quote: 'equal to six (6) months’ rent' },
  title: 'Six months of deposit',
  text: '€20,400.00 held until the lease ends. Three months is common.',
};
const ROOF: DocNote = {
  id: 'roof',
  by: 'agent',
  at: { page: 2, quote: 'including the roof, the structure and the outside walls' },
  title: 'You pay for the roof',
  text: 'Tenants usually repair the inside only. Ask to take the roof, the structure and the outside walls out.',
  flagged: true,
};
const EXIT: DocNote = {
  id: 'exit',
  by: 'agent',
  at: { page: 2, quote: 'The Landlord may end this lease at any time' },
  title: 'Only the landlord can leave early',
  text: 'You have no way out before year five. Ask for the same six months.',
  flagged: true,
};
const AGENT = [RENT, DEPOSIT, ROOF, EXIT];

const SUBLET: NoteAnchor = { page: 1, quote: 'shall not sublet or share any part of the Premises' };
const QUESTION = 'Can we rent the back room to a friend?';
const ANSWER = 'No. It bans sharing any part of the unit. Ask for subletting with the landlord’s consent.';
const PREMIUM: NoteAnchor = { page: 2, quote: 'may recover the premium from the Tenant' };
const OWN = 'Ask for a yearly cap';
/** What any other question gets: there is no agent behind the demo. */
const CANNED = 'There is no agent behind this demo. In your product its answer lands here, beside the words.';

const ASKED: DocNote = { id: 'asked', by: 'you', at: SUBLET, text: QUESTION, answer: ANSWER };

interface Frame {
  notes: DocNote[];
  open: string | null;
  picked: NoteAnchor | null;
  draft: NoteDraft | null;
  /** How far the agent has read. Left out once it is done. */
  reading?: number;
}

const READY: Frame = { notes: AGENT, open: null, picked: null, draft: null };
const START: Frame = { notes: [], open: null, picked: null, draft: null, reading: 0 };

const STATES: Record<string, Frame> = {
  reading: { ...READY, notes: [RENT, DEPOSIT], reading: 0.5 },
  notes: READY,
  open: { ...READY, open: 'roof' },
  picked: { ...READY, picked: SUBLET },
  asking: { ...READY, draft: { at: SUBLET, kind: 'ask', text: QUESTION } },
  answered: { ...READY, notes: [...AGENT, ASKED], open: 'asked' },
};

/** The width the part is drawn at on a home card, and how tall it is there, before the card shrinks it. */
const TILE_WIDE = 820;
const TILE_TALL = 607;
const TILE_SCALE = 440 / TILE_WIDE;

function Leaves() {
  return (
    <>
      {LEAVES.map((leaf, index) => (
        <DocPage key={index} number={index + 1}>
          <header className="dn-page-head" data-skip>
            {DOC}
          </header>
          {leaf.title && <h2 className="dn-doc-title">{leaf.title}</h2>}
          {leaf.lede && <p className="dn-doc-lede">{leaf.lede}</p>}
          {leaf.sections.map((section) => (
            <section key={section.heading} className="dn-section">
              <h3 className="dn-section-head">{section.heading}</h3>
              {section.clauses.map((clause) => (
                <p key={clause.number} className="dn-clause">
                  <span className="dn-num" data-skip>
                    {clause.number}
                  </span>
                  {clause.text}
                </p>
              ))}
            </section>
          ))}
          <footer className="dn-page-foot" data-skip>
            {index + 1} / {LEAVES.length}
          </footer>
        </DocPage>
      ))}
    </>
  );
}

export function DocNotesDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
  from,
}: {
  /** "play", or one state: "reading", "notes", "open", "picked", "asking", "answered". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "note" picks some words and writes a note by itself; "read" shows the agent reading. For a recording. */
  auto?: string;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // What plays by itself. The question comes first: a plain play picks some words and asks about them. The Reading
  // state, picked on the stage, shows the agent's read from the top; as a picture it stands half read.
  const film =
    view === 'reading' && !frozen ? 'read' : state ? null : auto === 'note' || auto === 'read' ? auto : 'ask';
  const first = film === 'read' ? START : (state ?? (from ? STATES[from] : undefined) ?? READY);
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

  const answer = useCallback(
    (note: DocNote) => {
      later(1700, () => {
        const reply = note.text === QUESTION ? ANSWER : CANNED;
        put({
          ...now.current,
          notes: now.current.notes.map((item) => (item.id === note.id ? { ...item, answer: reply } : item)),
        });
      });
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (!film) return clear;

    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    /** Picks the words, presses one of the two keys over them, types, and saves. */
    const write = (at: number, anchor: NoteAnchor, key: number, text: string) => {
      later(at, () => put({ ...now.current, open: null, picked: anchor }));
      later(at + 1300, () => press('.dn-pick-key', key));
      [...text].forEach((_, index) => {
        later(at + 1900 + index * 42, () => {
          const draft = now.current.draft;
          if (draft) put({ ...now.current, draft: { ...draft, text: text.slice(0, index + 1) } });
        });
      });
      later(at + 1900 + text.length * 42 + 500, () => press('.dn-send'));
    };

    if (film === 'ask') write(900, SUBLET, 1, QUESTION);
    else if (film === 'note') write(900, PREMIUM, 0, OWN);
    else {
      // The agent reads down the two pages. A note lands as the line passes its words.
      const land = (at: number, reading: number, note?: DocNote) =>
        later(at, () =>
          put({ ...now.current, reading, notes: note ? [...now.current.notes, note] : now.current.notes }),
        );
      land(350, 0.16);
      land(1150, 0.34, RENT);
      land(1950, 0.44, DEPOSIT);
      land(2750, 0.6);
      land(3550, 0.72, ROOF);
      land(4350, 0.86, EXIT);
      land(5150, 1);
      later(5900, () => put({ ...now.current, reading: undefined }));
    }
    return clear;
  }, [first, state, film, nonce, clear, later, put]);

  const part = (
    <DocumentNotes
      key={shot}
      title="Lease check"
      subtitle="Unit 3, 14 Calder Street"
      notes={frame.notes}
      onNotesChange={(notes) => put({ ...now.current, notes })}
      onAsk={answer}
      open={frame.open}
      onOpenChange={(open) => put({ ...now.current, open })}
      picked={frame.picked}
      onPickedChange={(picked) => put({ ...now.current, picked })}
      draft={frame.draft}
      onDraftChange={(draft) => put({ ...now.current, draft })}
      reading={frame.reading}
      still={Boolean(state) && frozen}
      arrive={from === undefined}
    >
      <Leaves />
    </DocumentNotes>
  );

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      {variant === 'tile' ? (
        // Shrunk with a transform, so what the part measures on its pages still lines up.
        <div style={{ width: 440, height: TILE_TALL * TILE_SCALE }}>
          <div style={{ width: TILE_WIDE, transform: `scale(${TILE_SCALE})`, transformOrigin: '0 0' }}>{part}</div>
        </div>
      ) : (
        part
      )}
    </div>
  );
}
