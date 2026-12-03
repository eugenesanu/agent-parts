// Plain values, kept out of the client files so pages rendered on the server can read them too.

export const REPO_URL: string = 'https://github.com/eugenesanu/agent-parts';

export const AUTHOR = { name: 'Eugen Eşanu', url: 'https://eugenesanu.com', github: 'https://github.com/eugenesanu' };

/** Where the site lives. Page addresses and share pictures are built on it: the one line to change with the domain. */
export const SITE_URL = 'https://ai-agents-ui-iota.vercel.app';
export const SITE_NAME = 'Agent Parts';
export const SITE_BLURB = 'Free human-in-the-loop parts for AI agent products.';

/** Where a part's install file is served. scripts/registry.mjs writes one for every part, and one for the kit. */
export const registryUrl = (name: string) => `${SITE_URL}/r/${name}.json`;
/** The one line that adds a part to a project, through the shadcn CLI. */
export const installLine = (slug: string) => `npx shadcn@latest add ${registryUrl(slug)}`;
/** The folder the line saves a part in, under src/ in a project that has one. The same as FOLDER in scripts/registry.mjs. */
export const INSTALL_FOLDER = 'components/agent-parts';
