# Risk-tiered approval

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Small actions run on their own. Only the risky one stops and waits for you.

**Use when:** An agent does many things a day and people have stopped reading what they approve.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/risk-tiered-approval.json`
- The files it adds: `components/agent-parts/risk-tiers.tsx` and `risk-tiers.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/risk-tiered-approval/

## What it does

- Sorts every action into a tier, so most never ask.
- Names the rule that stopped the one that waits.
- Gives Approve and Decline the same weight, so the layout never pushes toward yes.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "risk-tiered approval" panel for an AI agent product.

People approve almost everything they are asked and rarely read it. So ask less: sort every action the agent takes into a tier, and stop only for the risky one.

- One dark card. Its title counts the day's actions ("Today, 41 actions") and a corner pill reads "Running", steps aside while an action waits (the amber box below says so), and comes back as "Done" in green.
- Two quiet rows for the tiers that never stop: "Ran on its own" and "Told you after". Each has a round icon, the latest action in that tier as its second line, and a count at the right that ticks up as actions land. When a count changes only the digit that changed rolls, in the row and in the title; the latest action fades across to the next one in place. Nothing else moves.
- When a risky action arrives, a box opens under the rows, the card's grey tinted 9% with amber: the label "Waits for you" in amber, the action in full, wrapped and never cut ("Refund €1,240.00 to Northwind Ltd"), then the rule that stopped it ("Over your €500 limit").
- Two raised dark keys side by side (40px, radius 12), "Approve" and "Decline", with exactly the same weight and width. Neither is the light one.
- What is at stake hangs under the box on a strip of the same shape: "Cannot be undone", centred, in red on a faint red tint. The amber box sits on it, raised, with a soft shadow that falls on the strip.
- One press decides, once: the second click of a double click, a held Enter, a press within 400ms of the box opening and any press on either key while the app still works on the answer are ignored.
- After a decision the amber box folds away and a third row takes its place: "Approved by you" with what happened, or "Declined by you" with "Nothing was sent".

No dot before the amber label, no dots in the pill.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
