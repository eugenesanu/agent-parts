'use client';

import type { CSSProperties } from 'react';

import { CornerGlow, Finished, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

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
  /** The title over the text once it has left, for example "To the translation service". */
  sentTitle?: string;
  paragraphs: MaskedRun[][];
  /** The ids of the details the person chose to send as they are. */
  open: string[];
  onToggle?: (id: string) => void;
  state: MaskedState;
  /**
   * Called once: more presses are ignored until `state` changes or the promise it returns settles. Return the request's
   * promise, so a failed one can be pressed again.
   */
  onSend?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  looking: 'Looking for personal details',
  hidden: (count: number) => (count === 0 ? 'Nothing hidden' : `${count} ${count === 1 ? 'detail' : 'details'} hidden`),
  shown: (count: number) => `${count} sent as ${count === 1 ? 'it is' : 'they are'}`,
  send: 'Send',
  /** The row the card folds into once the text has left: what happened, and softer, what stayed here. */
  sent: 'Sent',
  sentNote: (hidden: number) => (hidden === 0 ? 'with nothing hidden' : `with ${hidden} hidden`),
  /** What a press on a cover does, shown over it. */
  sendAs: 'Send as it is',
  hide: 'Hide again',
  /** What a screen reader hears for a detail. */
  piece: (kind: string, text: string, open: boolean) => (open ? `${text}, sent as it is` : `${kind}, hidden`),
};

const isPiece = (run: MaskedRun): run is MaskedPiece => typeof run !== 'string';

/**
 * A text on its way out of the product, with the personal details in it covered. Each cover is as wide as the words
 * under it and says what kind of detail it hides. A press sends that one as it is; another press hides it again. Sent,
 * the card folds into one row, and a press opens the text as it left.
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
  const count = [words.hidden(hidden), shown > 0 && words.shown(shown)].filter(Boolean).join(', ');

  // A text that has left does not come back, so it leaves on one press.
  const press = usePress(state);
  // A double click on an open detail would cover it and open it again, and send what the person meant to hide.
  const flip = usePress(state);

  let order = 0;

  return (
    <div className="mk" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <CornerGlow on={!sent} />
      <Finished done={sent} words={words.sent} note={words.sentNote(hidden)}>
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
                    onClick={(event) => flip(event, () => onToggle?.(run.id))}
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

        <div className="mk-foot kit-finished-until">
          <div className="mk-line">
            {scanning ? (
              <Shimmer>{words.looking}</Shimmer>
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
            type="button"
            className="mk-key"
            data-main="true"
            data-away={scanning}
            inert={scanning}
            onClick={(event) => press(event, () => onSend?.())}
          >
            {words.send}
          </button>
        </div>
      </Finished>

      <span className="kit-sr" role="status">
        {scanning ? words.looking : sent ? `${words.sent} ${words.sentNote(hidden)}` : count}
      </span>
    </div>
  );
}
