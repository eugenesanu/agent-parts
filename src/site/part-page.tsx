'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { RotateCcw } from 'lucide-react';

import { CodeLine } from './code-box';
import { CopyButton } from './copy-button';
import type { Run } from './highlight';
import type { PartCopy } from './part-copy';
import { PARTS } from './parts';
import { Segmented, tabId } from './segmented';
import { Mono, TEXT_LINK } from './prose';
import { SiteLink } from './shell';
import { INSTALL_FOLDER, partImport } from './site';

// Only a part with a flow draws its card, so the flow's app loads on that page alone.
const FlowCard = dynamic(() => import('./flow-card').then((mod) => mod.FlowCard));

const PREVIEW = 'Preview';
const PROMPT = 'Prompt';
const INSTALL = 'Install';

/** Coloured code fetched by its address, kept for the visit: the kit's two files are the same on every part's page. */
const fetched = new Map<string, Promise<Run[]>>();

function fetchRuns(src: string) {
  let load = fetched.get(src);
  if (!load) {
    load = fetch(src).then((response) => {
      if (!response.ok) throw new Error(`${src} answered ${response.status}`);
      return response.json() as Promise<Run[]>;
    });
    // A load that fails is tried again on the next press.
    load.catch(() => fetched.delete(src));
    fetched.set(src, load);
  }
  return load;
}

export function PartPage({
  slug,
  copy,
  files,
  prompt,
  install,
}: {
  slug: string;
  copy: PartCopy;
  /** Each code tab: its coloured code, or for a file every part shares, the address to fetch it from. */
  files: ({ label: string; runs: Run[] } | { label: string; src: string })[];
  prompt: string;
  /** The one line that adds the part to a project. */
  install: string;
}) {
  const part = PARTS[slug];
  const tabs = [PREVIEW, ...files.map((file) => file.label), PROMPT, INSTALL];
  const [tab, setTab] = useState(PREVIEW);
  const [shared, setShared] = useState<Record<string, Run[]>>({});
  const wanted = useRef(PREVIEW);
  const panel = useId();
  const [view, setView] = useState('play');
  // Only a state from the address bar is frozen. One picked on the stage keeps its motion.
  const [frozen, setFrozen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [auto, setAuto] = useState<string | undefined>();
  const [variant, setVariant] = useState(part.variants?.at(-1)?.id);

  // ?state=<id> draws one state with no motion, for a picture; ?auto=<name> presses a button by itself; ?variant=<id> picks the staging.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const state = params.get('state');
    const press = params.get('auto');
    const staging = params.get('variant');
    if (state && part.states.some((item) => item.id === state)) {
      setView(state);
      setFrozen(true);
    }
    if (press && part.autos.includes(press)) setAuto(press);
    if (staging && part.variants?.some((item) => item.id === staging)) setVariant(staging);
  }, [part]);

  // The shared files are fetched once the page is idle, so their tabs open at once.
  useEffect(() => {
    const sources = files.flatMap((file) => ('src' in file ? [file.src] : []));
    if (!sources.length) return;
    const warm = () => {
      for (const src of sources) {
        fetchRuns(src).then(
          (runs) => setShared((now) => ({ ...now, [src]: runs })),
          () => {},
        );
      }
    };
    const idle = typeof requestIdleCallback === 'function';
    const id = idle ? requestIdleCallback(warm, { timeout: 2000 }) : window.setTimeout(warm, 1);
    return () => (idle ? cancelIdleCallback(id) : window.clearTimeout(id));
  }, [files]);

  const pick = (label: string) => {
    wanted.current = label;
    const file = files.find((item) => item.label === label);
    if (!file || 'runs' in file || shared[file.src]) {
      setTab(label);
      return;
    }
    // A shared file's tab opens once its code is here, so it never shows an empty box.
    fetchRuns(file.src).then(
      (runs) => {
        setShared((now) => ({ ...now, [file.src]: runs }));
        if (wanted.current === label) setTab(label);
      },
      () => {},
    );
  };

  const file = files.find((item) => item.label === tab);
  const runs = file && ('runs' in file ? file.runs : shared[file.src]);
  const code = runs ? runs.map(([, text]) => text).join('') : prompt;
  const Demo = part.Demo;
  // What the install gives, read from the same React file it copies, so the line is right where the file is not named like the page.
  const given = useMemo(() => {
    const react = files.find((item) => item.label === 'React');
    return react && 'runs' in react ? partImport(react.runs.map(([, text]) => text).join('')) : undefined;
  }, [files]);

  return (
    <div className="mx-auto max-w-[880px]">
      <h1 className="text-balance text-display font-medium leading-display tracking-display">{part.name}</h1>
      <p className="mt-2 text-base text-soft">{copy.blurb}</p>
      {copy.note && <p className="mt-3 text-base text-soft">{copy.note}</p>}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Segmented
          tabs
          panel={panel}
          bleed
          label="View"
          items={tabs.map((label) => ({ id: label, label }))}
          value={tab}
          onChange={pick}
        />
        <CopyButton text={prompt} label="Copy prompt" size="medium" />
      </div>

      {tab === PREVIEW ? (
        <div
          id={panel}
          role="tabpanel"
          aria-labelledby={tabId(panel, tab)}
          // On a phone the part stands on the page itself: a frame round it would only take width from it.
          className={`relative mt-4 flex flex-col ${part.variants ? 'pt-14' : 'pt-6'} sm:rounded-card sm:bg-stage sm:px-6 sm:pb-6 sm:pt-16 sm:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]`}
          style={{ minHeight: part.stage ?? 580 }}
        >
          {part.variants && (
            <div className="absolute left-0 top-2 sm:left-4 sm:top-4">
              <Segmented small label="Staging" items={part.variants} value={variant} onChange={setVariant} />
            </div>
          )}

          <div className={`flex flex-1 flex-col items-center ${part.centered ? 'justify-center' : ''}`}>
            <Demo view={view} nonce={nonce} auto={auto} variant={variant} frozen={frozen} />
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              className="kit-chip"
              onClick={() => {
                setView('play');
                setFrozen(false);
                setNonce((value) => value + 1);
              }}
            >
              <RotateCcw aria-hidden />
              Replay
            </button>
            <span className="mx-1 h-4 w-px bg-hair" aria-hidden />
            {part.states.map((item) => (
              <button
                key={item.id}
                type="button"
                data-state-id={item.id}
                aria-pressed={view === item.id}
                onClick={() => {
                  setView(item.id);
                  setFrozen(false);
                }}
                className={`h-8 rounded-field px-3 text-detail font-medium transition-colors ${
                  view === item.id ? 'bg-chip-on text-ink' : 'text-soft hover:bg-chip hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : tab === INSTALL ? (
        <div id={panel} role="tabpanel" aria-labelledby={tabId(panel, tab)} className="mt-4">
          <CodeLine line={install} label="Install command" />
          <p className="mt-4 text-pretty text-sm leading-6 text-soft">
            Run it in your project’s folder. It saves{' '}
            {given ? (
              <>
                {/* A file name breaks at its hyphen otherwise, on a phone. */}
                <span className="whitespace-nowrap">
                  <Mono>{given.file}.tsx</Mono>
                </span>{' '}
                and{' '}
                <span className="whitespace-nowrap">
                  <Mono>{given.file}.css</Mono>
                </span>
              </>
            ) : (
              'the part'
            )}{' '}
            in <Mono>{INSTALL_FOLDER}</Mono>, with the three shared files: <Mono>kit.css</Mono>, <Mono>ui.tsx</Mono> and{' '}
            <Mono>icons.tsx</Mono>.{given && ' Then import the part from there:'}
          </p>
          {given && <CodeLine line={given.line} runs={given.runs} label="Import line" className="mt-4" />}
          {copy.setup && (
            <p className="mt-4 text-pretty text-sm leading-6 text-soft">
              The prop <Mono>{copy.setup.line}</Mono> {copy.setup.does}
            </p>
          )}
          <p className="mt-4 text-sm leading-6 text-soft">
            <SiteLink href="/installation/" className={TEXT_LINK}>
              How installing works
            </SiteLink>
          </p>
        </div>
      ) : (
        <div
          id={panel}
          role="tabpanel"
          aria-labelledby={tabId(panel, tab)}
          className="relative mt-4 rounded-card bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] has-[pre:focus-visible]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03),0_0_0_2px_var(--kit-focus)]"
        >
          <div className="absolute right-4 top-4">
            <CopyButton text={code} label="Copy" />
          </div>
          {/* A stop for the keyboard, so the arrow keys can scroll a long file. Its ring is drawn round the whole box.
              Keyed on the tab, so each file opens at its first line. */}
          <pre
            key={tab}
            tabIndex={0}
            role="region"
            aria-label={runs ? `${tab} file` : tab}
            className="site-scroll code-block max-h-[580px] overflow-auto p-6 pr-28 outline-none"
          >
            <code>
              {runs
                ? runs.map(([kind, text], index) =>
                    kind ? (
                      <span key={index} className={kind}>
                        {text}
                      </span>
                    ) : (
                      text
                    ),
                  )
                : code}
            </code>
          </pre>
        </div>
      )}

      <div className="mt-10 grid gap-10 sm:grid-cols-2">
        <section>
          <h2 className="text-detail font-medium text-ink">Use when</h2>
          <p className="mt-2 text-sm leading-6 text-soft">{copy.useWhen}</p>
        </section>
        <section>
          <h2 className="text-detail font-medium text-ink">What it does</h2>
          <ul className="mt-2 space-y-3 text-sm leading-6 text-soft">
            {copy.does.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </div>

      {part.flow && (
        <section className="mt-12">
          <h2 className="text-detail font-medium text-ink">See it in a flow</h2>
          <p className="mt-2 text-sm leading-6 text-soft">The same part inside a whole app.</p>
          <div className="mt-4">
            <FlowCard slug={part.flow} />
          </div>
        </section>
      )}
    </div>
  );
}
