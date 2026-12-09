// Plain values, kept out of the client files so pages rendered on the server can read them too.

export const REPO_URL: string = 'https://github.com/eugenesanu/agent-parts';

export const AUTHOR = { name: 'Eugen Eşanu', url: 'https://eugenesanu.com', github: 'https://github.com/eugenesanu' };

/** Where the site lives. Page addresses and share pictures are built on it: the one line to change with the domain. */
export const SITE_URL = 'https://agentsparts.com';
export const SITE_NAME = 'Agent Parts';
export const SITE_BLURB = 'Free UI components for human-in-the-loop AI.';

/** Where a part's install file is served. scripts/registry.mjs writes one for every part, and one for the kit. */
export const registryUrl = (name: string) => `${SITE_URL}/r/${name}.json`;
/** The one line that adds a part to a project, through the shadcn CLI. */
export const installLine = (slug: string) => `npx shadcn@latest add ${registryUrl(slug)}`;
/** The folder the line saves a part in, under src/ in a project that has one. The same as FOLDER in scripts/registry.mjs. */
export const INSTALL_FOLDER = 'components/agent-parts';

/** A top-level declaration, from the doc comment over it to the line that closes it. */
function block(code: string, start: RegExp) {
  const at = code.search(start);
  if (at < 0) return '';
  const head = code.slice(0, at).match(/\/\*\*(?:(?!\*\/)[\s\S])*\*\/\s*$/)?.[0] ?? '';
  const rest = code.slice(at);
  const end = rest.search(/^.*\{$/m) === 0 ? rest.search(/^}/m) : rest.search(/;$/m);
  return head + rest.slice(0, end < 0 ? undefined : end);
}

/**
 * The file and names a part's install gives, read from its React file, the same file the install copies. The file is the
 * CSS file it imports (scripts/registry.mjs refuses a part whose `<folder>.tsx` does not import `./<folder>.css`). The names
 * are each export that has its own `<Name>Props`, then any other export those props name, in their types or comments or
 * one type down: Document annotations' pages are DocPage. Not always the page's address: Failed step is RunSteps in
 * run-steps. scripts/smoke.mjs fails a part page that gets no line.
 */
export function partImport(code: string) {
  const file = code.match(/^import '\.\/([\w-]+)\.css';$/m)?.[1];
  if (!file) return undefined;
  const exported = [...code.matchAll(/^export (?:function|const) ([A-Za-z]\w*)/gm)].map(([, name]) => name);
  const main = exported.filter((name) => new RegExp(`^export (?:interface|type) ${name}Props\\b`, 'm').test(code));
  const types = [...code.matchAll(/^export (?:interface|type) (\w+)/gm)].map(([, name]) => name);
  const said = main.map((name) => {
    const props = block(code, new RegExp(`^export (?:interface|type) ${name}Props\\b`, 'm'));
    const named = types.filter((type) => !type.endsWith('Props') && new RegExp(`\\b${type}\\b`).test(props));
    return [props, ...named.map((type) => block(code, new RegExp(`^export (?:interface|type) ${type}\\b`, 'm')))];
  });
  const pieces = exported.filter(
    (name) => !main.includes(name) && said.flat().some((text) => new RegExp(`\\b${name}\\b`).test(text)),
  );
  const names = main.length ? [...main, ...pieces] : exported.filter((name) => /^[A-Z]/.test(name));
  if (!names.length) return undefined;
  const from = `@/${INSTALL_FOLDER}/${file}`;
  const line = `import { ${names.join(', ')} } from '${from}';`;
  // Coloured as the React tab colours the same line: the keywords grey, the path green.
  const runs: [kind: string, text: string][] = [
    ['k', 'import'],
    ['', ` { ${names.join(', ')} } `],
    ['k', 'from'],
    ['', ' '],
    ['s', `'${from}'`],
    ['', ';'],
  ];
  return { file, names, line, runs };
}
