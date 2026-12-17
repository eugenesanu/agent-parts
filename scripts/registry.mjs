#!/usr/bin/env node
// Writes the files behind the one-line install: public/r/<slug>.json for every part, public/r/kit.json for the three
// files the parts share, and public/r/registry.json, the list of them all, in the shadcn registry format.
//
//   npx shadcn@latest add https://…/r/undo-window.json
//
// It runs before every build and every start of the dev server, from the list of parts in src/site/parts.tsx and their
// words in src/site/part-copy.ts, so the JSON always matches the code and a new part needs nothing written by hand.
// public/r is git-ignored.
// Node 22, no packages.
//
//   node scripts/registry.mjs                                    for the site's own address (SITE_URL)
//   REGISTRY_BASE_URL=http://localhost:4000 node scripts/registry.mjs   for a local or preview copy
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { LINT_DEBT } from './lint-debt.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'public/r');
const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json';
/** Where the files land in a project, under src/ when it has one. One folder, so a part finds the kit beside it. */
const FOLDER = 'components/agent-parts';
const KIT = 'kit';

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const problems = [];
/** Notes what is wrong and gives nothing back, so a part with a fault is left out and the run fails at the end. */
const fail = (problem) => void problems.push(problem);

const site = read('src/site/site.ts');
const constant = (name) => site.match(new RegExp(`export const ${name}(?::[^=]+)? = '([^']+)'`))?.[1];
const author = site.match(/AUTHOR = \{ name: '([^']+)', url: '([^']+)'/);
const SITE_URL = constant('SITE_URL');
if (!SITE_URL || !author) throw new Error('registry: src/site/site.ts no longer reads as SITE_URL and AUTHOR');
// A part names the kit by its full address, so the plain line works in a project that has never heard of this site.
const BASE = (process.env.REGISTRY_BASE_URL || SITE_URL).replace(/\/+$/, '');
const address = (name) => `${BASE}/r/${name}.json`;

// --- The parts, as src/site/parts.tsx lists them: the folder from each demo's import and the name from PARTS, and the
// one line about it from PART_COPY in src/site/part-copy.ts.

const list = read('src/site/parts.tsx');
const folders = new Map(
  [...list.matchAll(/loader\(\s*'([^']+)',\s*\(\)\s*=>\s*import\('@\/parts\/([^/']+)\/demo'\)/g)].map(
    ([, slug, folder]) => [slug, folder],
  ),
);

const LITERAL = /(['"])((?:\\.|(?!\1)[^\\])*)\1/;
const text = (source) => {
  const found = source?.match(LITERAL);
  return found ? found[2].replace(/\\(.)/g, (_, char) => (char === 'n' ? '\n' : char)) : undefined;
};
/** Each entry of a list like PARTS, by its slug: the text between its braces. */
const entriesOf = (source, name) =>
  [
    ...source
      .slice(source.indexOf(`export const ${name}`))
      .matchAll(/^ {2}(?:'([^']+)'|([\w$]+)): \{\n([\s\S]*?)^ {2}\},?$/gm),
  ].map(([, quoted, bare, body]) => [quoted ?? bare, body]);
const copy = new Map(entriesOf(read('src/site/part-copy.ts'), 'PART_COPY'));
const parts = entriesOf(list, 'PARTS').map(([slug, body]) => ({
  slug,
  name: text(body.match(/^ {4}name:\s*(.+)$/m)?.[1]),
  blurb: text(copy.get(slug)?.match(/^ {4}blurb:\s*([\s\S]+?),\n {4}\w+:/m)?.[1]),
  setup: copy.get(slug)?.match(/^ {4}setup: \{ line: '([^']+)', does: '([^']+)' \},$/m),
}));

for (const slug of folders.keys()) {
  if (!parts.some((part) => part.slug === slug)) fail(`${slug}: has a demo but no entry in PARTS`);
}
if (!parts.length) fail('no parts found in src/site/parts.tsx');

// --- One part: its React file and its CSS file, changed only where they name the kit.

const KIT_ICONS = "from '@/parts/kit/icons'";
const KIT_UI = "from '@/parts/kit/ui'";

/** The packages a file asks for, besides React. */
const packagesOf = (code) =>
  [...code.matchAll(/^import\s[^;]*?from\s+'([^'.@][^']*|@[^'/]+\/[^']+)';/gm)]
    .map(([, name]) => name)
    .filter((name) => name !== 'react' && name !== 'react-dom' && !name.startsWith('@/'))
    .map((name) =>
      name
        .split('/')
        .slice(0, name.startsWith('@') ? 2 : 1)
        .join('/'),
    );

/** On a file that still breaks a new project's lint. It names no rule: a project without that rule would fail on the name. */
const LINT_OFF = '/* eslint-disable */\n';
/** The notes inside such a file that turn one rule off for one line: with the whole file off they only warn. */
const LINT_NOTE = /^[ \t]*(?:\/\/|\{\/\*) eslint-disable-next-line .*\n/gm;

const file = (folder, name, content) => {
  const from = `src/parts/${folder}/${name}`;
  return {
    path: from,
    type: 'registry:file',
    target: `${FOLDER}/${name}`,
    content: LINT_DEBT.includes(from) ? LINT_OFF + content.replace(LINT_NOTE, '') : content,
  };
};
for (const owed of LINT_DEBT) {
  if (!existsSync(path.join(ROOT, owed))) fail(`${owed}: in scripts/lint-debt.mjs but not in the repo`);
}

function partItem({ slug, name, blurb, setup }) {
  const folder = folders.get(slug);
  if (!folder) return fail(`${slug}: no demo import to tell its folder`);
  if (!name || !blurb) return fail(`${slug}: its name or blurb could not be read`);
  const [react, styles] = [`${folder}.tsx`, `${folder}.css`];
  for (const needed of [react, styles]) {
    if (!existsSync(path.join(ROOT, 'src/parts', folder, needed))) {
      return fail(`${slug}: src/parts/${folder}/${needed} does not exist`);
    }
  }
  const css = read(`src/parts/${folder}/${styles}`);
  let code = read(`src/parts/${folder}/${react}`);
  const ownStyles = `import './${styles}';`;
  if (!code.includes(ownStyles)) return fail(`${slug}: ${react} does not import ./${styles}`);

  // In a project the kit's three files stand beside the part: the values and pieces every part's CSS reads, the React
  // pieces, and the icons.
  const drawsWithKit = css.includes('--kit-') || code.includes(KIT_UI) || /\bkit-[a-z]/.test(code);
  const usesKit = code.includes(KIT_ICONS) || drawsWithKit;
  code = code.replace(KIT_ICONS, "from './icons'").replace(KIT_UI, "from './ui'");
  if (drawsWithKit) code = code.replace(ownStyles, `import './kit.css';\n${ownStyles}`);
  // Anything else from this site would not exist in the project the part lands in.
  const stray = code.match(/from '(@\/[^']+)'/)?.[1] ?? code.match(/from '(\.\.\/[^']+)'/)?.[1];
  if (stray) return fail(`${slug}: ${react} imports ${stray}, which a project would not have`);

  const packages = [...new Set(packagesOf(code))];
  return {
    $schema: ITEM_SCHEMA,
    name: slug,
    type: 'registry:item',
    title: name,
    description: blurb,
    author: `${author[1]} <${author[2]}>`,
    ...(packages.length ? { dependencies: packages } : {}),
    ...(usesKit ? { registryDependencies: [address(KIT)] } : {}),
    files: [file(folder, react, code), file(folder, styles, css)],
    // Said in the terminal once the files are in.
    ...(setup ? { docs: `The prop ${setup[1]} ${setup[2]}` } : {}),
  };
}

const kitIcons = read('src/parts/kit/icons.tsx');
const kitUi = read('src/parts/kit/ui.tsx');
const kit = {
  $schema: ITEM_SCHEMA,
  name: KIT,
  type: 'registry:item',
  title: 'Kit',
  description:
    'The three files the parts share: the colours, keys, chips and other pieces, the same pieces for React, and the filled icons. It comes with every part.',
  author: `${author[1]} <${author[2]}>`,
  ...(packagesOf(kitIcons + kitUi).length ? { dependencies: [...new Set(packagesOf(kitIcons + kitUi))] } : {}),
  // Every part brings the kit, so this is said once however many parts one line adds.
  docs: 'Dark only: put the parts on a dark page. They need React 19. In the Next.js Pages Router, delete the two CSS imports at the top of each part file and import those files in your _app.tsx by their full path, kit.css first.',
  files: [
    file(KIT, 'kit.css', read('src/parts/kit/kit.css')),
    file(KIT, 'ui.tsx', kitUi),
    file(KIT, 'icons.tsx', kitIcons),
  ],
};

const items = [...parts.map(partItem).filter(Boolean), kit];

// Two items may share files (the autonomy dial and rail are one part), but never one name.
const names = items.map((item) => item.name);
for (const name of new Set(names)) {
  if (names.indexOf(name) !== names.lastIndexOf(name)) fail(`${name}: used by two items`);
}

if (problems.length) {
  console.error(`registry: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const item of items) writeFileSync(path.join(OUT, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);

// The list: what `shadcn search` and shadcn's MCP server read to find a part by name. It names the files, not their text.
const registry = {
  $schema: 'https://ui.shadcn.com/schema/registry.json',
  name: 'agent-parts',
  homepage: SITE_URL,
  items: items.map((item) => ({
    ...Object.fromEntries(Object.entries(item).filter(([key]) => key !== '$schema')),
    files: item.files.map((entry) => ({ path: entry.path, type: entry.type, target: entry.target })),
  })),
};
writeFileSync(path.join(OUT, 'registry.json'), `${JSON.stringify(registry, null, 2)}\n`);

console.log(`registry: wrote ${items.length - 1} parts, the kit and registry.json to public/r (${BASE})`);
