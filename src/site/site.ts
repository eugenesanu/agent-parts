// Plain values, kept out of the client files so pages rendered on the server can read them too.

// Empty while the repo is private. Set its address and the GitHub button on the home page comes back.
export const REPO_URL: string = '';

export const AUTHOR = { name: 'Eugen Eşanu', url: 'https://eugenesanu.com', github: 'https://github.com/eugenesanu' };

/** Where the site lives. Page addresses and share pictures are built on it: the one line to change with the domain. */
export const SITE_URL = 'https://ai-agents-ui-iota.vercel.app';
export const SITE_NAME = 'Agent Parts';
export const SITE_BLURB = 'Free parts for AI agent products.';
