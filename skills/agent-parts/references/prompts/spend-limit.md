# Spend limit

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent has spent against its limit, as one figure and one meter. Before a step that would go over, it stops and asks, and the meter shows how far over that step would land.

**Use when:** An agent’s work costs money as it goes: model calls, searches, paid data. Someone set a limit, and the agent should never find out it was too low by spending past it.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/spend-limit.json`
- The files it adds: `components/agent-parts/spend-limit.tsx` and `spend-limit.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/spend-limit/

## What it does

- Shows one figure, spent of limit, and one meter. The limit is a mark that stands taller than the bar.
- Stops before the step that would go over, not after it, and says what that step costs and by how much it is over.
- Draws the waiting step on the meter, hatched because it is not spent yet. The meter makes room, and what lies past the limit’s mark is amber.
- Offers higher limits in a switch beside the keys. Pick one and the meter answers at once: the mark moves and the amber goes.
- The main key always says what it will do: “Allow this step” keeps the limit, “Raise to €10.00” changes it.
- “Stop here” ends the run and says that nothing more was spent.
- Takes money as numbers and writes it through one function, so your app sets the currency and the format.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "spend limit" card for an AI agent product.

An agent's work costs money as it goes: model calls, searches, paid data. Someone set a limit. The usual way shows a bar that fills up and a red error once the limit is passed, when the money is already gone. Stop before the step that would go over, show how far over it would land, and let the person stop, allow that one step or raise the limit.

- One dark card, 420px wide at most, radius 20, padding 20. Head: whose budget it is in white, 15px semibold ("Research agent"), the job under it in grey, 13px ("Comparing 42 suppliers"), and a 24px grey pill in the corner with white words: "Running", "Waiting for you", "Stopped", then green "Done".
- 18px under the head one figure: what was spent, large (34px, semibold, tabular digits, "€4.20"), and beside it on the same baseline, in grey, 13px, "of €5.00". Say it once: no second count anywhere.
- Under it a meter, 8px tall, radius 4, the track white at 8%. What was spent is a white fill from the left. The limit is a white mark 2px wide that stands 4px taller than the bar at both ends, with a thin gap of card colour round it.
- While nothing waits, the limit's mark stands at the bar's right end: the bar is the limit.
- When the next step would go over, the agent stops before it. The meter makes room: its scale grows to what was spent plus the step, so the mark moves left and the step is drawn past the fill as a hatched stretch (fine diagonal lines, because it is not spent yet). When it reaches past the mark, the hatching is amber.
- Under the meter one line, 13px, in a row 36px tall. Running: the step in hand in grey with a band of light crossing it ("Checking delivery terms"). Asking and over: an amber strip (amber at 9%, amber words, radius 12): "The next step costs about €1.40, €0.60 over the limit." Asking with a picked limit that covers the step: the same strip in quiet grey: "The next step costs about €1.40. It fits under €10.00." Stopped: grey, "Stopped at €4.20. Nothing more was spent." Done: a green check that draws itself and the result in white.
- While it asks, a block opens under the line. First a row with "Limit" in grey at the left and a segmented switch at the right: a sunk track with a raised thumb, one option for the limit in force and one for each higher limit on offer ("€5.00", "€10.00", "€20.00"). Picking one moves the mark on the meter and rewrites the strip at once. 12px under it two keys side by side, 40px: "Stop here", a quiet raised key, and the white key, whose words say what it will do: "Allow this step" while the limit in force is picked, "Raise to €10.00" otherwise.
- One press spends once: the second click of a double click, a held Enter and any press on either key while the app still works on the answer are ignored.
- Allowed: the block folds away, the hatched stretch goes, the run carries on and the figure climbs. If the limit was raised, "of €5.00" becomes "of €10.00" and the mark is the bar's end again. If only the step was allowed, the figure may read "€5.60 of €5.00" and the fill runs past the mark: that is the truth, show it.
- Money comes in as numbers, since the part draws the meter from them, and is written through one function the app can replace, so the app sets currency and format.
- Keyboard: Tab goes through the limits, Stop here and the white key. When the block folds away, the keyboard goes to the pill. A screen reader hears the request once, with the amounts, and never the climbing figure.
- On a card under 380px the switch takes the whole row under its label; under 340px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The fill and the limit's mark move by transform in 440ms on the same curve. The hatched stretch is cut by a clip, not scaled, so its lines keep their pitch; it fades in over 320ms and out in 140ms.
- The switch's thumb slides in 320ms. New words in the pill, the line and the white key rise 5px and fade in (320ms).
- The block opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never ask after the money is spent: the stop comes before the step that would go over.
