# Source-linked claims

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Every claim in an answer opens the passage it came from. A line with no source says so.

**Use when:** An answer carries numbers or names somebody will act on.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/source-linked-claims.json`
- The files it adds: `components/agent-parts/sourced-answer.tsx` and `sourced-answer.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/source-linked-claims/

## What it does

- Puts a numbered chip after each claim. Hover the words or the chip to peek, click to keep the card open.
- Shows the passage word for word, with the part that carries the claim lit up.
- Marks a line the agent could not back, and counts those lines under the answer.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "source-linked claims" answer for an AI chat.

An answer is only as good as what backs it. Tie every claim to the passage it came from, and say plainly when a line has nothing behind it.

- The answer is plain text, typed out with a caret. After each claim sits a small numbered chip, drawn in line with the text, with as much air over it as under it inside the claim's highlight. Sources are numbered in the order the answer first uses them.
- Hover a claim, its words or its chip, to peek at its source; the peek closes 220ms after the pointer leaves, and stays while it is on the card, so the link can be reached. Click the claim to keep the card open. A second click on the claim, Escape, or a click outside closes it. The card has no close button.
- While a card is open, its claim is lit in the text so the eye ties the sentence to the proof.
- The card hangs right under its chip, kept inside the answer's width: an icon in a tinted square, the file or system ("Q3 report.xlsx"), where in it ("Summary sheet, row 12"), the passage word for word in a grey box with the part that carries the claim lit up, and an "Open source" link.
- A line the agent could not back gets a dashed amber underline and an amber chip that reads "No source". Its card says "Nothing it read says this. Treat it as an opinion until it is checked." and offers "Ask it to check".
- Under the answer: "Checked against 3 sources" and, in amber, "1 line has no source", which opens that line's card. The line holds its room unseen while the answer types, so nothing moves.

Motion: the answer types at 12ms a letter, the card drops in 4px from its chip (200ms), and the line under the answer fades in with a 6px rise (440ms). Honour prefers-reduced-motion.
