# Step states

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Every run as a row of small marks, one for each step, so a list of runs reads at a glance: what is done, what runs, what waits for you.

**Use when:** An agent runs the same steps over many items, and a person watches several runs at once.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/step-states.json`
- The files it adds: `components/agent-parts/step-states.tsx` and `step-states.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/step-states/

## What it does

- Gives each state its own mark: not started, running, waits for you, failed, skipped, done.
- Lines the marks up in one column, so the eye reads down the list, not across each row.
- Says where each run stands in one line under its name, typed in as it changes.
- Keeps amber for the one step a person must do, and puts Approve and Decline under that run's marks.
- Holds the room for those keys from the start, so no other run moves when one asks or is answered.
- Counts the runs that need you in the corner, says when one failed, and turns green when every run is done, or counts the ones a person stopped.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "step states" list for an AI agent product.

An agent runs the same few steps over many items, and a person keeps an eye on several runs at once. Each run is one row, and each step one small mark, so the whole list reads at a glance: what is done, what is running, what failed, what waits for a person.

- One dark card, up to 420px wide, radius 20, padding 20px 20px 8px. Title "Invoice runs" (15px, 600), a grey line under it ("Paying this week's suppliers"), and a pill in the corner (24px tall, radius 8, 12px words). The pill says one thing, in this order: the runs that need a person ("1 needs you", "2 need you"); with none, the runs that failed for good ("1 failed", in red); then the runs still going ("3 running"); then the runs not started yet ("4 not started"); once every run is through, "All done" in green, or "1 stopped" when a person stopped one. With no runs it reads "No runs". Every pill but the red and the green one is the plain grey pill with white words.
- Four rows, split by fine lines. Each row: the run's name at the left ("Halden Freight", 14px, 500), and under it one grey line on where it stands ("Matching 9 payments", "Done in 2 min"). A name too long for its room wraps, so what Approve answers for is read in full; only on a run that never asks does it end in "…", whole on hover. A line may take two lines and then ends in "…" too, except on a run that waits for a person: that one is never cut, so its amount is always read.
- At the right of each row, its steps as a chain of five 18px marks joined by short 8px lines: Fetch invoices, Match payments, Approve, Pay, Send receipts. The chains line up in one column down the card, so the eye reads down the list, not across each row.
- One mark for each state: not started is a faint ring; running, a white arc that turns; waits for you, an amber disc with a pause sign; done, a soft white disc with a tick; failed, a soft red disc with a warning mark (!); skipped, a ring with a short dash. The line that joins two marks lights up once the run has passed the first. A run whose failed step is being tried again counts as running, not failed.
- Amber is kept for the one step a person must do: only the pause mark is amber. The run's line stays grey ("Waits for your approval · €4,200"). Under its marks, at the right, two small raised keys side by side at the same weight (28px tall, radius 8, 13px words, 8px apart, 10px under the marks): "Approve" and "Decline". A screen reader hears each with its run: "Approve: Halden Freight".
- The room for the keys is there from the start: every row that may ask is at least 86px tall at all times, with its words and its marks in the middle. When a run asks, its marks rise 19px and the keys open under them; answered, they go back. No other run moves, so nobody presses the wrong run's key.
- Approved, the keys fold away and the run goes on: the Approve mark becomes a tick, Pay starts to turn. Declined, the Approve mark becomes the skipped ring labelled "Declined by you", Pay and Send receipts stay not started, and the line says "Declined, nothing paid".
- A double click, Enter pressed twice or a held key answers once: any press within 400ms of the last one is ignored, on whichever run's key it lands, so a second Enter can never answer the next run too. The pill then says to a screen reader what was done, as a sentence before its count, once the app has carried it out: "Halden Freight declined."
- Pointing at a mark shows its step and state in a small dark label over it ("Approve · Waits for you", "Approve · Not needed, under €1,000"). The label is centred on its mark unless that would carry it past the card's edge; then it lines up 16px inside the edge. A label wider than the card less 32px wraps.
- Keyboard: each run's chain is one Tab stop, on the step where the run stands. Left and Right, Home and End walk its marks, and the focused mark shows its label at once, with a ring. Then come the run's keys. When a key that holds focus folds away, for any reason, or its row goes, focus moves to the corner pill (no ring, it is not a control; Space there does not scroll the page), never to the page and never to another run's key. Screen readers hear each step and its state in words, and the pill says each change once.
- Narrow card: under 340px of room the marks keep to the name's row and the line runs under both. The keys then share a row of their own under the line, in halves, and a row holds 104px. Under 300px the name takes the whole row, the marks go under it (still one column down the list), and a row holds 130px.

Motion:
- A mark that changes draws itself in: it grows from 60% in 320ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)), and its tick or warning mark draws on as a stroke in 320ms, 120ms later. A failed mark gives one small shake (2px, 440ms). A mark that waits for you starts a brighter amber (45%) and settles to its 17% fill in 900ms, once, then holds still; no halo. Marks already there when the card appears just sit.
- When a run's line says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- The rows rise 6px into place one after the other, 36ms apart, when the card appears. When the corner's words change, the new ones rise 6px in 320ms after a 60ms wait.
- The keys open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) inside the room their row holds, and rise 6px into it: a 320ms fade and a 440ms rise, both after an 80ms wait. Leaving, they fade in 140ms and the marks settle back in 320ms.
- A press answers at once: the key shrinks to 97%. Labels over the marks wait 400ms under a mouse, then the next one shows at once until the pointer has been away for 300ms, and never show under a finger.
- With prefers-reduced-motion everything changes at once.

The rule: never count a run that failed for good as running, and never say "All done" while a run is still to start.
