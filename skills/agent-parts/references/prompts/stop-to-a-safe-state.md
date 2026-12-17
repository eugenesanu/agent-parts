# Stop to a safe state

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Stop does not cut the agent off mid-item. It finishes the one in hand, shows where things stand, and lets you go on or go back.

**Use when:** An agent works through a batch, and a stop halfway could leave a record half-changed.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/stop-to-a-safe-state.json`
- The files it adds: `components/agent-parts/safe-stop.tsx` and `safe-stop.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/stop-to-a-safe-state/

## What it does

- Gives each item its own cell of a slim bar (one joined bar past 24), so the run reads at a glance: done, in hand, not started.
- On Stop, finishes the item in hand first, and the key says “Stopping” until it has.
- Then says where things stand, right under the cells: how many are done, how many were never touched.
- Makes one promise in words: nothing was left half-done.
- Turns Stop into Resume and opens Undo next to it, or under it on a narrow card. Undo drains the cells back, the last one first, and counts what is left to put back.
- Ignores the second press of a double click, so a fast double press on Stop never resumes the run.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "stop to a safe state" card for an AI agent product.

An agent works through a batch, one item at a time. A stop that cuts it off mid-item can leave a record half-changed. This stop finishes the item in hand, says where things stand, and lets the person go on or go back.

- One dark card. A title ("Plan change"), a quiet pill in the corner ("Running", "Stopped", "Undone", and "Done" in green; "Stopping" and "Undoing" are said by the key alone, so the pill keeps the state before them), and under the title, in grey, what the run does ("Moving customers to Pro annual"). No amber and no red anywhere: a stop is not an alarm.
- While the agent runs, stops or undoes, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- The centre of the card is one slim bar cut into cells, one for each item (12 here): 6px tall, rounded ends, 4px between them. A cell that is not started is a faint track. The one in hand fills from the left at an even speed as progress is reported. A finished one is flat soft white. The bar is a reading, not a control: no gradient, no shadow, nothing raised, so it never looks like a key. Cells suit up to 24 items; past 24 they join into one bar of the same look, filled to the share that is done.
- Under the cells, one row that never wraps. While it works: at the left the item in hand in shimmering grey ("Moving Anna Keller"), at the right the count ("7 of 12"), where only the digit that changed moves. A name too long for the row ends in "…" before the count, which keeps its room, and the whole name shows on hover.
- At the foot, one full-width key: a small square and "Stop". It is a raised key: a soft gradient lit from above, a fine light edge on top, a short soft shadow.
- Stop pressed: the key keeps its look and only its words change ("Stopping"), the line reads "Finishing Anna Keller first", and that cell fills to its end. Nothing else starts.
- Stopped: the row under the cells becomes the summary, placed like a legend. At the left, under the lit cells, in white: "8 moved". At the right, under the empty ones, in grey: "4 not started". Words too long for the row both end in "…", in step. Under the keys, one grey line: "Nothing was left half-done." It sits under them so the keys stay where the pointer is while it comes and goes.
- The key comes back up as "Resume" (its square turns into a triangle) in the same place and at the same width, so it is where the pointer left Stop. A second key of the same size and weight opens under it, 8px down: "Undo the 8". A label too long for its key ends in "…", and its mark stays in place.
- Resume: the Undo key folds away, the first key reads "Stop" again, and the run goes on to "Done".
- Undo: the Resume key folds away, the Undo key moves up into its place and its words change ("Undoing"), and the lit cells drain back to empty, the last one first, while the line names each item ("Putting back Sofia Rossi") and the count at the right says what is left ("5 left"), so a falling number never reads as progress. At the end the keys fold away and the line reads "8 put back"; the pill already says "Undone". A card drawn straight on Undone, that never saw the stop and is given no count, reads "Everything was put back." instead.
- Leave out the undo handler when finished items cannot be put back: then there is only Resume.
- One key is Stop, then Stopping, then Resume, and the stop lands by itself, so the end of a double press on Stop must not resume the run, and on Resume must not stop it again: ignore the second click of a double click, a held key's repeats, and any press within 400ms of the last press or of the key changing its meaning.
- Keyboard: Tab reaches each key in reading order, with a 2px ring at 50% white, 2px out. When a key that holds focus folds away, for whatever reason, focus moves to the pill (focusable, no ring), never to the page, and a Space pressed there does not scroll the page.
- Screen reader: the pill is the one status line. Past its word it carries hidden words, said once as each state lands: "Stopped. 8 moved, 4 not started. Nothing was left half-done.", "Undone. Everything was put back.", "Done. 12 moved". The items in between are not read out.
- Width: the card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.

Motion, the part that matters here:
- A cell's fill moves at an even speed between two reports of progress (200ms, linear), so it glides instead of stepping. A drained cell empties the way it filled.
- A key opens and folds away by its height on one curve (cubic-bezier(0.23, 1, 0.32, 1), 440ms); the one that leaves also fades in 140ms. Text on a key swaps with a 6px slide while the key's label eases to its new width.
- When the line under the cells says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- Each block that comes or goes (the promise line, the keys) first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- A press answers at once: the key shrinks to 0.97 and its shadow closes up. Nothing bounces or runs past its place.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

The rule that must not be broken: a stop never cuts an item off halfway. It lands only between two items.
