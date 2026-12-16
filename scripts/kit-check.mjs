#!/usr/bin/env node
// Holds AGENTS.md's "Design values" rule: a size, line height, corner, timing or kit colour in a part, a flow or the
// site reads the kit's --kit-* values (src/parts/kit/kit.css), never a typed number. The values are learned from
// kit.css's first :root block, so the check follows the kit when a value changes. Node 22, no packages.
//
//   node scripts/kit-check.mjs               each problem by file and line, with its fix; exits 1 if there is one
//   node scripts/kit-check.mjs --report      the same list, always exits 0
//   node scripts/kit-check.mjs --json        { errors, toFix, warnings, exceptions, summary } for a script to read; exits
//                                            as the plain run does (add --report for 0)
//   node scripts/kit-check.mjs --root <dir>  another copy of the repo (default: the one this file sits in)
//
// What fails:
//   - A var(--kit-…) that names nothing, in any CSS, TS or TSX file under src.
//   - A kit value that is not a plain name, is declared twice, reads a value the kit does not have, reads itself in
//     a loop, or takes a piece's name.
//   - In every CSS file under src, outside @keyframes, reduced-motion blocks and [data-still] rules: font-size 11 to
//     15px, line-height 16 to 24px (unless the rule's height is the same: words centred in their own box), the
//     title's letter-spacing, a corner of 5 to 22px, a transition or animation length of 100 to 470ms, any
//     cubic-bezier(), and a monospace or serif font list.
//   - The same sizes, lines, corners and lengths held in a part's own variable that one of those properties reads.
//   - A colour, or a box shadow, written out that equals a kit one.
//   - The skeleton's line heights in ui.tsx, which must equal the kit's lines.
//   - In the site's TS and TSX (not the parts): Tailwind's arbitrary text-[size], leading-[…], rounded-[…],
//     tracking-[…], duration-[…] and ease-[…], a kit colour as text-[var(…)] or bg-[var(…)], and the focus ring
//     written out.
// What warns, until every place it names is fixed (WARNED, below; take a rule out of it and the rule fails):
//   - Text hidden for screen readers alone with no top or left: it stays where it was written and adds blank scroll
//     to the chat that holds it.
//   - A text field with no 16px rule for touch screens: an iPhone zooms the page when it is tapped.
// A demo file (a name with "demo" in it) only draws the site's stage, so its typed values are counted, not failed.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A typed value kept on purpose. Matched on file, property and whole value (spaces collapsed), and on the rule's
// selector when one is given. Each needs its reason, and an entry that silences nothing fails the check.
const KIT_EXCEPTIONS = [
  // Read again: one pass over every value, ending in the words' own colour. It marks a moment, not work under way.
  {
    file: 'src/parts/record-card/record-card.css',
    prop: 'background-clip',
    value: 'text',
    why: 'a single pass over values read again',
  },
  // A chat bubble's tail: three round corners and one tight one where it points at its speaker.
  {
    file: 'src/flows/hire/flow.css',
    prop: 'border-radius',
    value: '18px 18px 6px 18px',
    why: 'a chat bubble and its tail',
  },
  {
    file: 'src/flows/onboarding/flow.css',
    prop: 'border-radius',
    value: '18px 18px 6px 18px',
    why: 'a chat bubble and its tail',
  },
  {
    file: 'src/parts/edit-resend/edit-resend.css',
    prop: 'border-radius',
    value: '18px 18px 6px 18px',
    why: 'a chat bubble and its tail',
  },
  {
    file: 'src/parts/heard-right/heard-right.css',
    prop: 'border-radius',
    value: '18px 18px 6px 18px',
    why: 'a chat bubble and its tail',
  },
  {
    file: 'src/parts/reply-line/reply-line.css',
    prop: 'border-radius',
    value: '18px 18px 6px 18px',
    why: 'a chat bubble and its tail',
  },
  {
    file: 'src/parts/hand-over/hand-over.css',
    prop: 'border-radius',
    value: '16px 16px 6px 16px',
    why: 'a smaller chat bubble and its tail',
  },
  {
    file: 'src/parts/hand-over/hand-over.css',
    prop: 'border-radius',
    value: '6px 16px 16px 16px',
    why: "the agent's bubble, tail at the top left",
  },
  {
    file: 'src/parts/hand-over/hand-over.css',
    selector: '.ho-bubble + .ho-bubble',
    prop: 'border-radius',
    value: '16px',
    why: 'a second bubble in a row loses its tail',
  },
  // While a dial or fader is dragged, it catches up with the pointer this fast; CATCH_MS in the TSX waits the same.
  {
    file: 'src/parts/autonomy-dial/autonomy-dial.css',
    prop: 'transition',
    value: 'stroke-dasharray 110ms ease-out',
    why: 'catches up with the pointer; CATCH_MS',
  },
  {
    file: 'src/parts/autonomy-dial/autonomy-dial.css',
    prop: 'transition',
    value: 'transform 110ms ease-out',
    why: 'catches up with the pointer; CATCH_MS',
  },
  {
    file: 'src/parts/autonomy-dial/autonomy-dial.css',
    prop: 'transition',
    value: 'clip-path 110ms ease-out',
    why: 'catches up with the pointer; CATCH_MS',
  },
  {
    file: 'src/parts/confidence-fader/confidence-fader.css',
    prop: 'transition',
    value: 'transform 110ms ease-out',
    why: 'catches up with the pointer; CATCH_MS',
  },
  {
    file: 'src/parts/confidence-fader/confidence-fader.css',
    prop: 'transition',
    value: 'clip-path 110ms ease-out',
    why: 'catches up with the pointer; CATCH_MS',
  },
  // The kit's shake and its clear: a gesture, not a move from one place to another.
  {
    file: 'src/parts/kit/kit.css',
    prop: 'animation',
    value: 'kit-clear-out 400ms var(--kit-quint) both',
    why: 'a gesture with its own length',
  },
  {
    file: 'src/parts/kit/kit.css',
    prop: 'animation',
    value: 'kit-clear-in 400ms var(--kit-quint) both',
    why: 'a gesture with its own length',
  },
  {
    file: 'src/parts/kit/kit.css',
    prop: 'animation',
    value: 'kit-shake 400ms ease-in-out',
    why: 'a gesture with its own length',
  },
  // A part's own move, drawn for that move alone.
  {
    file: 'src/parts/agent-handoff/agent-handoff.css',
    prop: '--ah-travel',
    value: 'cubic-bezier(0.65, 0, 0.35, 1)',
    why: 'the card travels from one agent to the other',
  },
  {
    file: 'src/parts/autonomy-dial/autonomy-dial.css',
    prop: '--ad-move-ease',
    value: 'cubic-bezier(0.45, 0.05, 0.2, 1)',
    why: 'the dial swings to its first setting',
  },
  {
    file: 'src/parts/prompt-box/prompt-box.css',
    prop: '--pb-drop',
    value: 'cubic-bezier(0.45, 0.1, 0.1, 1)',
    why: 'a dropped file falls into the box',
  },
  {
    file: 'src/parts/critical-alert/critical-alert.css',
    prop: 'animation',
    value: 'al-halo 2000ms cubic-bezier(0.2, 0.6, 0.35, 1) 500ms infinite',
    why: "the alert's halo breathes",
  },
  {
    file: 'src/parts/gen-images/gen-images.css',
    prop: 'animation',
    value: 'gi-made-dots 1400ms cubic-bezier(0.55, 0, 0.3, 1) both',
    why: 'a picture resolves out of dots',
  },
  {
    file: 'src/parts/gen-images/gen-images.css',
    prop: 'animation',
    value: 'gi-made-top 1300ms cubic-bezier(0.45, 0.05, 0.35, 1) both',
    why: 'a picture draws from the top',
  },
  // A playhead that walks between ticks glides for exactly one tick of the demo's clock (TICK in demo.tsx).
  {
    file: 'src/parts/after-call/after-call.css',
    prop: 'transition',
    value: 'transform 250ms linear',
    why: 'one glide per TICK',
  },
];

// Kit value names with digits in them, from before a name had to be plain words. None so far.
const NAMES_WITH_DIGITS = [];
// The chip colour is older than the rule that keeps a value's name apart from a piece's.
const PIECE_NAMED_VALUES = ['--kit-chip'];

// What the kit's steps cover. A typed number outside its band is not the kit's to hold.
const TYPE_BAND = [11, 15];
const LINE_BAND = [16, 24];
const CORNER_BAND = [5, 22];
const TIME_BAND = [100, 470];

const KIT_FILE = 'src/parts/kit/kit.css';
const UI_FILE = 'src/parts/kit/ui.tsx';
const COLOUR_PROPS = [
  'color',
  'background',
  'background-color',
  'outline-color',
  'fill',
  'stroke',
  'caret-color',
  'text-decoration-color',
  'column-rule-color',
];

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const AS_JSON = args.includes('--json');
const REPORT = args.includes('--report');
const rootArg = opt('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
if (!rootArg || rootArg.startsWith('--')) {
  console.error('kit-check: --root needs a folder');
  process.exit(2);
}
const ROOT = path.resolve(rootArg);
if (!existsSync(path.join(ROOT, KIT_FILE))) {
  console.error(`kit-check: no ${KIT_FILE} in ${ROOT}`);
  process.exit(2);
}

// --- Reading CSS. Comments go, strings and brackets stay whole, and every node keeps the line it starts on.

const spaced = (text) => text.replace(/\s+/g, ' ').trim();

function atRule(body, line, children) {
  const [, name = '', prelude = ''] = body.match(/^@([\w-]+)\s*([\s\S]*)$/) ?? [];
  return { type: 'at', name: name.toLowerCase(), prelude: spaced(prelude), line, children };
}

function parseCss(text) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  let buf = '';
  let start = 0;
  let line = 1;
  let depth = 0;
  const flush = (end) => {
    const body = buf.trim();
    const at = start || line;
    buf = '';
    start = 0;
    const parent = stack[stack.length - 1];
    if (end === '{') {
      const node = body.startsWith('@')
        ? atRule(body, at, [])
        : { type: 'rule', selector: spaced(body), line: at, children: [] };
      parent.children.push(node);
      stack.push(node);
      return;
    }
    if (!body) return;
    if (body.startsWith('@')) {
      parent.children.push(atRule(body, at, null));
      return;
    }
    const colon = body.indexOf(':');
    if (colon < 1) return;
    const prop = body.slice(0, colon).trim();
    parent.children.push({
      type: 'decl',
      prop: prop.startsWith('--') ? prop : prop.toLowerCase(),
      value: body.slice(colon + 1).trim(),
      line: at,
    });
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      for (let j = i; j < stop; j++) if (text[j] === '\n') line++;
      buf += ' ';
      i = stop - 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== ch && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      if (!start) start = line;
      const quoted = text.slice(i, j + 1);
      buf += quoted;
      line += quoted.split('\n').length - 1;
      i = j;
      continue;
    }
    if (depth === 0 && (ch === '{' || ch === ';' || ch === '}')) {
      flush(ch);
      if (ch === '}' && stack.length > 1) stack.pop();
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (ch === '\n') line++;
    else if (!start && ch.trim()) start = line;
    buf += ch;
  }
  flush(';');
  return root;
}

// Every declaration with where it sits: its rule, its selector, and whether a keyframe, a reduced-motion block or a
// still rule holds it. A :not([data-still…]) is the moving state, so it does not make a rule still.
const NOT_GROUP = /:not\((?:[^()]|\([^()]*\))*\)/g;
function declarations(tree) {
  const found = [];
  const walk = (nodes, where) => {
    for (const node of nodes) {
      if (node.type === 'decl') found.push({ ...node, ...where, siblings: nodes });
      else if (node.type === 'rule') {
        walk(node.children, {
          ...where,
          rule: node,
          selector: where.keyframes ? `${where.selector} ${node.selector}` : node.selector,
          still: where.still || node.selector.replace(NOT_GROUP, '').includes('[data-still'),
        });
      } else if (node.type === 'at' && node.children) {
        walk(node.children, {
          ...where,
          selector: where.rule ? where.selector : spaced(`@${node.name} ${node.prelude}`),
          keyframes: where.keyframes || node.name.endsWith('keyframes'),
          reduced:
            where.reduced || (node.name === 'media' && /prefers-reduced-motion\s*:\s*reduce/i.test(node.prelude)),
          touch: where.touch || (node.name === 'media' && /pointer\s*:\s*coarse/i.test(node.prelude)),
        });
      }
    }
  };
  walk(tree.children, { rule: null, selector: '', still: false, keyframes: false, reduced: false, touch: false });
  return found;
}

// Splits a value at a separator that stands outside brackets and strings.
function splitTop(value, isSeparator) {
  const parts = [];
  let depth = 0;
  let quote = '';
  let part = '';
  for (const ch of value) {
    if (quote) {
      part += ch;
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && isSeparator(ch)) {
      if (part.trim()) parts.push(part.trim());
      part = '';
      continue;
    }
    part += ch;
  }
  if (part.trim()) parts.push(part.trim());
  return parts;
}
const layersOf = (value) => splitTop(value, (ch) => ch === ',');
const wordsOf = (value) => splitTop(value, (ch) => /\s/.test(ch));
const cornersOf = (value) => splitTop(value, (ch) => ch === '/' || /\s/.test(ch));

const PX = /^(-?\d*\.?\d+)px$/i;
const TIME = /^(-?\d*\.?\d+)(ms|s)$/i;
const pxOf = (text) => (PX.test(text) ? Number(text.match(PX)[1]) : null);
const msOf = (text) => {
  const found = text.match(TIME);
  if (!found) return null;
  return Number(found[1]) * (found[2].toLowerCase() === 's' ? 1000 : 1);
};
const bare = (value) => value.replace(/\s*!important\s*$/i, '').trim();
// A value as it is compared with a kit value: lower case, single spaces, ", " between arguments, 0.5 for .50.
const norm = (value) =>
  spaced(bare(value).toLowerCase())
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s*,\s*/g, ', ')
    .replace(/(?<![\w#.])\d*\.\d+/g, (number) => String(Number(number)));
const isColour = (value) =>
  /^(#[0-9a-f]{3,8}|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\()/i.test(value.trim());
const curveNumbers = (text) =>
  text
    .replace(/^cubic-bezier\(|\)$/gi, '')
    .split(',')
    .map((n) => Number(n.trim()));
const inBand = (n, [low, high]) => n !== null && n >= low && n <= high;

// --- The kit.

const files = readdirSync(path.join(ROOT, 'src'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .sort();
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const sheets = new Map(files.filter((file) => file.endsWith('.css')).map((file) => [file, parseCss(read(file))]));
const tsTexts = new Map(files.filter((file) => /\.tsx?$/.test(file)).map((file) => [file, read(file)]));
const isDemo = (file) => path.basename(file).includes('demo');
/** Rules newer than the code they read: said on every run, failing nothing yet. */
const WARNED = ['hidden-text', 'touch-field'];

const kitTree = sheets.get(KIT_FILE);
const firstRoot = (function find(nodes) {
  for (const node of nodes) {
    if (node.type === 'rule' && node.selector === ':root') return node;
    const inner = node.type === 'at' && node.children ? find(node.children) : null;
    if (inner) return inner;
  }
  return null;
})(kitTree.children);
const tokenDecls = (firstRoot?.children ?? []).filter((node) => node.type === 'decl' && node.prop.startsWith('--'));
const tokens = new Map(tokenDecls.map((decl) => [decl.prop, spaced(decl.value)]));
const registered = new Map(
  kitTree.children
    .filter((node) => node.type === 'at' && node.name === 'property' && node.children)
    .map((node) => [
      node.prelude,
      spaced(node.children.find((decl) => decl.type === 'decl' && decl.prop === 'initial-value')?.value ?? ''),
    ]),
);
const pieces = [...read(KIT_FILE).matchAll(/^\/\* @kit ([a-z-]+) \*\/$/gm)].map(([, name]) => name);

// The kit's steps: each number with every value name that holds it.
function stepsOf(entries) {
  const byNumber = new Map();
  for (const { name, n } of entries) byNumber.set(n, [...(byNumber.get(n) ?? []), name]);
  return [...byNumber].map(([n, names]) => ({ n, names })).sort((a, b) => a.n - b.n);
}
const kitList = [...tokens].map(([name, value]) => ({ name, value }));
const pxSteps = (prefix) =>
  stepsOf(
    kitList
      .filter(({ name, value }) => name.startsWith(prefix) && pxOf(value) !== null)
      .map(({ name, value }) => ({ name, n: pxOf(value) })),
  );
const TYPE_STEPS = pxSteps('--kit-type-');
const LINE_STEPS = pxSteps('--kit-line-');
const CORNER_STEPS = pxSteps('--kit-radius-');
// A press value that shares a length with another value is named second: a length is picked for what it moves.
const TIME_STEPS = stepsOf(
  kitList
    .filter(({ value }) => msOf(value) !== null)
    .sort((a, b) => a.name.startsWith('--kit-press-') - b.name.startsWith('--kit-press-'))
    .map(({ name, value }) => ({ name, n: msOf(value) })),
).filter(({ n }) => inBand(n, TIME_BAND));
const byValue = (entries) => {
  const map = new Map();
  for (const { name, value } of entries) map.set(norm(value), [...(map.get(norm(value)) ?? []), name]);
  return map;
};
const TRACKS = byValue(kitList.filter(({ name }) => name.startsWith('--kit-track-')));
const SHADOWS = byValue(kitList.filter(({ name }) => name.startsWith('--kit-shadow-')));
const COLOURS = byValue(kitList.filter(({ name, value }) => !name.startsWith('--kit-shadow-') && isColour(value)));
const CURVES = kitList
  .filter(({ value }) => /^cubic-bezier\(/i.test(value))
  .map(({ name, value }) => ({ name, numbers: curveNumbers(value) }));
const kitCurve = (numbers) =>
  CURVES.filter((curve) => curve.numbers.every((n, i) => n === numbers[i])).map(({ name }) => name);
const lastFont = (value) =>
  (layersOf(value).at(-1) ?? '')
    .replace(/^['"]|['"]$/g, '')
    .trim()
    .toLowerCase();
const MONO = kitList.filter(({ value }) => /monospace/i.test(value)).map(({ name }) => name);
const SERIF = kitList.filter(({ value }) => lastFont(value) === 'serif').map(({ name }) => name);

// A var(--kit-…) resolves when kit.css declares or registers the name, or a TS file sets it inline as a string.
const known = new Set([...tokens.keys(), ...registered.keys()]);
for (const decl of declarations(kitTree)) if (decl.prop.startsWith('--kit-')) known.add(decl.prop);
for (const text of tsTexts.values())
  for (const [, , name] of text.matchAll(/(['"`])(--kit-[\w-]+)\1/g)) known.add(name);

// --- Fixes, in words.

const readsOf = (names) =>
  names.length === 1 ? `var(${names[0]})` : `${names.map((name) => `var(${name})`).join(' or ')}, by role`;
const listSteps = (steps) => (steps.length ? steps.map(({ n }) => n).join(', ') : 'none yet');
const tokenNames = (step) => step.names.join(' / ');
function nearest(n, steps, label = tokenNames) {
  if (!steps.length) return '';
  const gap = Math.min(...steps.map((step) => Math.abs(step.n - n)));
  const closest = steps.filter((step) => Math.abs(step.n - n) === gap);
  return `; nearest ${closest.map((step) => `${step.n} (${label(step)})`).join(' or ')}`;
}
// One typed number against a scale: the value that holds it, or the steps nearest it.
function onScale(text, n, steps) {
  const exact = steps.find((step) => step.n === n);
  return exact ? `${text} → ${readsOf(exact.names)}` : `${text} is off the scale${nearest(n, steps)}`;
}
// "prop: value" and what to change. A value with one number reads as one sentence; a longer one lists each number
// that needs a change, and the scale once.
function fixFor(prop, value, parts, scale) {
  const unique = [...new Set(parts)];
  const off = unique.some((part) => part.includes(' is off the scale'));
  const whole = spaced(bare(value));
  if (unique.length === 1 && unique[0].startsWith(`${whole} `))
    return `${prop}: ${unique[0].replace(' is off the scale', ` is off the scale (${scale})`)}`;
  return `${prop}: ${whole} · ${unique.join(' · ')}${off ? ` (${scale})` : ''}`;
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}
// A guess is a name a typo or two away whose first word starts with the same letter: --kit-txet finds --kit-text.
function unknownVar(name) {
  const first = name.split('-')[3];
  const guess = [...known]
    .map((other) => ({ other, distance: levenshtein(name, other) }))
    .filter(({ other, distance }) => distance <= 2 && other.split('-')[3]?.[0] === first?.[0])
    .sort((a, b) => a.distance - b.distance)[0];
  return `var(${name}) names no kit value${guess ? `; did you mean ${guess.other}?` : ''}`;
}

// --- The CSS checks.

const problems = [];
const add = (finding) => problems.push({ selector: '', ...finding, value: spaced(finding.value) });
// A name built in a template, like var(--kit-radius-${token}), is only whole when it runs, so it goes unchecked.
const KIT_VAR = /var\(\s*(--kit-[\w-]+)(?![\w-]|\$\{)/g;

// What a var() or calc() in a transition holds: a length, a curve, or something this file cannot tell.
function kindOf(value, vars, seen = new Set()) {
  const text = value.trim();
  if (TIME.test(text)) return 'time';
  if (/^(cubic-bezier|steps|linear)\(/i.test(text) || /^(ease(-in|-out|-in-out)?|linear|step-(start|end))$/i.test(text))
    return 'curve';
  const call = text.match(/^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/);
  if (call) {
    const [, name, fallback] = call;
    if (seen.has(name)) return 'unknown';
    seen.add(name);
    const values = [tokens.get(name), registered.get(name), ...(vars.get(name) ?? [])].filter(Boolean);
    for (const each of values) {
      const kind = kindOf(each, vars, seen);
      if (kind !== 'unknown') return kind;
    }
    return fallback ? kindOf(fallback, vars, seen) : 'unknown';
  }
  if (/^calc\(/i.test(text)) {
    if (/\d(ms|s)\b/i.test(text)) return 'time';
    for (const [, name] of text.matchAll(/var\(\s*(--[\w-]+)/g))
      if (kindOf(`var(${name})`, vars, seen) === 'time') return 'time';
  }
  return 'unknown';
}

// The length of each transition or animation layer: its first time (a second one is its delay). A var() that is not
// a curve, such as a length set from the part's script, takes the length's place.
function lengthsOf(prop, value, vars) {
  if (prop.endsWith('-duration')) return layersOf(value);
  const lengths = [];
  for (const layer of layersOf(value)) {
    for (const word of wordsOf(layer)) {
      if (TIME.test(word)) {
        lengths.push(word);
        break;
      }
      if (/^(var|calc|min|max|clamp)\(/i.test(word) && kindOf(word, vars) !== 'curve') break;
    }
  }
  return lengths;
}

function checkSheet(file, tree) {
  const decls = declarations(tree);
  const vars = new Map();
  for (const { prop, value } of decls) if (prop.startsWith('--')) vars.set(prop, [...(vars.get(prop) ?? []), value]);
  const readersOf = new Map();
  for (const { prop, value } of decls)
    for (const [, name] of value.matchAll(/var\(\s*(--[\w-]+)/g))
      readersOf.set(name, new Set([...(readersOf.get(name) ?? []), prop]));
  for (const decl of decls) {
    const { prop, value, line, selector } = decl;
    const at = { file, line, selector, prop, value };
    // The kit's first :root is where the values are typed.
    if (file === KIT_FILE && decl.rule === firstRoot) continue;
    for (const [, name] of value.matchAll(KIT_VAR))
      if (!known.has(name)) add({ ...at, rule: 'unresolved-var', fix: unknownVar(name) });
    const plain = bare(value);

    const colour = COLOURS.get(norm(plain));
    if (colour && (prop.startsWith('--') || /^border(-[a-z]+)*-color$/.test(prop) || COLOUR_PROPS.includes(prop))) {
      const fix = colour.length === 1 ? ` → ${readsOf(colour)}` : ': use the one whose role fits';
      add({ ...at, rule: 'colour-copy', fix: `${prop}: ${spaced(plain)} copies ${colour.join(' / ')}${fix}` });
    }
    const shadow = SHADOWS.get(norm(plain));
    if (shadow && (prop === 'box-shadow' || prop.startsWith('--'))) {
      const fix = shadow.length === 1 ? ` → ${readsOf(shadow)}` : ': use the one whose role fits';
      add({ ...at, rule: 'shadow-copy', fix: `${prop} copies ${shadow.join(' / ')}${fix}` });
    }

    if (decl.keyframes || decl.reduced || decl.still) continue;

    // Words cut out of a moving band of light are the kit's shimmer.
    if (file !== KIT_FILE && prop === 'background-clip' && plain === 'text')
      add({ ...at, rule: 'shimmer-copy', fix: "working words are the kit's <Shimmer>, not a band of their own" });

    // A part's own variable is a hook a reader overrides, so it reads the kit too wherever a size or timing reads it.
    if (prop.startsWith('--') && !prop.startsWith('--kit-')) {
      const readers = [...(readersOf.get(prop) ?? [])];
      const px = pxOf(plain);
      const reads = (pattern) => readers.some((reader) => pattern.test(reader));
      if (reads(/^font-size$/) && inBand(px, TYPE_BAND))
        add({
          ...at,
          rule: 'type-size',
          fix: fixFor(prop, plain, [onScale(plain, px, TYPE_STEPS)], `type steps ${listSteps(TYPE_STEPS)}`),
        });
      if (reads(/^line-height$/) && inBand(px, LINE_BAND))
        add({
          ...at,
          rule: 'line-height',
          fix: fixFor(prop, plain, [onScale(plain, px, LINE_STEPS)], `line steps ${listSteps(LINE_STEPS)}`),
        });
      if (reads(/^border(-[a-z]+)*-radius$/) && inBand(px, CORNER_BAND))
        add({
          ...at,
          rule: 'radius',
          fix: fixFor(prop, plain, [onScale(plain, px, CORNER_STEPS)], `corner steps ${listSteps(CORNER_STEPS)}`),
        });
      if (reads(/^(transition|animation)/) && TIME.test(plain) && inBand(msOf(plain), TIME_BAND))
        add({
          ...at,
          rule: 'duration',
          fix: fixFor(prop, plain, [onScale(plain, msOf(plain), TIME_STEPS)], `timing steps ${listSteps(TIME_STEPS)}`),
        });
    }

    if (prop === 'font-size' && inBand(pxOf(plain), TYPE_BAND)) {
      const parts = [onScale(plain, pxOf(plain), TYPE_STEPS)];
      add({ ...at, rule: 'type-size', fix: fixFor(prop, plain, parts, `type steps ${listSteps(TYPE_STEPS)}`) });
    }
    if (prop === 'line-height' && inBand(pxOf(plain), LINE_BAND)) {
      const ownBox = decl.siblings.some(
        (other) =>
          other.type === 'decl' && ['height', 'min-height'].includes(other.prop) && bare(other.value) === plain,
      );
      const parts = [onScale(plain, pxOf(plain), LINE_STEPS)];
      if (!ownBox)
        add({ ...at, rule: 'line-height', fix: fixFor(prop, plain, parts, `line steps ${listSteps(LINE_STEPS)}`) });
    }
    if (prop === 'letter-spacing' && TRACKS.has(norm(plain)))
      add({ ...at, rule: 'track', fix: `${prop}: ${plain} → ${readsOf(TRACKS.get(norm(plain)))}` });
    if (/^border(-[a-z]+)*-radius$/.test(prop)) {
      const parts = cornersOf(plain)
        .filter((corner) => inBand(pxOf(corner), CORNER_BAND))
        .map((corner) => onScale(corner, pxOf(corner), CORNER_STEPS));
      if (parts.length)
        add({ ...at, rule: 'radius', fix: fixFor(prop, plain, parts, `corner steps ${listSteps(CORNER_STEPS)}`) });
    }
    if (/^(transition|animation)(-duration)?$/.test(prop)) {
      const parts = lengthsOf(prop, plain, vars)
        .filter((length) => inBand(msOf(length), TIME_BAND))
        .map((length) => onScale(length, msOf(length), TIME_STEPS));
      if (parts.length)
        add({ ...at, rule: 'duration', fix: fixFor(prop, plain, parts, `timing steps ${listSteps(TIME_STEPS)}`) });
    }
    const curves = plain.match(/cubic-bezier\([^)]*\)/gi);
    if (curves) {
      const parts = curves.map((curve) => {
        const same = kitCurve(curveNumbers(curve));
        const written = curve.replace(/\s*,\s*/g, ', ');
        return same.length ? `${written} → ${readsOf(same)}` : `${written} is not a kit curve`;
      });
      const names = CURVES.map(({ name }) => name.replace('--kit-', '')).join(', ') || 'none yet';
      const fix = fixFor(prop, plain, parts, '');
      add({ ...at, rule: 'curve', fix: fix.includes('is not a kit curve') ? `${fix} (kit curves: ${names})` : fix });
    }
    if (prop === 'font-family' || prop.startsWith('--')) {
      // One var() is fine, fallback and all: the list is typed only when it stands outside a var().
      const typed = layersOf(plain).filter((layer) => !/^var\(/i.test(layer));
      const mono = typed.some((layer) => /monospace/i.test(layer));
      const serif = !mono && typed.length > 0 && lastFont(plain) === 'serif';
      if (mono || serif) {
        const names = mono ? MONO : SERIF;
        const fix = names.length ? readsOf(names) : `a kit ${mono ? 'mono' : 'serif'} stack (none yet)`;
        add({ ...at, rule: 'font-stack', fix: `${prop}: ${spaced(plain)} → ${fix}` });
      }
    }
  }
}

for (const [file, tree] of sheets) checkSheet(file, tree);

// --- The kit's own values.

{
  const firstLine = new Map();
  const reads = new Map();
  for (const { prop: name, value, line } of tokenDecls) {
    const at = { file: KIT_FILE, line, selector: ':root', prop: name, value };
    if (!/^--kit-[a-z-]+$/.test(name) && !NAMES_WITH_DIGITS.includes(name))
      add({
        ...at,
        rule: 'token-name',
        fix: `${name} is not a plain kit name: --kit- then lower-case words and hyphens`,
      });
    if (firstLine.has(name))
      add({
        ...at,
        rule: 'token-twice',
        fix: `${name} is declared again (first on line ${firstLine.get(name)}): keep one`,
      });
    else firstLine.set(name, line);
    const piece = name.replace(/^--kit-/, '');
    if (pieces.includes(piece) && !PIECE_NAMED_VALUES.includes(name))
      add({
        ...at,
        rule: 'token-piece',
        fix: `${name} has the name of the kit's ${piece} piece: name it for its role`,
      });
    // The Code tab copies a value with the values it reads, from the first :root and the @property rules only.
    const inner = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, other]) => other);
    reads.set(name, inner);
    for (const other of inner)
      if (!tokens.has(other) && !registered.has(other))
        add({ ...at, rule: 'token-var', fix: `${name} reads var(${other}), which is not a kit value or an @property` });
  }
  const looped = new Set();
  const trail = [];
  const visit = (name) => {
    if (trail.includes(name)) {
      const loop = [...trail.slice(trail.indexOf(name)), name];
      if (loop.some((each) => looped.has(each))) return;
      const first = tokenDecls.find((decl) => decl.prop === loop[0]);
      add({
        file: KIT_FILE,
        line: first.line,
        selector: ':root',
        prop: first.prop,
        value: first.value,
        rule: 'token-loop',
        fix: `${loop.join(' → ')} reads itself in a loop`,
      });
      for (const each of loop) looped.add(each);
      return;
    }
    trail.push(name);
    for (const next of reads.get(name) ?? []) visit(next);
    trail.pop();
  };
  for (const name of reads.keys()) visit(name);
}

// --- The skeleton draws a bone in a box as tall as the line it stands for, so its numbers are the kit's lines.

if (tsTexts.has(UI_FILE)) {
  const text = tsTexts.get(UI_FILE);
  const block = text.match(/const SKELETON_LINES\s*=\s*\{[\s\S]*?\n\}/);
  const lineAt = (index) => text.slice(0, index).split('\n').length;
  const at = { file: UI_FILE, selector: 'SKELETON_LINES', rule: 'skeleton-lines' };
  if (!block)
    add({ ...at, line: 1, prop: '', value: '', fix: 'SKELETON_LINES is not in ui.tsx, so its lines go unread' });
  else {
    for (const [kind, token] of [
      ['title', '--kit-line-title'],
      ['row', '--kit-line-row'],
      ['detail', '--kit-line-detail'],
      ['note', '--kit-line-detail'],
    ]) {
      const entry = block[0].match(new RegExp(`\\b${kind}:\\s*\\{[^}]*?\\bline:\\s*(\\d*\\.?\\d+)`));
      const where = {
        ...at,
        line: lineAt(block.index + (entry?.index ?? 0)),
        prop: `${kind}.line`,
        value: entry?.[1] ?? '',
      };
      const want = tokens.has(token) ? pxOf(tokens.get(token)) : null;
      if (!entry) add({ ...where, fix: `SKELETON_LINES.${kind} has no line; it should be ${token}` });
      else if (want === null) add({ ...where, fix: `${token} is not a px value in kit.css's first :root` });
      else if (Number(entry[1]) !== want)
        add({ ...where, fix: `SKELETON_LINES.${kind}.line is ${entry[1]} but ${token} is ${want}: make them equal` });
    }
  }
}

// --- A JS timer that waits for a CSS move, or plays one, holds the same length as the kit value the CSS reads.
// `is` sums terms; a term is a number of ms, a kit timing, or `N * --kit-…`. A glide's curve is the kit's too.

const JS_TWINS = [
  { file: 'src/parts/agent-handoff/agent-handoff.tsx', name: 'LEAVE_MS', is: '--kit-quick' },
  { file: 'src/parts/checklist-review/checklist-review.tsx', name: 'FIT_MS', is: '--kit-change' },
  { file: 'src/parts/review-coverage/review-coverage.tsx', name: 'FIT_MS', is: '--kit-change' },
  { file: 'src/parts/review-coverage/review-coverage.tsx', name: 'LEAVE_MS', is: '--kit-fade' },
  { file: 'src/parts/review-coverage/review-coverage.tsx', name: 'SETTLE_MS', is: '--kit-arrive' },
  { file: 'src/parts/review-findings/review-findings.tsx', name: 'FIT_MS', is: '--kit-change' },
  { file: 'src/parts/connect-sources/connect-sources.tsx', name: 'NUDGE_STEP', is: '2 * --kit-stagger' },
  { file: 'src/parts/found-for-you/found-for-you.tsx', name: 'ROOM_GLIDE', is: '--kit-arrive', curve: '--kit-drawer' },
  { file: 'src/parts/data-table/data-table.tsx', name: 'LEAVE_MS', is: '--kit-change' },
  { file: 'src/parts/data-table/data-table.tsx', name: 'BAR_EXIT_MS', is: '--kit-quick' },
  { file: 'src/parts/data-table/data-table.tsx', name: 'PANEL_EXIT_MS', is: '--kit-quick' },
  { file: 'src/parts/data-table/data-table.tsx', name: 'MENU_EXIT_MS', is: '--kit-hover' },
  { file: 'src/parts/data-table/data-table.tsx', name: 'GLIDE', is: '--kit-quick', curve: '--kit-quint' },
  { file: 'src/parts/kit/ui.tsx', name: 'SORT_GLIDE', is: '--kit-quick', curve: '--kit-quint' },
  { file: 'src/parts/kit/ui.tsx', name: 'TOAST_LEAVE', is: '--kit-quick' },
  { file: 'src/parts/kit/ui.tsx', name: 'FINISHED_FOLD', is: '--kit-change' },
  { file: 'src/parts/kit/ui.tsx', name: 'LOADER_LEAVE', is: '--kit-change' },
  { file: 'src/parts/kit/ui.tsx', name: 'GLOW_LEAVE', is: '--kit-change' },
  { file: 'src/parts/pick-time/pick-time.tsx', name: 'LEAVE_MS', is: '--kit-fade' },
  { file: 'src/parts/run-steps/run-steps.tsx', name: 'FOLD_MS', is: '--kit-change' },
  { file: 'src/parts/what-changed/what-changed.tsx', name: 'HIDE_MS', is: '--kit-quick' },
  { file: 'src/parts/side-panel/demo.tsx', name: 'OPEN_AFTER', is: '--kit-arrive' },
  { file: 'src/parts/dry-run/demo.tsx', name: 'STEP_EVERY', is: '--kit-quick' },
  { file: 'src/parts/autonomy-dial/autonomy-dial.tsx', name: 'HIDE_MS', is: '--kit-hover' },
  { file: 'src/parts/heard-right/heard-right.tsx', name: 'LEAVE_MS', is: '--kit-hover' },
  { file: 'src/parts/plan/plan.tsx', name: 'DWELL', is: '--kit-change' },
  { file: 'src/parts/plan/plan.tsx', name: 'FADE', is: '--kit-hover' },
  { file: 'src/parts/draft-send/draft-send.tsx', name: 'TURN_MS', is: '--kit-arrive' },
  { file: 'src/parts/draft-send/draft-send.tsx', name: 'GLIDE_MS', is: '--kit-change' },
  { file: 'src/parts/order-summary/order-summary.tsx', name: 'FOLD_MS', is: '--kit-change' },
  { file: 'src/parts/edit-resend/edit-resend.tsx', name: 'LEAVE_MS', is: '150 + --kit-change' },
  { file: 'src/parts/memory-notice/memory-notice.tsx', name: 'LEAVE_MS', is: '--kit-hover' },
  { file: 'src/parts/prompt-box/prompt-box.tsx', name: 'LEAVE_MS', is: '--kit-quick' },
  { file: 'src/parts/after-call/after-call.tsx', name: 'SETTLE_MS', is: '380 + --kit-fade' },
  { file: 'src/flows/hire/flow.tsx', name: 'LEAVE_MS', is: '--kit-fade' },
  { file: 'src/flows/onboarding/flow.tsx', name: 'LEAVE_MS', is: '--kit-fade' },
  { file: 'src/site/film.tsx', name: 'LEAVE_MS', is: '--kit-fade' },
  { file: 'src/site/side-panel.tsx', name: 'LEAVE_MS', is: '--kit-quick' },
  { file: 'src/shots/stage.tsx', name: 'FADE_MS', is: '--kit-change' },
];

const twinLength = (expression) =>
  expression.split('+').reduce((sum, term) => {
    const length = term.split('*').reduce((product, factor) => {
      const word = factor.trim();
      const value = word.startsWith('--') ? msOf(tokens.get(word) ?? '') : Number(word);
      return product === null || value === null || Number.isNaN(value) ? null : product * value;
    }, 1);
    return sum === null || length === null ? null : sum + length;
  }, 0);

for (const twin of JS_TWINS) {
  const at = { file: twin.file, selector: twin.name, rule: 'js-twin', prop: twin.name };
  const text = tsTexts.get(twin.file);
  const found = text?.match(
    new RegExp(
      `const ${twin.name}\\s*=\\s*(?:(\\d*\\.?\\d+)|\\{\\s*duration:\\s*(\\d*\\.?\\d+),\\s*easing:\\s*'([^']*)')`,
    ),
  );
  const line = found ? text.slice(0, found.index).split('\n').length : 1;
  const want = twinLength(twin.is);
  if (!found) {
    add({ ...at, line, value: '', fix: `${twin.name} is not a number in ${twin.file}; JS_TWINS names it` });
    continue;
  }
  const have = Number(found[1] ?? found[2]);
  if (want === null) add({ ...at, line, value: String(have), fix: `${twin.is} names a timing kit.css does not hold` });
  else if (have !== want)
    add({ ...at, line, value: String(have), fix: `${twin.name} is ${have} but its CSS runs ${twin.is} = ${want}ms` });
  if (twin.curve && found[3] !== undefined && spaced(found[3]) !== tokens.get(twin.curve))
    add({
      ...at,
      line,
      value: found[3],
      fix: `${twin.name}'s easing should be ${twin.curve}: ${tokens.get(twin.curve)}`,
    });
}

// --- TS and TSX: every var(--kit-…) resolves, and the site writes no Tailwind value the kit holds.

const FOCUS_RING = `0_0_0_2px_${(tokens.get('--kit-focus') ?? '').replace(/\s+/g, '')}`;
const SITE_CLASS =
  /(?<![\w-])(text|leading|rounded(?:-(?:tl|tr|br|bl|ss|se|es|ee|t|r|b|l|s|e))?|tracking|duration|ease|bg|shadow)-\[([^\]\s'"`]+)\]/g;
const KIT_COLOUR_CLASS = /^(?:color:)?var\((--kit-[\w-]+)\)$/;
const LENGTH = /^(?:length:)?(?:-?\d*\.?\d+[a-z%]*|(?:calc|clamp|min|max)\(.*\))$/i;
// A colour class is named only when tailwind.config.ts reads that kit value through kit('…').
const THEME_FILE = path.join(ROOT, 'tailwind.config.ts');
const themeText = existsSync(THEME_FILE) ? readFileSync(THEME_FILE, 'utf8') : '';
const THEME_KEYS = new Map(
  [...themeText.matchAll(/['"]?([\w-]+)['"]?\s*:\s*kit\(\s*['"]([\w-]+)['"]\s*\)/g)].map(([, key, name]) => [
    `--kit-${name}`,
    key,
  ]),
);

function siteClassFix(kind, content) {
  const utility = `${kind}-[${content}]`;
  const colour = content.match(KIT_COLOUR_CLASS);
  if (colour)
    return THEME_KEYS.has(colour[1])
      ? `${utility} → ${kind}-${THEME_KEYS.get(colour[1])}`
      : `${utility}: no theme colour reads ${colour[1]} yet; add one in tailwind.config.ts under a name it does not use`;
  if (kind === 'shadow') return `${utility} → a theme ring that reads --kit-focus`;
  const classes = (names, prefix) => names.map((name) => `${kind}-${name.replace(prefix, '')}`).join(' or ');
  const scaled = (steps, n, band, prefix, scale) => {
    const exact = steps.find((step) => step.n === n);
    if (exact) return `${utility} → ${classes(exact.names, prefix)}`;
    if (!inBand(n, band)) return `${utility} has no kit step (${scale} ${listSteps(steps)}): name it in the theme`;
    return `${utility} is off the scale (${scale} ${listSteps(steps)})${nearest(n, steps, (step) => classes(step.names, prefix))}`;
  };
  if (kind === 'text') return scaled(TYPE_STEPS, pxOf(content), TYPE_BAND, '--kit-type-', 'type steps');
  if (kind === 'leading') return scaled(LINE_STEPS, pxOf(content), LINE_BAND, '--kit-line-', 'line steps');
  if (kind === 'duration') return scaled(TIME_STEPS, msOf(content), TIME_BAND, '--kit-', 'timing steps');
  if (kind.startsWith('rounded'))
    return scaled(CORNER_STEPS, pxOf(content), CORNER_BAND, '--kit-radius-', 'corner steps');
  if (kind === 'tracking') {
    const names = TRACKS.get(norm(content));
    return names
      ? `${utility} → ${classes(names, '--kit-track-')}`
      : `${utility} has no kit step (tracking ${[...TRACKS.keys()].join(', ') || 'none yet'}): name it in the theme`;
  }
  const same = kitCurve(curveNumbers(content.replace(/_/g, '')));
  return same.length
    ? `${utility} → ${classes(same, '--kit-')}`
    : `${utility} is not a kit curve: name it in the theme`;
}

for (const [file, text] of tsTexts) {
  const site = !file.startsWith('src/parts/');
  text.split('\n').forEach((source, index) => {
    const line = index + 1;
    for (const [, name] of source.matchAll(KIT_VAR))
      if (!known.has(name))
        add({ file, line, prop: 'var', value: name, rule: 'unresolved-var', fix: unknownVar(name) });
    if (!site) return;
    for (const [, kind, content] of source.matchAll(SITE_CLASS)) {
      const colour = KIT_COLOUR_CLASS.test(content);
      const typed =
        kind === 'text'
          ? colour || LENGTH.test(content)
          : kind === 'bg'
            ? colour
            : kind === 'shadow'
              ? content === FOCUS_RING
              : true;
      if (typed) {
        const value = `${kind}-[${content}]`;
        add({ file, line, prop: 'class', value, rule: 'site-class', fix: siteClassFix(kind, content) });
      }
    }
  });
}

// --- Text hidden for screen readers, and text fields on a touch screen.

const PLACED = /^(top|bottom|left|right|inset(-.+)?)$/;
// The thing a selector draws, whatever state it is in: a place given to .skip holds for .skip:not(:focus) too.
const thing = (selector) => spaced(selector.replace(NOT_GROUP, '').replace(/\[[^\]]*\]|:[\w-]+/g, ''));
for (const [file, tree] of sheets) {
  const all = declarations(tree);
  const placed = new Set(all.filter(({ prop }) => PLACED.test(prop)).map(({ selector }) => thing(selector)));
  for (const { prop, value, line, selector } of all) {
    if (prop !== 'clip-path' || spaced(value) !== 'inset(50%)' || placed.has(thing(selector))) continue;
    const fix = 'hidden text with no place of its own can add blank scroll: give it top: 0 and left: 0';
    add({ file, line, selector, prop, value: spaced(value), rule: 'hidden-text', fix });
  }
}

const NOT_TYPED_IN = /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/;
// Each <input> and <textarea> in a file: its attributes, read up to the > that closes the tag.
function fieldsIn(text) {
  return [...text.matchAll(/<(input|textarea)\s/g)].map(({ 0: open, 1: tag, index }) => {
    let depth = 0;
    let end = index + open.length;
    for (; end < text.length && (depth || text[end] !== '>'); end++) {
      if (text[end] === '{') depth++;
      else if (text[end] === '}') depth--;
    }
    const attributes = text.slice(index, end);
    return {
      tag,
      line: text.slice(0, index).split('\n').length,
      type: attributes.match(/\stype="([^"]+)"/)?.[1] ?? 'text',
      classes:
        attributes
          .match(/\sclassName=(?:"([^"]*)"|\{([^}]*)\})/)
          ?.slice(1)
          .join(' ')
          .match(/[a-z][\w-]*/gi) ?? [],
    };
  });
}
const bigOnTouch = (value) => value === 'var(--kit-type-touch)' || pxOf(value) >= 16;
for (const [file, text] of tsTexts) {
  const fields = fieldsIn(text).filter(({ type }) => !NOT_TYPED_IN.test(type));
  if (!fields.length) continue;
  // A part's or a flow's own folder holds its CSS; the site's stands in src/app.
  const folder = /^src\/(parts|flows)\//.test(file) ? path.dirname(file) : 'src/app';
  const sizes = [...sheets]
    .filter(([sheet]) => path.dirname(sheet) === folder)
    .flatMap(([, tree]) => declarations(tree))
    .filter(({ prop }) => prop === 'font-size' || prop === 'font');
  for (const { tag, line, classes } of fields) {
    const names = new RegExp(`(^|[\\s>+~.])(${[tag, ...classes].join('|')})(?![\\w-])`);
    const own = sizes.filter(({ selector }) => names.test(selector) && !selector.includes('::'));
    const onTouch = sizes.filter(({ prop, value, touch }) => touch && prop === 'font-size' && bigOnTouch(value));
    const typed = own.filter(({ value }) => value !== 'inherit');
    // Big on touch by its own rule, big everywhere, or big on the box it takes its type from.
    if (onTouch.some((decl) => own.includes(decl))) continue;
    if (typed.length ? typed.every(({ value }) => bigOnTouch(value)) : onTouch.length) continue;
    const fix = 'a text field under 16px on touch: font-size: var(--kit-type-touch) under @media (pointer: coarse)';
    add({
      file,
      line,
      selector: classes[0] ? `.${classes[0]}` : tag,
      prop: 'font-size',
      value: tag,
      rule: 'touch-field',
      fix,
    });
  }
}

// --- Exceptions, then the list.

const silenced = KIT_EXCEPTIONS.map(() => 0);
const kept = problems.filter((problem) => {
  const at = KIT_EXCEPTIONS.findIndex(
    (entry) =>
      entry.file === problem.file &&
      entry.prop === problem.prop &&
      spaced(entry.value) === problem.value &&
      (entry.selector === undefined || spaced(entry.selector) === problem.selector),
  );
  if (at === -1) return true;
  silenced[at]++;
  return false;
});
KIT_EXCEPTIONS.forEach((entry, at) => {
  if (silenced[at]) return;
  kept.push({
    file: entry.file,
    line: 0,
    selector: entry.selector ?? '',
    prop: entry.prop,
    value: spaced(entry.value),
    rule: 'stale-exception',
    fix: `KIT_EXCEPTIONS (scripts/kit-check.mjs): ${entry.prop}: ${entry.value} silences nothing; take it out`,
  });
});

// A demo's typed sizes, corners, timings and colours are counted, not failed. A var() that names nothing fails
// anywhere.
const COUNTED_IN_DEMOS = [
  'type-size',
  'line-height',
  'track',
  'radius',
  'duration',
  'curve',
  'font-stack',
  'colour-copy',
  'shadow-copy',
];
const RULES = [
  'unresolved-var',
  'token-name',
  'token-twice',
  'token-var',
  'token-loop',
  'token-piece',
  ...COUNTED_IN_DEMOS,
  'skeleton-lines',
  'site-class',
  ...WARNED,
  'stale-exception',
];
const counted = (problem) => isDemo(problem.file) && COUNTED_IN_DEMOS.includes(problem.rule);
const byPlace = (a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line);
const warned = (problem) => WARNED.includes(problem.rule);
const errors = kept.filter((problem) => !counted(problem) && !warned(problem)).sort(byPlace);
const toFix = kept.filter(warned).sort(byPlace);
const demoProblems = kept.filter(counted).sort(byPlace);
const countRules = (list) =>
  Object.fromEntries(
    RULES.map((rule) => [rule, list.filter((problem) => problem.rule === rule).length]).filter(([, n]) => n),
  );
const saidCounts = (list) =>
  Object.entries(countRules(list))
    .map(([rule, n]) => `${rule} ${n}`)
    .join(', ');
const byFile = (list) => {
  const groups = new Map();
  for (const problem of list) groups.set(problem.file, [...(groups.get(problem.file) ?? []), problem]);
  return groups;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const shape = ({ file, line, selector, prop, value, rule, fix }) => ({ file, line, selector, prop, value, rule, fix });
const demos = [...byFile(demoProblems)];
const exceptions = KIT_EXCEPTIONS.map((entry, at) => ({ ...entry, silenced: silenced[at] }));

if (AS_JSON) {
  const warnings = demos.map(([file, items]) => ({
    file,
    count: items.length,
    rules: countRules(items),
    items: items.map(shape),
  }));
  const summary = { errors: countRules(errors), toFix: countRules(toFix), warnings: countRules(demoProblems) };
  console.log(
    JSON.stringify({ errors: errors.map(shape), toFix: toFix.map(shape), warnings, exceptions, summary }, null, 2),
  );
} else {
  const grouped = byFile(errors);
  for (const [file, items] of grouped) {
    console.log(file);
    for (const { line, selector, fix } of items)
      console.log(`  ${String(line).padStart(4)}  ${selector ? `${selector}  ` : ''}${fix}`);
    console.log('');
  }
  console.log(
    errors.length
      ? `kit-check: ${plural(errors.length, 'problem')} in ${plural(grouped.size, 'file')} (${saidCounts(errors)})`
      : 'kit-check: every value reads the kit',
  );
  for (const rule of WARNED) {
    const found = toFix.filter((problem) => problem.rule === rule);
    if (!found.length) continue;
    console.log(`To fix, not failing yet: ${rule} ${found.length}. ${found[0].fix}`);
    for (const [file, items] of byFile(found)) console.log(`  ${file}:${items.map(({ line }) => line).join(', ')}`);
  }
  if (demos.length) {
    console.log(`Demo files, counted and never failed: ${plural(demoProblems.length, 'typed value')}`);
    for (const [file, items] of demos) console.log(`  ${file}  ${items.length} (${saidCounts(items)})`);
  }
  if (exceptions.length) {
    console.log('KIT_EXCEPTIONS:');
    for (const { file, selector, prop, value, silenced: n } of exceptions)
      console.log(`  ${file}${selector ? ` ${selector}` : ''}  ${prop}: ${value}  silenced ${plural(n, 'problem')}`);
  }
}
// Not process.exit(): on macOS a pipe takes the output after console.log returns, so exiting at once cuts it short.
process.exitCode = errors.length && !REPORT ? 1 : 0;
