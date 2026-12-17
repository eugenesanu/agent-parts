#!/usr/bin/env node
// Writes the half of the agent skill that follows the parts: skills/agent-parts/references/parts.md, the list an agent
// picks a part from, and skills/agent-parts/references/prompts/<slug>.md, each part's prompt with its install line.
// SKILL.md and references/audit.md are written by hand, and this script never touches them.
//
// It reads what the site reads: the shelves in src/site/shelves.ts, the words in src/site/part-copy.ts and the prompts
// in src/site/sources.ts. So the skill says what the site says, and a new part needs nothing written by hand.
// Unlike public/r these files are in the repo, because people install the skill from it: commit them with the change.
// Node 22 and the typescript package the site is built with.
//
//   node scripts/skill.mjs           writes the files
//   node scripts/skill.mjs --check   writes nothing, and fails when a file is missing, out of date or left over
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SKILL = 'skills/agent-parts';
const LIST = `${SKILL}/references/parts.md`;
const PROMPTS = `${SKILL}/references/prompts`;
const CHECK = process.argv.includes('--check');

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

/** A file of the site with its real values. A prompt is built from shared pieces, so it has to be run, not only read. */
async function load(file, edit = (code) => code) {
  const { outputText } = ts.transpileModule(edit(read(file)), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
/** A file without the imports it opens with, which only the site can follow. */
const alone = (code) => code.replace(/^(?:\s*import [\s\S]*?;\n)+/, '');

const { SITE_URL, INSTALL_FOLDER, installLine } = await load('src/site/site.ts');
const { PART_COPY } = await load('src/site/part-copy.ts');
// The icons are drawings from the kit, and a list needs none.
const { SHELVES } = await load('src/site/shelves.ts', (code) => alone(code).replace(/^\s*icon: \w+,\n/gm, ''));
// Only the prompts: what follows them reads the parts' code from the disk, for the site's code tabs.
const { SOURCES } = await load('src/site/sources.ts', (code) => {
  const end = code.indexOf('\nexport const SLUGS');
  if (end < 0) throw new Error('skill: src/site/sources.ts no longer reads as the prompts, then SLUGS');
  return `${alone(code.slice(0, end))}\nexport { SOURCES };\n`;
});
if (!SITE_URL || !installLine || !PART_COPY || !SHELVES?.length || !SOURCES) {
  throw new Error('skill: the site no longer gives SITE_URL, installLine, PART_COPY, SHELVES and SOURCES');
}

const parts = SHELVES.flatMap((shelf) => shelf.items);
const problems = [];
for (const { slug } of parts) {
  if (!PART_COPY[slug]) problems.push(`${slug}: stands on a shelf but has no words in src/site/part-copy.ts`);
  if (!SOURCES[slug]) problems.push(`${slug}: stands on a shelf but has no prompt in src/site/sources.ts`);
}
for (const slug of Object.keys(SOURCES)) {
  if (!parts.some((part) => part.slug === slug)) problems.push(`${slug}: has a prompt but stands on no shelf`);
}
// The two files written by hand name parts by their slugs. One that names a part that is gone would hand out an
// install line that fails, so every word in backticks that reads like a slug has to be one, or be listed here.
const NOT_PARTS = new Set(['lucide-react']);
for (const file of [`${SKILL}/SKILL.md`, `${SKILL}/references/audit.md`]) {
  for (const [, word] of read(file).matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)) {
    if (!SOURCES[word] && !NOT_PARTS.has(word)) problems.push(`${file}: names \`${word}\`, which is not a part`);
  }
}
if (problems.length) {
  console.error(`skill: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

const WRITTEN = '<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->';
const page = (slug) => `${SITE_URL}/${slug}/`;

// --- The list an agent picks from: every part on its shelf, with the moment it is for.

const list = `# The parts

${WRITTEN}

${parts.length} parts on ${SHELVES.length} shelves. Each line is a part, its slug, and the moment it is for.

With a part's slug you have the rest:

- Its install line: \`${installLine('<slug>')}\`
- Its full description, with every state and how it moves: \`prompts/<slug>.md\`, beside this file
- Its page, live in every state: \`${page('<slug>')}\`

${SHELVES.map(
  (shelf) => `## ${shelf.name}

${shelf.blurb}

${shelf.items.map(({ name, slug }) => `- **${name}** (\`${slug}\`): ${PART_COPY[slug].useWhen}`).join('\n')}`,
).join('\n\n')}
`;

// --- One part: what it is, how to install it, what it does, and the prompt that builds it anywhere.

function prompt({ name, slug }) {
  const { blurb, useWhen, does, setup } = PART_COPY[slug];
  const { folder, prompt: words } = SOURCES[slug];
  const facts = [
    `Install, in a React 19 project: \`${installLine(slug)}\``,
    `The files it adds: \`${INSTALL_FOLDER}/${folder}.tsx\` and \`${folder}.css\`, with the kit beside them`,
    ...(setup ? [`Its prop \`${setup.line}\` ${setup.does}`] : []),
    `Live, in every state: ${page(slug)}`,
  ];
  return `# ${name}

${WRITTEN}

${blurb}

**Use when:** ${useWhen}

${facts.map((fact) => `- ${fact}`).join('\n')}

## What it does

${does.map((line) => `- ${line}`).join('\n')}

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

${words.trim()}
`;
}

const files = new Map([[LIST, list], ...parts.map((part) => [`${PROMPTS}/${part.slug}.md`, prompt(part)])]);
const folder = path.join(ROOT, PROMPTS);
const leftOver = existsSync(folder)
  ? readdirSync(folder)
      .map((name) => `${PROMPTS}/${name}`)
      .filter((file) => !files.has(file))
  : [];
const changed = [...files].filter(([file, text]) => {
  const at = path.join(ROOT, file);
  return !existsSync(at) || readFileSync(at, 'utf8') !== text;
});

if (CHECK) {
  if (changed.length || leftOver.length) {
    console.error(
      `skill: ${changed.length + leftOver.length} file${changed.length + leftOver.length === 1 ? '' : 's'} no longer match the site`,
    );
    for (const [file] of changed)
      console.error(`  ${file}: ${existsSync(path.join(ROOT, file)) ? 'out of date' : 'missing'}`);
    for (const file of leftOver) console.error(`  ${file}: its part is gone`);
    console.error('  Run npm run skill, and commit what it writes.');
    process.exit(1);
  }
  console.log(`skill: the list and ${parts.length} prompts match the site`);
} else {
  mkdirSync(folder, { recursive: true });
  for (const [file, text] of changed) writeFileSync(path.join(ROOT, file), text);
  for (const file of leftOver) rmSync(path.join(ROOT, file));
  console.log(
    `skill: ${parts.length} parts in ${SKILL}/references (${changed.length} written, ${leftOver.length} removed)`,
  );
}
