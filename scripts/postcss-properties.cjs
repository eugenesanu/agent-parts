/* eslint-disable @typescript-eslint/no-require-imports -- Next.js loads a PostCSS plugin by its path, with require(). */
// Moves every `@property` of the parts and flows into globals.css, which the page has before it is first drawn.
//
// A browser that meets a new `@property` works out the style of the whole page again. The parts' CSS comes in with
// their code, after the page is up, so each one that brought its own froze the page for a moment while it loaded. The
// source files keep theirs: whoever installs a part gets it whole.
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

const SRC = path.resolve(process.cwd(), 'src');
const HOME = path.join(SRC, 'app', 'globals.css');
/** The kit comes in with globals.css, so it is never late. */
const KIT = path.join(SRC, 'parts', 'kit', 'kit.css');

const lateFiles = () =>
  readdirSync(SRC, { recursive: true })
    .filter((file) => file.endsWith('.css'))
    .map((file) => path.join(SRC, file))
    .filter((file) => file !== HOME && file !== KIT)
    .sort();

const plugin = () => ({
  postcssPlugin: 'late-properties',
  Once(root, { result, postcss }) {
    const from = root.source?.input.file;
    if (!from || from === KIT || !from.startsWith(SRC + path.sep)) return;
    if (from !== HOME) {
      root.walkAtRules('property', (rule) => rule.remove());
      return;
    }
    // The dev server reads globals.css again when any of these files changes, or a new one comes.
    result.messages.push({
      type: 'dir-dependency',
      plugin: 'late-properties',
      dir: SRC,
      glob: '**/*.css',
      parent: from,
    });
    const seen = new Map();
    for (const file of lateFiles()) {
      postcss.parse(readFileSync(file, 'utf8'), { from: file }).walkAtRules('property', (rule) => {
        const says = rule.nodes.map(String).join(';');
        const other = seen.get(rule.params);
        if (other && other.says !== says) {
          throw rule.error(`${rule.params} is declared another way in ${path.relative(SRC, other.file)}`);
        }
        if (!other) root.append(rule.clone());
        seen.set(rule.params, { says, file });
      });
    }
  },
});
plugin.postcss = true;

module.exports = plugin;
