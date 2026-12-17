# While you were away

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent did while you were gone, in one sentence and three tiers of risk. Open a tier to see each change, undo what you still can, and answer what waits.

**Use when:** An agent keeps working while people are away, and they need to know what changed when they come back, without reading a log.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/while-you-were-away.json`
- The files it adds: `components/agent-parts/while-away.tsx` and `while-away.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/while-you-were-away/

## What it does

- Leads with one sentence from the agent on what matters, typed in.
- Sorts everything else into three tiers by risk: what it did on its own, what can still be undone, and what waits for you. Each says how many and the latest one. Only what waits is amber.
- Opens a tier to its list: what changed, what set it off, and when. Undo sits on every change that can still be taken back.
- Folds an undone change to its first line, with Redo in the same place.
- Gives Approve and Decline the same weight. The answer takes the row, and the tier says what you decided.
- Marks it all as seen in one press. What still waits stays on the card; once nothing does, the card eases down to “All caught up”.
- When nothing happened, says so in one line and nothing else.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "while you were away" card for an AI agent product: the card a person sees when they come back after the agent has worked on its own.

- One dark card with large round corners. Title "While you were away", and a quiet pill in the corner with how long they were gone ("3 days").
- First, one sentence from the agent on what matters, typed in, white at 15px: "Personas changed: Ops lead was added. 2 specs now cite it."
- Then three rows, one per tier of risk: "Did on its own", "Can still be undone", "Waits for you". A row: a generic filled icon in a soft round disc, the name, under it in grey the latest change in that tier, and at the far end the count and a chevron. The count and chevron sit at the middle of the two lines. "Waits for you" is the only amber on the card: its disc and its count.
- The whole row is a button. Its chevron points down, is always there and turns over while open. A row stays open until it is pressed again: were it to fold as another opens, the row just pressed would jump. Open, the latest-change line steps aside, since the list says it.
- A row opens to a grey box with no border right under it: one change per item, newest first, with an inset hairline between them. Each item: what changed in one line ("Moved 4 tickets to the Ops board"), and under it in faint grey what set it off and when ("Triage rule changed by Lena · Sat 14:12"). Where undo is still open, a small raised key "Undo" with an arrow sits at the far end, at the middle of both lines. A long list shows four and ends in a quiet "Show 10 more" with its own chevron.
- Undo pressed: the count rolls down by one, the item folds to its first line, which goes quiet, and the key's word becomes "Redo" while its arrow turns round. Redo puts it back.
- The waiting item opens with two raised keys of exactly the same weight and width under it, "Approve" and "Decline". The pressed one takes the row while the other gives its room up, then the pair folds away and the row's name becomes "Approved by you" (or "Declined by you"); the amber leaves the card and the disc shows a plain check or cross. With several waiting, the keyboard goes on to the next one, so each is answered by a press of its own: the second click of a double click, a held Enter and a press within 400ms of the last one on that change are ignored. While the app answers, a spinner stands where the pressed key's words were, and both keys wait.
- Foot: one full-width white key, "Mark as seen". Pressed, the sentence, the other rows and the key fold away. If something still waits, only its row stays, until it is answered. Once nothing waits, the card eases down to one quiet line: a green check that draws itself and "All caught up", typed in, and the pill steps aside.
- Nothing happened: the title and one grey line, typed in, "Nothing changed since Friday". No pill, no rows, no key. The calm card is the quietest one.
- While the agent puts the summary together, a skeleton holds the place of the sentence, each latest-change line and each count.
- No greyed-out buttons anywhere: a key turns into the next thing it can do. Every pressable thing tints on hover. Each fact shows once.
- On a card narrower than 380px the discs get smaller and the latest-change line breaks instead of being cut. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- Lists, lines and the foot make their own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rise 6px into it; leaving, they fade in 140ms while the room closes in 320ms. The card folding down to "All caught up" is the same fold.
- Skeleton to words, and any word that changes in place (a tier's name, Undo to Redo): both layers fade across each other in 200ms ease-in-out, the one leaving going 2px soft, the one coming sharpening from 2px. Nothing slides. The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- A count rolls: only the digit that changes moves, in from below when it rises and from above when it falls.
- The pressed answer takes the row in 440ms; the pair folds a second after the press.
- The agent's words type in one letter after another, in half a second at most.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%, a row shrinks to 0.99. With prefers-reduced-motion everything changes at once.
