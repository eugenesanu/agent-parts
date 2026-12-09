'use client';

import { CopyButton } from './copy-button';
import type { Run } from './highlight';

// The same box as a part's code tabs: a stop for the keyboard, so the arrow keys can scroll what does not fit,
// with its ring drawn round the whole box.
const BOX =
  'relative rounded-[20px] bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] has-[pre:focus-visible]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03),0_0_0_2px_rgba(255,255,255,0.5)]';

function Runs({ runs }: { runs: Run[] }) {
  return (
    <code>
      {runs.map(([kind, text], index) =>
        kind ? (
          <span key={index} className={kind}>
            {text}
          </span>
        ) : (
          text
        ),
      )}
    </code>
  );
}

/** A command in the code tabs' colours: the program in white, an address or a name that starts with @ in green. */
function shell(line: string): Run[] {
  return line
    .split(/( +)/)
    .map((word, index): Run => [index === 0 ? 'n' : /^(https?:\/\/|@)/.test(word) ? 's' : '', word]);
}

/**
 * One line to run in a terminal, with Copy beside it. `label` names it for a screen reader: "Install command".
 * The line scrolls in its own space, so on a phone a long one never runs under the button. `runs` colours a line that is
 * code rather than a command.
 */
export function CodeLine({
  line,
  runs,
  label,
  className = '',
}: {
  line: string;
  runs?: Run[];
  label: string;
  className?: string;
}) {
  return (
    <div className={`${BOX} flex items-center ${className}`}>
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        // The line fades out over its own right padding, so a cut one reads as "there is more", and its end is never hidden.
        className="site-scroll code-block min-w-0 flex-1 overflow-auto py-[22px] pl-6 pr-4 outline-none [mask-image:linear-gradient(to_right,#000_calc(100%-16px),transparent)]"
      >
        <Runs runs={runs ?? shell(line)} />
      </pre>
      <div className="shrink-0 pr-4">
        <CopyButton text={line} label="Copy" />
      </div>
    </div>
  );
}

/** A few lines of code, coloured at build time by site/highlight.ts, with Copy beside them. */
export function CodeBox({ runs, label, className = '' }: { runs: Run[]; label: string; className?: string }) {
  return (
    <div className={`${BOX} ${className}`}>
      <div className="absolute right-4 top-4">
        <CopyButton text={runs.map(([, text]) => text).join('')} label="Copy" />
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        className="site-scroll code-block overflow-auto p-6 pr-28 outline-none"
      >
        <Runs runs={runs} />
      </pre>
    </div>
  );
}
