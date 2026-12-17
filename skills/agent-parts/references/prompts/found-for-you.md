# Found for you

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent found in a connected tool, one finding at a time, with the words it read and why it picked them. Use it, skip it, or say which doc wins.

**Use when:** An agent pulls facts from a team’s docs, and a person should see each source before the agent relies on it.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/found-for-you.json`
- The files it adds: `components/agent-parts/found-for-you.tsx` and `found-for-you.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/found-for-you/

## What it does

- Leads each finding with why the agent picked it, then the doc’s words with its name and age under them. Where it lives is one press away.
- Gives Use this and Not this the same weight. The pressed key takes the row, then asks once whether to keep it in sync.
- When two docs disagree, marks only the words that differ and lets one press pick the source of truth.
- Folds a settled finding to one line with a Change key that brings it back, and the next one rises in.
- When nothing is found, offers to search for the doc in place or to skip it for now.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "found for you" card for an AI agent product: the agent shows what it found in a team's connected tools, one finding at a time, before it relies on any of it.

- One dark card with large round corners. Title "Found for you", and a quiet pill in the corner that says which finding is on show ("2 of 5"); only the digit rolls when it changes.
- A finding leads with what a person needs first: what it is in small grey ("Personas"), then one line on why the agent picked this doc, in white at 15px, which fades in with the rest of the card and is never typed ("Newest of 3 docs about personas"). Under it one grey box with no border: two or three lines from the doc word for word, in curly quotes, near-white at 14px so they read easily, and under them a quiet line with the doc's generic filled icon on a tiny square, its name and its age ("Personas 2026 · edited 3 days ago") and a chevron. Pressed, that line opens where the doc lives and who edited it last; nothing else about the doc is on show.
- Two keys of exactly the same weight and width under it: "Use this" and "Not this", small raised keys 40px tall, each led by a small grey line icon (a check, a cross).
- "Use this" pressed: it takes the whole row while the other gives its room up, then the key itself opens into a grey box in its place: "Keep it in sync?" typed in at the top, and two rows to press, "Follow this doc" ("Changes there show up here") and "Copy once" ("Takes it as it is today"). A pressed row draws a green check at its far end.
- "Not this" pressed: it takes the whole row the same way, and the finding is set aside.
- Settled: the finding folds into one quiet line, a small icon, the kind in white and the rest in grey ("Personas, from Personas 2026, in sync"), and one small key at the far end, "Change", that brings the finding back as it first stood, keys and all. No menu of choices on the line. The next finding rises in under it.
- Two docs disagree: the kind, then "Which one is the source of truth?", then both docs as equal rows to press, each with its lines word for word and, under them, its name and age. Only the exact words or dates that differ are marked with a soft amber wash and pale amber words on it, at 7 to 1 or more ("€45" against "€39", "1 April" against "1 January"). At rest both look like raised keys. One press and that row stays pressed into the card: darker than the card, a shadow inside its top edge, 1% smaller, its words full white, a small white check drawing itself in its top-right corner (14px, its room on the first line kept at all times, so the words never wrap again). The other lies flat and goes grey, its marked words too, and its age becomes "ignored". Then the finding folds to "Pricing, from Pricing 2026, Sales playbook ignored". Amber is kept for the words that differ.
- Nothing found: a search icon in a soft circle, "No strategy doc found", and two equal keys, "Point me to it" and "Skip for now", led by a search icon and a skip icon. "Point me to it" takes the row and opens into a search field in its place, with a cross to close it and up to three docs under it; picking one brings it in where the search stood and asks "Keep it in sync?". "Skip for now" folds to "Strategy, skipped for now".
- One press gives one answer: the second click of a double click, a held Enter and a press within 400ms of the keys changing are ignored, since what comes next lies under the same pointer. In the search, the Enter that picks a word (Japanese, Chinese) does not pick a doc.
- While the agent reads a doc that has just come in, a skeleton holds the place of its why line, its quote, and the doc's name and age. It is exactly as tall as the words: lay them out unseen under it, one bar for each full line and a shorter one on the last, so nothing moves when they come.
- No greyed-out buttons anywhere: a key turns into the next thing it can do.
- On a card narrower than 380px the quoted words get smaller. At any width a doc's name wraps, never cut. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The pressed key takes the row in 440ms on that curve; the other fades in 140ms as its room closes. The box then opens under the key's place on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its rows rise 6px into it.
- A settled finding closes while its line opens and the next finding opens under it, all on the drawer curve in the same 440ms, so the card goes straight from the one height to the other and never holds two findings at full height. The next finding rises 6px and fades in, in 440ms.
- The search eases open and shut too: its key fades where it stands as the box opens over it, and a picked doc takes the search's place while the room eases between the two heights (440ms, the drawer curve). The card never changes height in one frame.
- Skeleton to words: both layers fade across each other in place in 200ms ease-in-out, the one leaving going 2px soft. Nothing slides. The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- The agent's words type in one letter after another, in half a second at most.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%, a row shrinks to 0.99. With prefers-reduced-motion everything changes at once.
