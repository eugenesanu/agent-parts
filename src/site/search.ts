/** The site's search, on the Parts page and over every page: plain words in, parts, flows and pages out, best first. Runs in the browser on every key. */

export interface SearchDoc {
  slug: string;
  name: string;
  shelf: string;
  blurb: string;
  /** Everything else the page says about it. */
  detail: string;
}

export interface SearchHit {
  slug: string;
  /** How many of the typed words it matched. */
  matched: number;
  score: number;
}

/** What an empty search offers instead: words that each find a good handful. */
export const TRY = ['Approval', 'Streaming', 'Voice'];

/** Words that mean the same thing here. A typed word that starts any of them also finds the others. */
const GROUPS = [
  ['voice', 'speech', 'speak', 'talk', 'phone', 'mic', 'microphone', 'audio', 'listen', 'dictation', 'transcript'],
  ['chat', 'message', 'prompt', 'conversation', 'composer', 'reply', 'thread', 'assistant'],
  ['approve', 'approval', 'confirm', 'permission', 'consent', 'sign', 'review', 'authorize', 'allow'],
  ['undo', 'revert', 'rollback', 'restore'],
  ['error', 'fail', 'failure', 'broken', 'retry', 'problem'],
  ['loading', 'progress', 'thinking', 'spinner', 'waiting', 'skeleton', 'streaming', 'stream', 'status'],
  ['money', 'payment', 'pay', 'refund', 'spend', 'budget', 'cost', 'price', 'order', 'checkout', 'charge', 'invoice'],
  ['table', 'data', 'grid', 'rows', 'spreadsheet', 'sheet'],
  ['form', 'field', 'fill', 'input'],
  ['file', 'document', 'pdf', 'upload', 'attachment', 'receipt', 'scan'],
  ['code', 'diff', 'developer'],
  ['calendar', 'schedule', 'meeting', 'booking', 'book', 'time'],
  ['map', 'location', 'place', 'directions', 'nearby'],
  ['image', 'picture', 'photo', 'generate'],
  ['source', 'citation', 'reference', 'evidence', 'quote'],
  ['privacy', 'mask', 'redact', 'pii', 'personal', 'sensitive'],
  ['human', 'person', 'handoff', 'escalate', 'escalation', 'takeover', 'supervisor', 'colleague'],
  ['stop', 'pause', 'cancel', 'halt', 'interrupt', 'abort', 'resume'],
  ['parallel', 'subagent', 'multi', 'orchestrator'],
  ['timeline', 'logs', 'logging', 'trace', 'duration', 'history'],
  ['settings', 'control', 'autonomy', 'limit', 'threshold', 'dial', 'slider'],
  ['tool', 'command', 'slash', 'mention', 'function'],
  ['confidence', 'uncertain', 'unsure', 'sure', 'highlight'],
  ['plan', 'step', 'task', 'todo', 'checklist'],
  ['workflow', 'run', 'pipeline', 'job', 'parallel'],
  ['memory', 'remember', 'preference', 'rule', 'learn'],
  ['alert', 'notification', 'urgent', 'critical', 'inbox'],
  ['chart', 'graph', 'analytics', 'numbers', 'math'],
  ['email', 'mail', 'draft', 'send'],
];

/** Every part is about an agent, so these find nothing in particular. */
const NOISE = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'for',
  'to',
  'in',
  'on',
  'with',
  'my',
  'ui',
  'ux',
  'ai',
  'agent',
  'agents',
  'part',
  'parts',
  'component',
  'components',
  'pattern',
  'patterns',
]);

/** How much a match counts by where it is. */
const WEIGHT = { name: 10, shelf: 8, blurb: 4, detail: 2 };
/** A word found through one of its kin counts less than the word itself, and only in the name and the shelf; with one
    letter wrong, also in the first line. Further down it would find nearly everything, and lift parts that only say
    "stops" over the ones that say "cancel". */
const KIN = 0.7;
const TYPO = 0.6;

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** The words the person typed that can find something, in their order. */
export const termsOf = (query: string) => words(query).filter((word) => !NOISE.has(word));

/** True when a and b are at most one edit apart: a letter wrong, missing, extra, or two swapped. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (i === a.length || i === b.length) return Math.abs(a.length - b.length) <= 1;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** What one typed word looks for: itself, then its kin. */
function candidates(term: string) {
  const out = new Map<string, number>([[term, 1]]);
  if (term.length < 3) return out;
  for (const group of GROUPS) {
    if (!group.some((word) => word.startsWith(term) || term.startsWith(word))) continue;
    for (const word of group) if (!out.has(word)) out.set(word, KIN);
  }
  return out;
}

type Field = keyof typeof WEIGHT;
type Indexed = { slug: string; fields: Record<Field, string[]> };

export function buildIndex(docs: SearchDoc[]): Indexed[] {
  return docs.map((doc) => ({
    slug: doc.slug,
    fields: { name: words(doc.name), shelf: words(doc.shelf), blurb: words(doc.blurb), detail: words(doc.detail) },
  }));
}

/**
 * The docs that match every typed word, strongest first. When none matches them all, every doc that matches any of
 * them, most words matched first.
 */
export function search(index: Indexed[], terms: string[]): SearchHit[] {
  const looks = terms.map(candidates);

  /** How strongly a doc holds one typed word: by itself or its kin, or, when allowed, with one letter wrong. */
  const strength = (doc: Indexed, at: number, typos: boolean) => {
    const term = terms[at];
    let best = 0;
    for (const field of Object.keys(WEIGHT) as Field[]) {
      const loose = field !== 'detail';
      const kinHere = field === 'name' || field === 'shelf';
      for (const word of doc.fields[field]) {
        let found = 0;
        for (const [want, kin] of looks[at])
          if ((kin === 1 || kinHere) && word.startsWith(want)) found = Math.max(found, kin);
        if (!found && typos && loose && (near(term, word.slice(0, term.length + 1)) || near(term, word))) found = TYPO;
        best = Math.max(best, WEIGHT[field] * found);
      }
    }
    return best;
  };

  // One letter wrong is only tried for a word of four letters or more that finds nothing as typed: "voise", "aproval".
  // Tried always, "chat" would find every "that".
  const typos = terms.map((term, at) => term.length >= 4 && !index.some((doc) => strength(doc, at, false) > 0));

  const hits: SearchHit[] = [];
  for (const doc of index) {
    let matched = 0;
    let score = 0;
    terms.forEach((_, at) => {
      const best = strength(doc, at, typos[at]);
      if (best > 0) {
        matched += 1;
        score += best;
      }
    });
    if (matched) hits.push({ slug: doc.slug, matched, score });
  }
  const every = hits.filter((hit) => hit.matched === terms.length);
  const found = (every.length ? every : hits).sort((a, b) => b.matched - a.matched || b.score - a.score);
  // Once some docs match by name or shelf, a word only met deep in another doc's text is noise.
  const floor = found[0] && found[0].score >= WEIGHT.shelf * terms.length ? WEIGHT.detail * terms.length : 0;
  return found.filter((hit) => hit.score > floor);
}
