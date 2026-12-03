import { createHighlighter, type ThemeRegistration } from 'shiki';

/** One stretch of code in one colour: its kind (a letter from KINDS, or '' for plain) and the text. */
export type Run = [kind: string, text: string];

// What gets a colour, by TextMate scope. One letter each, since a page carries thousands of runs.
// Operators and brackets stay plain: colouring them doubles the runs for little.
const KINDS: Record<string, string[]> = {
  // comment
  c: ['comment'],
  // the language's own words: keywords, and the names of JSX attributes and CSS properties
  k: [
    'keyword.control',
    'keyword.operator.new',
    'keyword.operator.expression',
    'storage',
    'variable.language',
    'entity.other.attribute-name',
    'meta.property-name',
  ],
  // string
  s: ['string'],
  // value: numbers with their units, colours, true, false and null
  v: ['constant.numeric', 'constant.language', 'constant.other.color'],
  // name: functions, tags, components, types and CSS selectors
  n: [
    'entity.name.function',
    'support.function',
    'entity.name.tag',
    'entity.name.type',
    'support.type.primitive',
    'entity.other.attribute-name.class',
    'entity.other.attribute-name.id',
    'entity.other.attribute-name.pseudo-class',
    'entity.other.attribute-name.pseudo-element',
  ],
};
// Inside a coloured stretch but plain themselves: what a template string computes, and the arrow of a function.
const PLAIN = ['meta.template.expression', 'storage.type.function.arrow'];

const LETTERS = Object.keys(KINDS);
// A theme can only name colours, so each kind gets a stand-in colour that is read back as its letter. The real colours are in globals.css.
const standIn = (index: number) => `#00000${index}`;
const THEME: ThemeRegistration = {
  name: 'agent-parts',
  type: 'dark',
  colors: { 'editor.foreground': standIn(0) },
  tokenColors: [
    { scope: PLAIN, settings: { foreground: standIn(0) } },
    ...LETTERS.map((letter, index) => ({ scope: KINDS[letter], settings: { foreground: standIn(index + 1) } })),
  ],
};

const highlighter = createHighlighter({ themes: [THEME], langs: ['tsx', 'css'] });

/** Splits code into coloured runs, at build time. Joined back together the runs are the code, character for character: Copy relies on it. */
export async function colour(code: string, lang: 'tsx' | 'css') {
  const lines = (await highlighter).codeToTokensBase(code, { lang, theme: THEME });
  const runs: Run[] = [];
  const add = (kind: string, text: string) => {
    const last = runs.at(-1);
    // White space shows no colour, so it rides along with the run before it.
    if (last && (last[0] === kind || !text.trim())) last[1] += text;
    else runs.push([kind, text]);
  };
  lines.forEach((line, index) => {
    if (index) add('', '\n');
    for (const token of line) add(LETTERS[Number(token.color?.slice(1)) - 1] ?? '', token.content);
  });
  if (runs.map(([, text]) => text).join('') !== code)
    throw new Error(`Coloured ${lang} does not read back as the code it came from.`);
  return runs;
}
