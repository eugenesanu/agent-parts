# Review findings

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent found, as a list in the chat. Pick what to fix, press once, and watch the fixes go in one by one.

**Use when:** An agent reviews work and comes back with several things it can fix itself.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/review-findings.json`
- The files it adds: `components/agent-parts/review-findings.tsx` and `review-findings.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/review-findings/

## What it does

- Lists each finding in one line, worst first, with its file under it and the reasoning one click away.
- Says how bad each one is in one colour-coded word at the end of its row: Critical in red, Bug in amber, Nit plain.
- Counts the findings still open in a small number beside the title. It rolls down as the fixes land.
- Starts with every finding ticked. Untick what the agent should leave alone, and the button counts along.
- Never greys the button out. Fix turns into Stop while the fixes run, then into “Fix the other 2”.
- Fixes one at a time: the row in hand is lit, its box turns into a spinner, then a drawn check and what changed.
- Folds away what was not picked, and says how many were left as they are.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "review findings" card for an AI agent chat.

An agent has reviewed some work and found several things it can fix itself. The card lists them like tasks, lets the person choose, and then shows the fixes going in one by one. It sits in the chat, under a line from the agent.

- One dark card. Title "Code review" with a small number beside it: a 22px badge (radius 8, white at 10%, 12px semibold) that counts the findings still open. It follows the list, rolls down one digit at a time as the fixes land, and leaves at none.
- While the fixes go on, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms, also when Stop is pressed. With reduced motion it stands still.
- The corner is empty until the fixes start. Then a quiet pill says how far they are: "Fixing 2 of 5", then "5 fixed" in green.
- One row for each finding, worst first: a mark at the left, what is wrong in one line of white text, and under it the file in small faint monospace. No group headings, and no cut-off finding: a long line wraps.
- At the end of the row, level with the finding and just before the chevron, one word says how bad it is, colour coded and nothing else: "Critical" in red (#ff8a7e), "Bug" in amber (#f5b544), "Nit" in the text colour. 12.5px semibold. No icon, no pill, no dot.
- A small chevron pointing down at the right of a row opens one or two grey sentences under it: what is wrong and what the fix does. Open, it points up. It is a bare 24px button named "Details" beside it under the pointer.
- Before the fixes start, the mark is a box to tick. Every finding starts ticked: a small soft grey box with a white check that draws itself, quiet enough that the findings stay the loudest thing in the row. A press on the row unticks it: the box goes hollow and the line goes grey.
- At the foot, two keys side by side. The main one is a lit white key that counts what is ticked: "Fix all 5", or "Fix 4". The second is a plain raised key, "Walk through", for the person's own diff view.
- The main key is never greyed out. With nothing ticked it reads "Pick what to fix", goes plain, and a press lights the empty boxes once.
- Fix pressed: the second key folds away and the main key takes the row. It turns from white to a plain key, a small square grows in at its left, and it reads "Stop". Rows that were not ticked fold away, and one faint line with a small chevron says "1 left as it is". A press on that line opens it and lists what was left out, in grey.
- The main key turns from Fix to Stop under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored.
- The boxes turn round: each becomes a small ring. Then the fixes go one at a time, top to bottom. The row in hand is lit a little, its ring is a spinner, and a band of light crosses its file name. When it is done the spinner becomes a drawn check, the line goes grey and is struck through, and the word for how bad it was gives way, in the same place, to what changed in faint monospace ("+6 −2").
- Stop pressed: the key keeps its look and reads "Stopping" until the fix in hand is done. Then the pill reads "3 of 5 fixed", the key is lit again and reads "Fix the other 2", and the second key comes back as "Review changes".
- All fixed: the main key folds away and "Review changes" takes the row.
- Once the fixes have started, a press on a row opens its detail, because there is nothing left to tick.

Motion, the part that matters here:
- The box turns into the ring by its corner radius (320ms, cubic-bezier(0.23, 1, 0.32, 1)) while it shrinks to 87.5%. Checks draw themselves along their path. The strike through a fixed line is 1px and draws from left to right in 480ms, a beat after the check.
- Keys change width by flex-grow on the same curve (440ms); the one that leaves also fades in 140ms. When a key or the pill changes to another text, the old one leaves with a 6px slide and the box eases to the new width. When only a number in it changes ("Fix all 5" to "Fix 4", "Fixing 2 of 5" to "Fixing 3 of 5", the number beside the title), the words stay put: the digit alone rolls like a counter, in from above when the number falls, and a word that goes ("all") closes its own width.
- A row that folds away, a detail that opens and the line about what was left out all move on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- Rows come in one after the other when the card arrives, 36ms apart, and the keys come in after the last row. The agent's line above the card is typed out first, with a caret.
- A press answers at once: the key gives 3%, the box dips to 90%. Nothing bounces or runs past its place.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
