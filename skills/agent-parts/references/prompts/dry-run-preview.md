# Dry-run preview

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent rehearses a big action on your real data and shows what would change. Nothing happens until you say so.

**Use when:** One instruction touches hundreds of records, and a mistake would be slow to undo.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/dry-run-preview.json`
- The files it adds: `components/agent-parts/dry-run.tsx` and `dry-run.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/dry-run-preview/

## What it does

- Says how many records would change, as one large number.
- Shows two real records, before and after, and how many more there are. While it rehearses, a skeleton holds their place.
- Points out what it would leave alone, and why.
- Keeps “Nothing changed yet” in the corner until you run it for real.
- Run for real counts the same number up again, this time as it happens.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "dry-run preview" card for an AI agent product.

Before an agent changes hundreds of records, it rehearses on the real data and shows what would happen. The person sees the size of the change and a sample of it, then decides.

- One dark card. Title "Dry run", and in the corner a quiet pill that reads "Rehearsing", then "Nothing changed yet", then "Running for real", then "Done" in green. Under the title, in grey, what the agent was asked to do ("Archive tickets older than 90 days").
- While it rehearses, and while it runs for real, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- One large number, at the left, 40px semibold with tabular figures, is what the card is about. While the agent rehearses it counts up from 0, fast at first and slow at the end, over shimmering words ("Checking tickets"). Then the words become "tickets would be archived".
- From the moment the number starts to count, a grey box with no border sits under it with a skeleton of the records: bars where the words will be, row for row, with a slow light passing through them (2.4s). Only the records get a skeleton, nothing else.
- When the rehearsal ends, the skeleton and the records cross-fade in place: 200ms, ease-in-out, the layer on its way out going 2px soft as it fades. Nothing slides: every word appears exactly where its bar was. Both layers share one cell, so the box does not change size. The amber line and the buttons open with it.
- The box holds two real records, each with its name, its state now in grey, a small arrow icon, and the state it would get in white. A third row in faint text says how many more there are ("and 1,199 more"). Never more than two records.
- One amber line in a tinted box says what the run would leave alone and why ("3 more got a reply this week. They would be left alone.").
- Two buttons side by side with exactly the same weight and width: "Run for real" and "Cancel". They are raised keys: a soft gradient lit from above, a fine light edge on top, a short soft shadow. Pressed, a key gives 3% and its shadow closes up.
- Run for real: the buttons fold away, a thin bar opens under the number, and the same number counts up again from 0 over "archived so far". The bar moves at an even speed between two reports of progress.
- Done: the bar and the samples fold away. What stays is the number over "tickets archived" and the line about what was left alone, now in plain grey ("3 with a reply this week were left alone.").
- Cancel: everything under the title and its grey line folds away, the pill reads "Cancelled" and one line says "Nothing was changed."
- Both keys: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.

Motion, the part that matters here:
- Each block first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces or runs past its place.
- Text that changes swaps with a 6px slide, the old one leaving upward faster than the new one arrives, and its box eases to the new width. The one exception is the line under the count: when the line says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover.
- With prefers-reduced-motion the number jumps to its value and everything else changes at once.
