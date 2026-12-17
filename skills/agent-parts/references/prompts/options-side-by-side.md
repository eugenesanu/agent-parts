# Options side by side

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent found a few ways to do it and lays them side by side, the same facts on the same rows, with a Pick key under each. Its own lean is marked, never picked for you.

**Use when:** The agent found two to four real options (quotes, plans, times, suppliers) and the choice is the person’s: price against speed, cost against risk.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/options-side-by-side.json`
- The files it adds: `components/agent-parts/side-options.tsx` and `side-options.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/options-side-by-side/

## What it does

- Puts the options in columns and the facts on rows, so every value stands level with the ones it is weighed against.
- Draws the best value in each row green and the rest soft, so the strengths read at a glance. A screen reader hears “best” after it.
- Marks the agent’s lean with a small grey “Suggested” and says why in one sentence under the card. Nothing is picked for you.
- Gives every option the same Pick key, so the layout never pushes toward one.
- Lifts the column under the pointer or the keyboard a little, so the eye can read down it.
- Picked, the card folds into one row, “Rail €356”. A press opens that option’s facts and what happens next.
- Change, at the end of the row, puts all the options back.
- On a phone the labels go over their rows as small captions, and the options stay side by side.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "options side by side" card for an AI agent chat: the agent found a few ways to do something and lays them out to choose from.

The agent came back with three quotes for shipping 40 boxes: Road, Rail and Air. The usual way lists them one under another, so the person scrolls back and forth to compare, or the agent picks one and asks "OK?". Here the same facts stand on the same rows, one column per option, with a Pick key under each. The agent may say which one it leans to, but it never picks for the person.

The card:
- At most 600px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. A title, 15px semibold on 24px ("40 boxes to the new shop"), and under it, 2px down, where the options came from in 13px soft grey (rgba(214, 214, 214, 0.62)): "Quotes from Halden Freight, valid until 6 Mar".
- 14px down, one grid for every row, so a value always stands level with its label and its neighbours: a 104px label column, then one equal column per option, 10px padding each side.
- Each column's head: a 24px room for the agent's mark, the name in 14px medium with a 16px filled icon (soft grey) 7px before it, then the price, 4px down, 22px semibold on 28px, tabular figures. Every column keeps the same room for the mark, so the names line up.
- The agent's mark: a neutral pill, "Suggested", 24px tall, padding 0 9px, radius 8, 7% white, 12px medium white. No colour: a suggestion is neither done nor a warning.
- Then one row per fact (Arrives, Tracking, Insured to, CO₂): each at least 40px tall with a hairline above (7% white), 13.5px. Labels are soft grey. In each row the best value is green (#6ee7a0) and medium, the others soft grey; the best price is green the same way. Green says "best here", so the eye finds the strengths without a badge or a box. A row can have more than one best (Tracking: Road and Air both "Live").
- Under the rows, one Pick key per column: a raised key, 40px tall, up to 168px wide, radius 12, 8% white lit a little from above, 14px medium white. All three the same weight: the layout never pushes toward one.
- Under the card, 12px down and lined up with the card's text (20px in), the agent's reason in one sentence, 13px soft grey: "Road is suggested: tracked live and in by Thursday, at a third of the price of air."
- The part takes formatted strings: prices, dates and amounts come as the app writes them.

Lighting a column:
- The column under the pointer, or holding the keyboard, lifts: a 14px-radius tint at 3.5% white with a 3.5% ring runs from the head to the key, fading in 150ms. The eye can read down it. With nothing pointed at, the suggested column rests lifted the same way, so the card has one place to start reading; the tint moves to whichever column the pointer is on.

Pick:
- Picked: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, the option in medium and its price in soft ("Rail €356"), and a faint chevron 6px after the words, with a small raised "Change" key (28px, radius 8) at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the picked option alone under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row.
- Opened, the other columns are gone and the picked one has their room as a plain box of facts: all its values and its price are white, as nothing is left to compare. The mark stays only if the picked option is the suggested one.
- Under the facts the card says what happens next, in 13.5px soft grey: "Next, I book a pallet slot at the rail depot for Mon 9 Mar."
- The reason under the card folds away: it was only for choosing.
- Change puts all the options back exactly as they were, and the keyboard goes back to the key that was pressed.
- The picks and "Change": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.

Narrow (the card under 480px wide; it reads its own width, not the window's):
- The three columns stay side by side. Each label becomes a 12px caption over its row, running the full width with its own hairline, and the three values sit under it. The label column goes to nothing.
- Prices go to 17px on 24px; names to 13.5px; values to 13px. The column tint is off.

Keyboard and screen reader:
- Tab reaches each Pick key in turn; holding focus lights its column. A key's own word does not say which option it picks, so a screen reader hears "Pick Rail", and "Rail is picked. Change" on the key in the row.
- The grid is a table: the option names are column headers, the fact labels row headers. A best value is followed by ", best" for a screen reader, so green is never the only sign.
- One status line says each change once: "Rail picked. Next, I book a pallet slot at the rail depot for Mon 9 Mar." or "Back to all three options."
- Folded columns are inert, and so is all of the card's inside while only the row shows.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)), then fills from the top: the heads, each row 72ms after the one above, the keys last, the reason after them.
- Picked, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- Going back, the card opens in 440ms.
- A press dips the key at once (scale 0.97).
- With prefers-reduced-motion everything changes at once.

The rule never broken: every option looks equally pickable. The agent's suggestion is said, never pre-selected.
