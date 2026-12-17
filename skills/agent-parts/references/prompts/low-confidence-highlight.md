# Low-confidence highlight

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent marks what it is not sure of. You settle each one with a click and leave the rest alone.

**Use when:** An agent reads or fills many fields, most of them right, and a person checks the result.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/low-confidence-highlight.json`
- The files it adds: `components/agent-parts/low-confidence.tsx` and `low-confidence.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/low-confidence-highlight/

## What it does

- Leaves what it is sure of as plain text, so the eye goes only where it is needed.
- Offers both readings as keys of the same weight, and a way to type a third.
- Lights only what is in doubt: the one digit or the one word where the two readings differ. Nobody has to compare them letter by letter.
- Says why it is not sure in a few words under the keys, amber until you settle it. Nothing under them moves.
- Counts what is left in the corner, and lights Save once nothing is.
- Until it is saved, a settled value can be opened again with a click, so a slip is not final.
- Saved, the card folds into one row, “Invoice saved”, that opens on a press.
- On a phone or a narrow card the label goes over its value, so both readings stay whole.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "low-confidence highlight" card for an AI agent product.

An agent has read a document into fields. Most are right. Checking all of them teaches people to check none, so mark only what the agent is not sure of and ask for one click there.

- One dark card. A title ("Invoice"), where it was read from in grey under it ("Read from invoice-0412.pdf"), and a corner pill that counts what is left in amber ("2 to check"), then turns green ("All checked").
- The fields are rows: a grey label at the left, the value at the right. A field the agent is sure of is plain text and nothing else. No confidence numbers.
- A field it is not sure of shows, in place of the value, both readings as two raised keys of exactly the same weight and width ("14 Mar 2026", "14 May 2026"), and a small pencil key to type a third, named "Type it" over it under the pointer. The row has no tinted box round it: the rows keep one even rhythm.
- When either reading is too long for half the row, each key takes a row of its own and its words wrap. Two long readings often differ only at the end, so no reading, value or label is ever cut with dots.
- The highlight is on the part in doubt only. Work out where the two readings differ and mark just that part in each key, as with a highlighter: pale amber letters (a quarter amber, the rest white, so they stand at 7 to 1 on it) on a soft amber mark with 2px corners that spreads 2px past the letters without taking room. Among digits it is the digits that differ ("€1,24" then a marked "0" then ".60", against a marked "8"). Inside a word it is the whole word ("Mar" against "May", not "r" against "y"). The rest of the reading is plain white. With only one reading, the whole value is marked.
- Under the keys, in the same amber as the marks, why it is not sure, in a few words ("The month is smudged in the scan."), so the note reads as belonging to the marked part.
- A click on a reading settles the field: the keys fade into the plain value in place, a small green check draws itself beside it and the count drops. The reason goes from amber to faint grey and keeps its line until the card is saved, so the next field and Save stay where they were. The value that comes in under the pointer takes no press for 400ms, so a double click does not open the field again.
- The pencil swaps the keys for a text field with the agent's guess selected, a confirm button and a way back, small 24px icons named "Use this" and "Back to the choices" under the pointer. Enter confirms, Escape goes back. The field is 16px on a touch screen, so a phone does not zoom in.
- A settled value is a quiet button. Until it is saved, a click opens the choices again, so a slip is not final.
- "Save" is one wide key under the fields: quiet grey while something waits, a lit white key once nothing does. Pressed too early it does not save: the fields that still wait light up once and the keyboard goes to the first of them. Nothing shakes.
- After a choice the keyboard focus stays on the row, on whatever took the pressed key's place.
- Saved: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Invoice saved" in medium, and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the fields, now plain text under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row.
- On a card narrower than 380px (a phone, a side panel) the label goes over its value, so both readings and a long value keep the whole width and nothing is cut short. Size it by the width of the card, with a container query, not by the screen.

Motion, the part that matters here:
- The value, the keys and the text field share one cell and fade into each other in place (out in 140ms, in over 320ms), so a row never jumps sideways.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces or runs past its place.
- The reason changes colour in place, over 320ms.
- The count in the pill swaps with a 6px slide and the pill eases to the new width.
- Saved, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- A press answers at once: a key gives 3% and its shadow closes up.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
