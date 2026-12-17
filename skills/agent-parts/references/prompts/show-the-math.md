# Show the math

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A figure the agent worked out, with the working under it and what it ruled out folded away. Count a line back in and the figure rolls.

**Use when:** An agent works out a number someone will pay, charge or sign: a fee, an invoice, a refund, a quote.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/show-the-math.json`
- The files it adds: `components/agent-parts/show-the-math.tsx` and `show-the-math.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/show-the-math/

## What it does

- Shows the figure big, and under it every line that adds up to it: what it is, what it adds, how it was worked out, and the rule it comes from.
- Keeps what the agent ruled out folded away at the foot, each with why in one line. A wrong figure hides in what was left out more often than in what was counted.
- A line opens on its rule, quoted in the type of the document it comes from, and one key: “Leave it out”, or “Count it”.
- A line that moves folds out of one list and into the other, and only the digits of the figure that change roll.
- Once a person has changed the working, one quiet line says what the agent’s figure was, with a way back to it.
- Lines a person moved say so: “Added by you”, “Left out by you”.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "show the math" card for an AI agent product: a figure the agent worked out (what we owe a supplier for November), with the working under it.

The usual way is one number in the chat, or a number with a long paragraph of reasons. Nobody can check it, and the mistake is often a rule the agent left out, which no answer mentions. Show every line that adds up to the figure, and keep what was ruled out one press away.

- One dark card with large round corners. At the top what the figure is in white ("Owed to Halden Freight") and one grey line under it ("November · invoice HF-1182").
- Under them the figure, big (32px, semibold, tabular numbers): "€11,336.40". It is the only big thing on the card. When it changes, only the digits that change roll.
- Then the working: one line per thing counted. A line is two lines of text: what it is in white with what it adds at the far end ("Fuel surcharge" … "€806.40"), and under them in grey how it was worked out ("8% of €10,080.00") with the rule it comes from in faint monospace after it ("§4.3"). No table borders, no sum line: the figure above is the sum.
- A line is a button. A small chevron after its name points down, is always there, and turns over while it is open. It opens to a darker box with no border: the rule, quoted word for word in the card's own type, with its number in small monospace before it. Under the quote one small raised grey key at the right: "Leave it out".
- At the foot, "Ruled out 3" in grey with a chevron that points down, is always there, and turns over when open. It opens the lines the agent left out, the same lines stepped back to grey, each with why in place of the working ("For a delivery over 2 hours late. The tracking shows none.") and what it would add, in faint type ("−€240.00"). One opens to its rule, what it would be ("1 delivery × −€240.00") and "Count it".
- A line that moves folds out of one list and into the other, in the same order, and the figure rolls to the new sum. The count of ruled-out lines rolls too.
- "Leave it out", "Count it" and "Reset": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.
- Once a person has changed the working, one faint line under the figure says what the agent's figure was ("Agent said €11,336.40") with "Reset" after it as a small raised key (28px, radius 8) with an undo icon. Moved lines say so after their rule: "Added by you", "Left out by you".
- On a card narrower than 380px the figure gives up a little size. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px, then the figure and the lines fade in with a 6px rise, 36ms apart.
- Lines open, fold away and fold in on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms; 320ms when closing).
- A rolling digit comes in from below when it rises and from above when it falls, in 320ms, and the old one leaves in 140ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
