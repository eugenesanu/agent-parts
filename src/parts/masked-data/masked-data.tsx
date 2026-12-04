'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';

import './masked-data.css';

export type MaskedState = 'scanning' | 'ready' | 'sent';

export interface MaskedPiece {
  id: string;
  /** What kind of detail it is, shown on the cover: "Name", "Card number". */
  kind: string;
  /** The words themselves. */
  text: string;
}

/** A paragraph is a run of plain words and the details found among them. */
export type MaskedRun = string | MaskedPiece;

export interface MaskedDataProps {
  /** Where the text is going, for example "Going to the translation service". */
  title: string;
  detail?: string;
  /** The title once it has left, for example "Sent to the translation service". */
  sentTitle?: string;
  paragraphs: MaskedRun[][];
  /** The ids of the details the person chose to send as they are. */
  open: string[];
  onToggle?: (id: string) => void;
  state: MaskedState;
  onSend?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  looking: 'Looking for personal details',
  hidden: (count: number) => (count === 0 ? 'Nothing hidden' : `${count} ${count === 1 ? 'detail' : 'details'} hidden`),
  shown: (count: number) => `${count} sent as ${count === 1 ? 'it is' : 'they are'}`,
  send: 'Send',
  sent: (hidden: number) => (hidden === 0 ? 'Sent with nothing hidden' : `Sent with ${hidden} hidden`),
  /** What a press on a cover does, shown over it. */
  sendAs: 'Send as it is',
  hide: 'Hide again',
  /** What a screen reader hears for a detail. */
  piece: (kind: string, text: string, open: boolean) => (open ? `${text}, sent as it is` : `${kind}, hidden`),
};

const isPiece = (run: MaskedRun): run is MaskedPiece => typeof run !== 'string';

/**
 * A text on its way out of the product, with the personal details in it covered. Each cover is as wide as the words
 * under it and says what kind of detail it hides. A press sends that one as it is; another press hides it again.
 */
export function MaskedData({
  title,
  detail,
  sentTitle,
  paragraphs,
  open,
  onToggle,
  state,
  onSend,
  still = false,
  words: ownWords,
}: MaskedDataProps) {
  const words = { ...WORDS, ...ownWords };
  const pieces = paragraphs.flat().filter(isPiece);
  const shown = pieces.filter((piece) => open.includes(piece.id)).length;
  const hidden = pieces.length - shown;
  const sent = state === 'sent';
  const scanning = state === 'scanning';
  const key = useRef<HTMLButtonElement>(null);
  const line = useRef<HTMLDivElement>(null);

  // The key goes once the text is sent. A keyboard user who held it lands on the line that says what was sent.
  useLayoutEffect(() => {
    if (sent && key.current === document.activeElement) line.current?.focus({ preventScroll: true });
  }, [sent]);

  let order = 0;

  return (
    <div className="mk" data-state={state} data-still={still}>
      <div className="mk-head">
        <div className="mk-title">
          <span key={sent ? 'sent' : 'going'} className="mk-swap">
            {sent && sentTitle ? sentTitle : title}
          </span>
        </div>
        {detail && <div className="mk-detail">{detail}</div>}
      </div>

      <div className="mk-text">
        {paragraphs.map((runs, index) => (
          <p key={index}>
            {runs.map((run, at) => {
              if (!isPiece(run)) return <span key={at}>{run}</span>;
              const isOpen = open.includes(run.id);
              const style = { '--mk-i': order++ } as CSSProperties;
              return (
                <button
                  key={run.id}
                  type="button"
                  className="mk-piece"
                  data-open={isOpen}
                  data-tip={isOpen ? words.hide : words.sendAs}
                  aria-pressed={isOpen}
                  aria-label={words.piece(run.kind, run.text, isOpen)}
                  disabled={scanning || sent}
                  style={style}
                  onClick={() => onToggle?.(run.id)}
                >
                  <span className="mk-real" aria-hidden>
                    {run.text}
                  </span>
                  {/* Two layers: the outer one opens and closes on a press, the inner one is drawn once, when the covers arrive. */}
                  <span className="mk-cover" aria-hidden>
                    <span className="mk-bar">{run.kind}</span>
                  </span>
                </button>
              );
            })}
          </p>
        ))}
      </div>

      <div className="mk-foot">
        <div ref={line} className="mk-line" tabIndex={-1} role="status">
          {scanning ? (
            <span className="mk-working">{words.looking}</span>
          ) : sent ? (
            <span className="mk-swap mk-done">
              <svg viewBox="0 0 18 18" aria-hidden>
                <path className="mk-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
              </svg>
              {words.sent(hidden)}
            </span>
          ) : (
            <span className="mk-swap mk-count">
              <span key={hidden} className="mk-swap" data-none={hidden === 0}>
                {words.hidden(hidden)}
              </span>
              {shown > 0 && (
                <span key={`shown-${shown}`} className="mk-swap mk-shown">
                  {words.shown(shown)}
                </span>
              )}
            </span>
          )}
        </div>
        <button
          ref={key}
          type="button"
          className="mk-key"
          data-main="true"
          data-away={state !== 'ready'}
          inert={state !== 'ready'}
          onClick={onSend}
        >
          {words.send}
        </button>
      </div>
    </div>
  );
}
