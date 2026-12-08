# Agent Parts

Free parts for AI agent products. Small, finished pieces for the moments an agent asks, acts, fails and answers. Each one comes with its states, its code and a prompt.

**[agentsparts.com](https://agentsparts.com)**

<a href="https://agentsparts.com">
  <img src=".github/readme/board-home.webp" width="100%" alt="Agent Parts: an autonomy dial, tool permissions and a knob under the headline Interface body parts for AI agents">
</a>

## What's inside

<a href="https://agentsparts.com">
  <img src=".github/readme/board-shelves.webp" width="100%" alt="Eight shelves of parts, each a tile with its own drawing: Chat, Voice, Working, Answers, Results, Checks, Workflows and Control, under the heading Browse by moment">
</a>

36 parts on six shelves, free and MIT licensed:

- **Chat**: prompt box, suggestion chips, clarifying question, streamed answer, answer actions.
- **Working**: thinking line, plan that ticks off, tool call, long-run progress.
- **Answers**: source-linked claims, low-confidence highlight, decide first then reveal, chart answer, show the math, found for you.
- **Checks**: risk-tiered approval, dry-run preview, undo window, what changed, review findings, checklist review, evidence beside verdict, review coverage, approval inbox, while you were away.
- **Workflows**: failed step, step states, run timeline, agent handoff, hand over to a person, stop to a safe state.
- **Control**: autonomy dial, autonomy rail, tool permissions, confidence threshold, connect a source.

Every part shows each of its states on its page. All of them work with a keyboard and a screen reader, and stand still when the visitor asks for reduced motion.

<a href="https://agentsparts.com/parts/">
  <img src=".github/readme/board-parts.webp" width="100%" alt="Nine parts on one board: a chart answer, a run timeline, a contract checklist, a handoff to a person and a list of tools to connect">
</a>

## Use one

Open a part on the site and try it. Then take it one of three ways:

1. **One line**: copy the line on the part's Install tab and run it in your project's folder. This one adds the undo window:

   ```bash
   npx shadcn@latest add https://agentsparts.com/r/undo-window.json
   ```

   It copies the part's React file and CSS file into `components/agent-parts` (inside `src` if your project has one), with three shared files, `kit.css`, `ui.tsx` and `icons.tsx`. The line uses the shadcn CLI only to copy files: your project does not need shadcn or Tailwind.

2. **Prompt**: copy the prompt and paste it into your coding agent. It describes the part in plain words, with every state and how it moves, so the agent can build it in your own stack.
3. **Code**: copy every code tab into your project and import the part. That is the React file, the CSS file and, for some parts, the kit file (`ui.tsx`) and the icons file (`icons.tsx`).

Then import the part and pass in your data as props:

```tsx
import { UndoWindow } from '@/components/agent-parts/undo-window';

<UndoWindow title="Refund sent to Anna Keller" state="counting" onUndo={undoRefund} />;
```

The path starts with `@/`, which a Next.js project sets up. In a project without it, write the path from your own file.

A part needs React 19 and `lucide-react`, and nothing else. It does not use Tailwind: its styles are plain CSS in its own file, every class carries the part's prefix, and its accent colours are variables at the top of that file. It does expect the usual CSS reset (border-box sizing, no default margins, buttons that take the page's font), which Tailwind's preflight or any modern reset gives. The text of a part is a `words` prop, so you can translate it or change one label.

A coding agent can also install parts by name, through shadcn's MCP server. The [Installation page](https://agentsparts.com/installation/) has the two lines that set it up.

## The shelves in pictures

<img src=".github/readme/board-asks.webp" width="100%" alt="Parts where the agent asks: a clarifying question, an autonomy rail, an approval inbox, a workspace move that offers a person, and an undo window">

<img src=".github/readme/board-answers.webp" width="100%" alt="Parts that answer: an invoice with two fields to check, an answer with its sources, a total with the math behind it and a code review">

<img src=".github/readme/board-work.webp" width="100%" alt="Parts that show work: a plan that ticks off, tool calls, a dry run, invoice runs with a step waiting for approval, and a summary of what happened while you were away">

<img src=".github/readme/board-objects.webp" width="100%" alt="The knob and the logo beside a confidence threshold, a stop button and the autonomy dial">

## Run the site

```bash
npm install
npm run dev
```

The site opens on `http://localhost:3470`. Each part lives in `src/parts/<name>/` as one `.tsx` and one `.css`, with a `demo.tsx` that only the site uses.

```bash
npm run typecheck
npm run lint
npm run smoke
```

`smoke` opens every part in every state in a headless Chrome and fails on a console error. It also reads the file behind every part's install line. It runs against the dev server by default, or any address with `--base`, and `--only <name>,<name>` checks just those parts. It needs Google Chrome on a Mac and Node 22.

It also draws every state still and measures every word against the pixels under it: text needs 4.5 to 1 (3 to 1 from 24px), and words on a chip, a badge, a pill or a highlight need 7 to 1. Text that is covered, in a switched-off control or hidden is left out. A part that dims text on purpose, to say it no longer counts, names it with its reason in `scripts/readability.mjs`.

The install files in `public/r` are written by `npm run registry` from the list of parts, before every build and every start of the dev server. A new part needs nothing written by hand.

## Licence

MIT. Use it in anything, paid work included.

The MIT licence does not cover the film in `public/film`: its music is licensed for this film only, so the file is not free to reuse.

Designed and built by [Eugen Eşanu](https://eugenesanu.com).
