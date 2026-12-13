'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';

import { Button, Finished, holdOnce, usePress } from '@/parts/kit/ui';

import './side-options.css';

export interface SideOption {
  id: string;
  /** "Road". */
  name: string;
  /** A filled mark for the kind of option, drawn before its name. */
  icon?: ReactNode;
  /** Shown as given: the app formats money. */
  price: string;
  /** One value per fact, in the order of `facts`, shown as given. */
  values: string[];
  /** What the agent does once this option is picked, in one sentence. */
  next: string;
}

export interface SideFact {
  /** "Arrives". */
  label: string;
  /** The options that do best on this row: their value is drawn green, the rest soft. */
  best?: string[];
}

export interface SideOptionsProps {
  /** What the options are for, for example "40 boxes to the new shop". */
  title: string;
  /** Where the options came from, for example "Quotes from Halden Freight, valid until 6 Mar". */
  detail?: string;
  options: SideOption[];
  /** The rows every option is compared on. */
  facts: SideFact[];
  /** The options with the best price. */
  priceBest?: string[];
  /** The option the agent leans to. It is marked, never picked for the person. */
  suggested?: string;
  /** Why the agent leans that way: one sentence, under the card. */
  why?: string;
  /** The option the person picked, or null while they compare. */
  picked: string | null;
  /** Called with the option picked, or with null when the pick is taken back. */
  onPick?: (id: string | null) => void;
  /** The column lit under the pointer or the keyboard. Leave it out and the part keeps it itself. */
  lit?: string | null;
  onLitChange?: (id: string | null) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];

const WORDS = {
  suggested: 'Suggested',
  pick: 'Pick',
  change: 'Change',
  /** The key's own word does not say which option it picks, so a screen reader hears the name with it. */
  pickLabel: (name: string) => `Pick ${name}`,
  changeLabel: (name: string) => `${name} is picked. Change`,
  /** Said after a value that is the best in its row, so the green of it is not the only sign. */
  best: 'best',
  /** Read once when the pick is made or taken back. */
  picked: (name: string, next: string) => `${name} picked. ${next}`,
  unpicked: (count: number) => `Back to all ${COUNT[count] ?? count} options.`,
};

/** Where a cell sits: its grid column, its row on a wide card and on a narrow one, and when it arrives. */
const at = (column: number, row: number, narrowRow: number, order: number) =>
  ({ '--op-c': column, '--op-r': row, '--op-rn': narrowRow, '--op-i': order }) as CSSProperties;

export function SideOptions({
  title,
  detail,
  options,
  facts,
  priceBest = [],
  suggested,
  why,
  picked,
  onPick,
  lit: litProp,
  onLitChange,
  still = false,
  words: ownWords,
}: SideOptionsProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownLit, setOwnLit] = useState<string | null>(null);
  const lit = litProp === undefined ? ownLit : litProp;
  const setLit = (id: string | null) => {
    if (id === lit) return;
    setOwnLit(id);
    onLitChange?.(id);
  };
  const chosen = options.find((option) => option.id === picked) ?? null;
  // Pick and Change swap places: the second click of a double click, or a press just after the swap, takes it back.
  const press = usePress(picked);

  // Said once on a change, never on the first draw.
  const [heard, setHeard] = useState({ picked, line: '' });
  if (heard.picked !== picked) {
    setHeard({
      picked,
      line: chosen ? words.picked(chosen.name, chosen.next) : words.unpicked(options.length),
    });
  }

  // The row keeps the last pick's words while it fades.
  const [last, setLast] = useState(chosen);
  if (chosen && chosen !== last) setLast(chosen);

  // The columns that fold away go to nothing; the picked one takes their room.
  const columns = options.map((option) => (picked && option.id !== picked ? '0fr' : '1fr')).join(' ');
  const rows = facts.length + 2;
  const tags = Boolean(suggested) && (!picked || picked === suggested);
  const gone = (id: string) => Boolean(picked) && id !== picked;

  return (
    <div className="op" data-state={picked ? 'picked' : 'compare'} data-tags={tags} data-still={still}>
      <div className="op-card" onKeyDown={holdOnce}>
        {/* Picked, the card is one row with Change, which puts all the options back. A press opens the pick's own facts. */}
        <Finished
          done={Boolean(picked)}
          words={last?.name}
          note={last?.price}
          action={
            <Button
              size="small"
              aria-label={last ? words.changeLabel(last.name) : undefined}
              onClick={(event) => press(event, () => onPick?.(null))}
            >
              {words.change}
            </Button>
          }
        >
          <div className="op-title">{title}</div>
          {detail && <div className="op-detail">{detail}</div>}

          <div
            role="table"
            aria-label={title}
            className="op-grid"
            style={
              {
                gridTemplateColumns: `var(--op-label) ${columns}`,
                '--op-n': picked ? 1 : options.length,
              } as CSSProperties
            }
            onPointerOver={(event) => {
              if (picked) return;
              const column = (event.target as HTMLElement).closest<HTMLElement>('[data-col]');
              setLit(column?.dataset.col ?? null);
            }}
            onPointerLeave={() => setLit(null)}
          >
            {/* A column under the pointer or the keyboard lifts a little, so the eye can read down it. */}
            {options.map((option, index) => (
              <span
                key={option.id}
                aria-hidden
                className="op-lit"
                data-on={!picked && lit === option.id}
                data-rest={!picked && !lit && option.id === suggested}
                style={{ '--op-c': index + 2, '--op-rows': rows } as CSSProperties}
              />
            ))}

            <div role="row" className="op-row">
              <span role="cell" className="op-cell op-corner" style={at(1, 1, 1, 0)} />
              {options.map((option, index) => {
                const isBest = priceBest.includes(option.id);
                return (
                  <div
                    key={option.id}
                    role="columnheader"
                    className="op-cell op-head"
                    data-col={option.id}
                    data-gone={gone(option.id)}
                    style={at(index + 2, 1, 1, 0)}
                  >
                    {/* Every column keeps the same room for the mark, so the names line up. */}
                    <div className="op-tag">
                      <div className="op-tag-in">
                        <div className="op-tag-room">
                          {option.id === suggested && <span className="op-pill">{words.suggested}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="op-name">
                      {option.icon && (
                        <span className="op-icon" aria-hidden>
                          {option.icon}
                        </span>
                      )}
                      {option.name}
                    </div>
                    <div className="op-price" data-best={isBest}>
                      {option.price}
                      {isBest && options.length > 1 && <span className="op-sr">, {words.best}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            {facts.map((fact, row) => (
              <div key={fact.label} role="row" className="op-row">
                <div role="rowheader" className="op-cell op-label" style={at(1, row + 2, row * 2 + 2, row + 1)}>
                  {fact.label}
                </div>
                {options.map((option, index) => {
                  const isBest = Boolean(fact.best?.includes(option.id));
                  return (
                    <div
                      key={option.id}
                      role="cell"
                      className="op-cell op-value"
                      data-col={option.id}
                      data-best={isBest}
                      data-gone={gone(option.id)}
                      style={at(index + 2, row + 2, row * 2 + 3, row + 1)}
                    >
                      <span className="op-value-words">
                        {option.values[row]}
                        {isBest && options.length > 1 && <span className="op-sr">, {words.best}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}

            <div role="row" className="op-row">
              <span role="cell" className="op-cell op-corner" style={at(1, rows, facts.length * 2 + 2, rows)} />
              {options.map((option, index) => {
                return (
                  <div
                    key={option.id}
                    role="cell"
                    className="op-cell op-keys kit-finished-until"
                    data-col={option.id}
                    data-gone={gone(option.id)}
                    inert={gone(option.id)}
                    style={at(index + 2, rows, facts.length * 2 + 2, rows)}
                  >
                    <button
                      type="button"
                      className="op-key"
                      data-id={option.id}
                      aria-label={words.pickLabel(option.name)}
                      onClick={(event) => press(event, () => onPick?.(option.id))}
                      onFocus={() => setLit(option.id)}
                      onBlur={() => setLit(null)}
                    >
                      {words.pick}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* What happens next, once a pick is made. */}
          <div className="op-fold" data-open={Boolean(chosen)} inert={!chosen}>
            <div className="op-fold-in">
              <p key={chosen?.id} className="op-next">
                {chosen?.next}
              </p>
            </div>
          </div>
        </Finished>
      </div>

      {why && (
        <div className="op-fold op-why" data-open={!picked} style={{ '--op-i': rows + 1 } as CSSProperties}>
          <div className="op-fold-in">
            <p className="op-why-words">{why}</p>
          </div>
        </div>
      )}

      <span className="op-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}
