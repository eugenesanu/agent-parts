'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Undo2 } from 'lucide-react';

import { PencilIcon } from '@/parts/kit/icons';

import './teach-rule.css';

export type RuleState = 'asking' | 'saved' | 'dismissed';

export interface RuleScope {
  id: string;
  /** Who or what the rule would cover, for example "Anna Keller" or "All customers". */
  label: string;
  /** How far that reaches, so the person sees the size of what they are about to set: "About 140 replies a week". */
  reach?: string;
}

export interface TeachRuleProps {
  /** What the agent wrote, and what the person made of it. */
  before: string;
  after: string;
  /** The rule in the agent's words. The person can rewrite it before saving. */
  rule: string;
  onRuleChange: (rule: string) => void;
  /** Two to four reaches, the narrowest first. */
  scopes: RuleScope[];
  scope: string;
  onScopeChange: (id: string) => void;
  state: RuleState;
  onSave?: () => void;
  onDismiss?: () => void;
  /** Takes a saved rule back. Leave out for no Undo. */
  onUndo?: () => void;
  /** Opens the question again after "Not now". Leave out for no way back. */
  onReopen?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  title: 'You changed its draft',
  ask: 'Should it do this from now on?',
  /** For screen readers, round the two wordings. */
  wrote: 'It wrote',
  yours: 'You wrote',
  rule: 'The rule',
  scope: 'Applies to',
  skip: 'Not now',
  save: 'Save rule',
  /** Shown when Save is pressed with no rule written. */
  missing: 'Say the rule in a few words',
  saved: 'Rule saved',
  dismissed: 'Nothing saved',
  dismissedDetail: 'Only this draft was changed.',
  undo: 'Undo',
  reopen: 'Make it a rule',
};

/**
 * Shown after a person corrects an agent's work: the change, the rule the agent takes from it, and how far that rule
 * would reach. The person rewrites the rule, picks the reach and saves it, or keeps the change for this once.
 */
export function TeachRule({
  before,
  after,
  rule,
  onRuleChange,
  scopes,
  scope,
  onScopeChange,
  state,
  onSave,
  onDismiss,
  onUndo,
  onReopen,
  still = false,
  words: ownWords,
}: TeachRuleProps) {
  const words = { ...WORDS, ...ownWords };
  const asking = state === 'asking';
  const picked = Math.max(
    0,
    scopes.findIndex((option) => option.id === scope),
  );
  const [missing, setMissing] = useState(false);
  const fieldId = useId();
  const field = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);

  // The form folds away once answered. A keyboard user who was in it lands on the title, which now says what happened.
  useLayoutEffect(() => {
    if (!asking && form.current?.contains(document.activeElement)) title.current?.focus({ preventScroll: true });
  }, [asking]);

  const save = () => {
    // The key is never switched off: pressed with nothing written, it says what is missing and goes to the field.
    if (!rule.trim()) {
      setMissing(true);
      field.current?.focus();
      return;
    }
    onSave?.();
  };

  const headTitle = asking ? words.title : state === 'saved' ? words.saved : words.dismissed;
  const headDetail = asking ? words.ask : state === 'saved' ? rule.trim() : words.dismissedDetail;
  const reach = state === 'saved' ? scopes[picked]?.label : undefined;
  const back = state === 'saved' ? onUndo : onReopen;

  return (
    <div className="ru" data-state={state} data-still={still}>
      <div className="ru-head">
        <span className="ru-disc" data-tone={state === 'saved' ? 'done' : undefined} aria-hidden>
          {state === 'saved' ? (
            <svg viewBox="0 0 18 18">
              <path className="ru-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          ) : (
            <PencilIcon />
          )}
        </span>
        <div className="ru-words">
          <div ref={title} className="ru-title" tabIndex={-1}>
            <span key={state} className="ru-swap">
              {headTitle}
            </span>
          </div>
          <div className="ru-detail">
            <span key={state} className="ru-swap">
              {headDetail}
            </span>
          </div>
          {/* A saved rule says its reach on a line of its own, so a long rule never breaks it in two. */}
          {reach && <div className="ru-detail ru-for ru-swap">{reach}</div>}
        </div>
        {!asking && back && (
          <button type="button" className="ru-key ru-back" data-size="small" onClick={back}>
            {state === 'saved' && <Undo2 aria-hidden />}
            {state === 'saved' ? words.undo : words.reopen}
          </button>
        )}
      </div>

      <div className="ru-fold" data-open={asking} inert={!asking}>
        <div ref={form} className="ru-fold-in">
          {/* The change itself, in one line: what it wrote, struck out, and what the person made of it. */}
          <div className="ru-change">
            <span className="ru-sr">{words.wrote}</span>
            <s className="ru-before">{before}</s>
            <ArrowRight aria-hidden />
            <span className="ru-sr">{words.yours}</span>
            <span className="ru-after">{after}</span>
          </div>

          <label className="ru-label" htmlFor={fieldId}>
            {words.rule}
            {missing && (
              <span className="ru-missing" role="alert">
                {words.missing}
              </span>
            )}
          </label>
          <div className="ru-field" data-missing={missing}>
            <input
              ref={field}
              id={fieldId}
              type="text"
              value={rule}
              autoComplete="off"
              onChange={(event) => {
                setMissing(false);
                onRuleChange(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') save();
              }}
            />
          </div>

          <div className="ru-label" aria-hidden>
            {words.scope}
            {scopes[picked]?.reach && (
              <span key={scopes[picked].id} className="ru-reach ru-swap">
                {scopes[picked].reach}
              </span>
            )}
          </div>
          <div
            className="ru-switch"
            role="group"
            aria-label={words.scope}
            style={{ '--ru-count': scopes.length, '--ru-at': picked } as CSSProperties}
          >
            {scopes.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option.id === scope}
                onClick={() => onScopeChange(option.id)}
              >
                {option.label}
                {option.reach && <span className="ru-sr">. {option.reach}</span>}
              </button>
            ))}
          </div>

          <div className="ru-actions">
            <button type="button" className="ru-key" onClick={onDismiss}>
              {words.skip}
            </button>
            <button type="button" className="ru-key" data-main="true" onClick={save}>
              {words.save}
            </button>
          </div>
        </div>
      </div>

      <span className="ru-sr" role="status">
        {asking ? '' : [headTitle, headDetail, reach].filter(Boolean).join('. ')}
      </span>
    </div>
  );
}
