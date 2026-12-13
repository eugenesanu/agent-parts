'use client';

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';

import './chart-answer.css';

export interface Point {
  id: string;
  /** Its full name, for the readout and the table: "Week of 2 Nov". */
  name: string;
  value: number;
  /** A few letters under the axis, where a label helps: "Nov". Leave out for most points. */
  tick?: string;
  /** Not complete yet, like a week that is still running. Drawn striped, and the readout says so. */
  partial?: boolean;
}

export interface Field {
  label: string;
  value: string;
}

export type View = 'chart' | 'table';

export interface ChartAnswerProps {
  /** What is counted: "Refunds per week". */
  title: string;
  /** The period the numbers cover, in quiet words at the foot: "14 Sep to 2 Dec". */
  range?: string;
  points: Point[];
  /** The points the answer is about. They are lit and the rest stay dim. Leave out to light them all. */
  focus?: string[];
  /** The figure for the whole chart, shown while no bar is picked. */
  total: { value: string; label: string };
  /** One mark on the chart with a few words: what happened, and before which point. */
  note?: { before: string; text: string };
  /** How the numbers were worked out, as labels and values. */
  method?: Field[];
  /** Writes a value: 1280 as "1,280" or "€1,280". */
  format?: (value: number) => string;
  /** Chart or table. Leave out to let the part keep it. */
  view?: View;
  defaultView?: View;
  onViewChange?: (view: View) => void;
  /** The id of the bar that is picked, or null. Leave out to let the part keep it. */
  active?: string | null;
  defaultActive?: string | null;
  onActiveChange?: (id: string | null) => void;
  /** Whether "how this was counted" is open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  chart: 'Chart',
  /** What a screen reader calls the plot. */
  chartRole: 'chart',
  table: 'Table',
  view: 'Show as',
  method: 'How this was counted',
  /** Said after the name of a point that is not complete yet. */
  partial: 'so far',
};

/** A round top for the scale, and the lines under it: 66 gives 75, with a line at 25, 50 and 75. */
function scaleFor(highest: number) {
  const most = Math.max(highest, 1);
  const rough = most / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((times) => times * power).find((size) => size >= rough) ?? power * 10;
  const top = Math.ceil(most / step) * step;
  return { top, lines: Array.from({ length: Math.round(top / step) }, (_, index) => (index + 1) * step) };
}

/** The bars grow one after the other. A long chart runs through them in the time of this many, or it would draw for seconds. */
const STAGGERED = 24;

export function ChartAnswer({
  title,
  range,
  points,
  focus,
  total,
  note,
  method,
  format = String,
  view,
  defaultView = 'chart',
  onViewChange,
  active,
  defaultActive = null,
  onActiveChange,
  open,
  defaultOpen = false,
  onOpenChange,
  words: ownWords,
  still = false,
}: ChartAnswerProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownView, setOwnView] = useState(defaultView);
  const [ownActive, setOwnActive] = useState(defaultActive);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const methodId = useId();
  // A mouse picks on hover, so its click must not undo that.
  const pointer = useRef('');

  const shown = view ?? ownView;
  const isOpen = open ?? ownOpen;
  const picked = points.find((point) => point.id === (active === undefined ? ownActive : active)) ?? null;
  // The readout fades out with the last bar still in it, so it never goes empty on the way.
  const [keptId, setKeptId] = useState(picked?.id ?? points[0]?.id);
  if (picked && picked.id !== keptId) setKeptId(picked.id);
  const kept = points.find((point) => point.id === keptId) ?? points[0];

  const highest = Math.max(...points.map((point) => point.value));
  const { top, lines } = scaleFor(highest);
  const rows = Math.ceil(points.length / 2);
  const beat = Math.min(1, STAGGERED / points.length);
  const noteAt = note ? points.findIndex((point) => point.id === note.before) : -1;

  const pick = (id: string | null) => {
    if ((picked?.id ?? null) === id) return;
    if (active === undefined) setOwnActive(id);
    onActiveChange?.(id);
  };

  const show = (next: View) => {
    if (next === shown) return;
    if (view === undefined) setOwnView(next);
    onViewChange?.(next);
    pick(null);
  };

  const toggle = () => {
    const next = !isOpen;
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  // The chart is one stop for the Tab key. The arrow keys walk the bars, and the readout says each one.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return;
    const last = points.length - 1;
    const at = picked ? points.indexOf(picked) : -1;
    const next =
      event.key === 'ArrowRight'
        ? Math.min(last, at + 1)
        : event.key === 'ArrowLeft'
          ? Math.max(0, at < 0 ? last : at - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (event.key === 'Escape' && picked) {
      event.preventDefault();
      pick(null);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    pick(points[next]!.id);
  };

  const nameOf = (point: Point) => (point.partial ? `${point.name}, ${words.partial}` : point.name);
  // The longest name, unseen, holds the readout's room from the start, so a long one that wraps moves nothing under it.
  const longest = points.map(nameOf).reduce((most, name) => (name.length > most.length ? name : most), '');

  return (
    <div className="ca" data-still={still}>
      <div className="ca-head">
        <div className="ca-title">{title}</div>
        <div className="ca-switch" role="group" aria-label={words.view} data-at={shown}>
          {(['chart', 'table'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={shown === item} onClick={() => show(item)}>
              {words[item]}
            </button>
          ))}
        </div>
      </div>

      {/* One figure, in one place: the whole chart at rest, the picked bar while one is picked. */}
      <div className="ca-read" aria-live="polite">
        <div className="ca-read-line" data-on={!picked} aria-hidden={Boolean(picked)}>
          <span className="ca-figure">{total.value}</span>
          <span className="ca-figure-label">{total.label}</span>
        </div>
        <div className="ca-read-line" data-on={Boolean(picked)} aria-hidden={!picked}>
          <span className="ca-figure">{kept ? format(kept.value) : ''}</span>
          <span className="ca-figure-label">{kept ? nameOf(kept) : ''}</span>
        </div>
        {longest && (
          <div className="ca-read-line" data-room aria-hidden>
            <span className="ca-figure">{format(highest)}</span>
            <span className="ca-figure-label">{longest}</span>
          </div>
        )}
      </div>

      <div className="ca-views">
        <div className="ca-view" data-on={shown === 'chart'} inert={shown !== 'chart'}>
          <div
            className="ca-plot"
            role="group"
            aria-roledescription={words.chartRole}
            aria-label={`${title}. ${total.value} ${total.label}.`}
            tabIndex={0}
            onKeyDown={onKeyDown}
            onBlur={() => pick(null)}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') pick(null);
            }}
          >
            <div className="ca-lines" aria-hidden>
              {lines.map((value) => (
                <span key={value} className="ca-grid" style={{ bottom: `${(value / top) * 100}%` }}>
                  <i>{format(value)}</i>
                </span>
              ))}
              <span className="ca-grid" data-base />
            </div>

            <div className="ca-bars" data-picking={Boolean(picked)}>
              {points.map((point, index) => (
                <div
                  key={point.id}
                  className="ca-col"
                  data-lit={!focus || focus.includes(point.id)}
                  data-active={picked?.id === point.id}
                  data-partial={Boolean(point.partial)}
                  style={{ '--ca-i': index * beat, '--ca-tall': point.value / top } as CSSProperties}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') pick(point.id);
                  }}
                  onPointerDown={(event) => {
                    pointer.current = event.pointerType;
                  }}
                  // A finger has no hover: a tap picks the bar, a second tap lets it go.
                  onClick={() => {
                    if (pointer.current !== 'mouse') pick(picked?.id === point.id ? null : point.id);
                  }}
                >
                  <span className="ca-bar" />
                </div>
              ))}

              {/* The mark stands in the gap before its point: from here on, something was different. */}
              {note && noteAt >= 0 && (
                <div
                  className="ca-note"
                  // Its words run toward the side with more room.
                  data-side={noteAt > points.length / 2 ? 'left' : 'right'}
                  style={{ left: `${(noteAt / points.length) * 100}%` }}
                >
                  <span>{note.text}</span>
                </div>
              )}
            </div>
          </div>

          <div className="ca-axis" aria-hidden>
            {points.map((point) => (
              <span key={point.id}>{point.tick}</span>
            ))}
          </div>
        </div>

        {/* The same numbers as a list, for reading and for a screen reader. */}
        <div className="ca-view" data-on={shown === 'table'} inert={shown !== 'table'}>
          <dl className="ca-table" style={{ '--ca-rows': rows } as CSSProperties}>
            {points.map((point) => (
              <div key={point.id} className="ca-row">
                <dt>{nameOf(point)}</dt>
                <dd>{format(point.value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* The foot is about the numbers: the period they cover, and how they were counted. */}
      {(range || method) && (
        <div className="ca-foot">
          <div className="ca-range">{range}</div>
          {method && (
            <button type="button" className="ca-how" aria-expanded={isOpen} aria-controls={methodId} onClick={toggle}>
              {words.method}
              <ChevronDown className="ca-chev" data-open={isOpen} />
            </button>
          )}
        </div>
      )}

      {method && (
        <div className="ca-fold" data-open={isOpen}>
          <div className="ca-fold-in" inert={!isOpen}>
            <dl id={methodId} className="ca-method">
              {method.map((field) => (
                <div key={field.label} className="ca-field">
                  <dt>{field.label}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
