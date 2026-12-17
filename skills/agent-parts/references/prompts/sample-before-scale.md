# Sample before scale

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Before the agent does something 1,200 times, it does it five times for real and stops. You check the five, mark any that is wrong, and only then does the rest run.

**Use when:** An agent is about to repeat one action over many records: send, archive, re-price, re-tag. A rehearsal cannot show everything, and a mistake made a thousand times is a thousand mistakes.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/sample-before-scale.json`
- The files it adds: `components/agent-parts/sample-first.tsx` and `sample-first.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/sample-before-scale/

## What it does

- Does a few for real, one after the other, and stops. Nothing else is touched until you say so.
- Draws the sample as a few cells and everything else as one long bar, so “a few first” is seen, not read.
- Lists the few with what exactly was done to each, so each can be judged.
- A press on a row marks it wrong: an amber ring with a point in it. Another press takes that back.
- With all of them right, the white key runs the rest and names how many: “Run the other 1,195”.
- With one marked wrong, the same key no longer runs the rest. It takes a new sample.
- While the rest runs, the list folds away and the long bar fills. Once done, the bar goes and one line says so.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "sample before scale" card for an AI agent product.

An agent is about to do one thing to many records: send 1,200 renewal reminders. A rehearsal cannot show everything, and an approval of "1,200 emails" is a blind yes. So it does five for real, stops, and shows them. A person checks the five and only then lets the rest run. If one is wrong, the rest does not run: a new sample is taken.

- One dark card, 440px wide at most, radius 20, padding 20. Head: the job in white, 15px semibold ("Renewal reminders"), one grey line under it ("To customers who renew in the next 60 days"), and a 24px grey pill in the corner with white words: "Sampling", "Waiting for you", "Running", "Stopped", then green "Done".
- While it sends, the first 5 or the rest, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- 18px under the head one figure: how many are done, large (34px, semibold, tabular digits), and beside it on the same baseline, in grey, 13px, "of 1,200 sent".
- Under it the meter, which is the picture of the idea: one small cell per sample item (12 by 8px, radius 2.5, 3px apart), then, after a slightly wider gap, one long bar for everything else (8px tall, radius 4, white at 8%). A cell turns white as its item is done, and amber if its item is marked wrong. The long bar stays empty until the rest runs.
- Under the meter a box a shade lighter than the card (white at 5%, radius 12) with one row per sample item, 38px tall, divided by hairlines inset 12px: the name in white, medium weight, then what exactly was done in grey, right-aligned ("Renews 12 Jan · €49.00"), then one mark, 18px. Where the two do not fit on one line each wraps in its share of the row: what the person checks is never cut. While an item is being done its mark is a small turning arc; done, a grey check that draws itself.
- Each row is a button while the card waits. A press marks it wrong: the check becomes an amber ring with a point in it. Another press takes that back. A small dark label over the row's end says what a press does: "Mark as wrong", then "Back to right".
- Under the list one line, 13px, in a row 36px tall. Sampling: "Sending the first 5", grey with a band of light crossing it. Waiting: "Press any that looks wrong", grey. Once one is marked: an amber strip (amber at 9%, amber words, radius 12), "1 of 5 marked wrong".
- Then two keys side by side, 40px: "Stop here", a quiet raised key, and the white key. With nothing marked it says "Run the other 1,195". With something marked, the same key says "Sample 5 more" and takes a new sample instead: the rest never runs over a sample that was marked wrong. On both, and on each row by itself, the second click of a double click, a held Enter, a press within 400ms of the key changing and any press while the app still works on the answer are ignored.
- Running: the list and the keys fold away, the line says "Sending the other 1,195" with the band of light, the figure climbs and the long bar fills at an even speed.
- Done: the meter folds away too (a bar is for a run still going), and the line becomes a green check that draws itself and "All 1,200 sent".
- Stopped: the same fold, and the line says "Stopped after the sample. 1,195 were not sent."
- Keyboard: Tab goes through the rows, then Stop here and the white key. Each row is a toggle (pressed means marked wrong) and shows its label at once. When the list and keys fold away, the keyboard goes to the pill. A screen reader hears the line each time it changes, never the climbing figure.
- On a card under 380px what was done goes on a line under the name; under 340px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). Rows follow 36ms apart.
- A check draws in 320ms. A cell changes colour over 320ms.
- The list, the keys and the meter each close on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) while their content fades in 140ms.
- New words in the pill, the line and the white key rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never let the rest run while something in the sample is marked wrong.
