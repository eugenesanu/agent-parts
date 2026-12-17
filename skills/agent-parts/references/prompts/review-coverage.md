# Review coverage

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A batch the agent prepared, with a bar of what you actually opened. Flagged ones first, then a spot check, then approve.

**Use when:** An agent prepares many small actions at once, and a person approves them in one press.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/review-coverage.json`
- The files it adds: `components/agent-parts/review-coverage.tsx` and `review-coverage.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/review-coverage/

## What it does

- Draws the batch as one slim bar, a cell for each item. A cell fills in white once you have opened it, so the bar shows what you looked at, not what the agent did.
- Says it once, under the bar: “You opened 4 of 28”.
- Flagged items are amber and have no call yet. The main key opens them first (“See the 2 flagged”) and turns into “Pay 27” once each has a call.
- Pay or hold sits on a small switch in the open row. Held, the row’s dot and cell turn red and its amount is struck through.
- A quiet key opens three at random from the ones nobody opened: a cheap check, not a read of all 28.
- The success line keeps the coverage with the decision: “You opened 9 of 28, 3 of them at random.”
- A cell names its item under the pointer, and a press opens that row.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "review coverage" card for an AI agent product: a batch of small actions the agent prepared (28 supplier invoices matched to orders), approved by a person in one press.

The usual way is a long list and an "Approve all" button. Nobody opens 28 invoices, so the approval says nothing about what was looked at. Show what the person actually opened, make them look at the risky ones, and give them a cheap spot check instead of a full read.

- One dark card with large round corners. At the top what the batch is in white ("Supplier invoices") and one grey line under it ("November · €43,935.70, matched to orders by the agent").
- Under them one slim bar, 8px tall, cut into one cell per item with a 3px gap. The bar is a reading, not a control: nothing in it is raised. A cell nobody opened is a faint track. Opened, it fills from the left in flat soft white. Flagged by the agent and still waiting for a call, it is amber; held back, red. Under the pointer a cell grows 3px up and down and lights while the others dim, and names its item in a small near-black label with a solid edge. A flagged item adds why in a few words under its name, in amber ("€40.00 over the order"). Near either end of the bar the label grows inward, so it stays on the card. A press opens that row.
- One grey line under the bar: "You opened 4 of 28". Only the digit that changes rolls.
- Then the list, about seven rows tall, scrolling inside the card with no scrollbar and a soft fade at its foot. The fade is there only while more rows wait below: at the end of the list it goes in 200ms, so the last row is never dimmed. A row is a small dot in the same state as its cell, the supplier's name, and the amount in grey at the far end. A small chevron after the name points down, is always there, and turns over while the row is open.
- A row opens to a darker box with no border: what the agent was unsure of in amber, if anything ("The invoice is €40.00 over the order."), then labels and values in two columns (Order, Received, Match), and at the right a small switch on a sunk track, "Pay" and "Hold", with a raised piece under the call in force. A flagged item has no call yet, so no piece is raised. Held, the piece is tinted red, the row's dot and cell turn red and its amount is struck through. Opening a row is what counts as seen. A row that opens near the foot brings the list down with it as it grows, so its whole box ends up in view, clear of the fade, without a scroll by hand.
- Two keys at the foot. A raised grey one, "Check 3 at random", opens three rows nobody has opened yet and marks each "At random" in faint type after the name. A lit white one says what it will do: "See the 2 flagged" while a flagged item has no call (a press opens them and glides the list to the first), then "Pay 27" once each has one. Never disabled: the words change instead. When nothing is left to spot check, the grey key gives its room to the white one. On both, the second click of a double click and a held Enter are ignored. While the payment is on its way, a spinner stands in the white key's place and the Pay and Hold switches wait.
- Paid: the list fades, the card eases to a shorter height and shows a green check in an 80px circle, "27 invoices paid", and one grey line that keeps the coverage with the decision: "1 held back. You opened 9 of 28, 3 of them at random."
- On a card narrower than 380px the keys stand one over the other; under 440px the switch goes under the facts. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px, then the bar, the line and the rows fade in with a 6px rise, the rows 36ms apart.
- A cell fills from the left in 440ms. Rows open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and close in 320ms; the list glides to the first row a key opened.
- The words of the white key swap: the old ones leave upward as the new ones rise in.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
