# Decide first, then reveal

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

You make your call before you see the agent’s. Then the two sit side by side.

**Use when:** A person reviews what an agent decided, and seeing its answer first would pull them toward it.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/decide-first.json`
- The files it adds: `components/agent-parts/decide-first.tsx` and `decide-first.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/decide-first/

## What it does

- Keeps the agent’s call off the card until you have made yours.
- Asks for your call first, with every choice at the same weight.
- Shows both calls once you have made yours, and says plainly when they differ.
- On a difference it asks once more, then records whose call stood.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "decide first, then reveal" review card for an AI agent product.

A person who sees the agent's answer first tends to go along with it. So ask for their call first, then show the agent's, and make any difference plain.

- One dark card. Its title is what is being decided ("Refund request"), with a round icon before it and the place in the queue in a corner pill ("3 of 12"). No second title above it.
- Under it one quiet grey box with no border that holds everything to decide by, each fact with its name: "Customer" Anna Keller, "Amount" €48.00, "Bought" 41 days ago, and last the rule, "Policy" Refunds within 30 days, next to the fact it judges. Names in grey in one column, values in white in the next, so the values line up. No facts strung on one line with dots between them.
- "Your call", in white and semibold so it reads as a heading and not as one more fact: two or three buttons side by side with exactly the same weight and width. None is the primary one. A long label takes a second line; it is never cut.
- Before the person picks, the card shows nothing of the agent: no label, no placeholder, no hint of how long its answer is. In a real product the answer is held back on the server until the person decides.
- Once the person picks: their button turns solid with a check and grows over the whole row, and the other choices fold away under it. Room opens under it and "Agent's call" rises in: its pick in semibold, "High confidence" at the right, and one or two sentences of why.
- Same call: keep it quiet. The agent's pick is not written out again. "Same as yours" in green stands at the right of "Agent's call", only the reason shows under it, and one row says what was done ("Refund sent"), with no second line.
- Different call: an amber box opens. "You differ", then "You said Decline. It says Refund.", then two equal buttons: "Keep Decline" and "Switch to Refund". The second click of a double click, a held Enter and a press within 400ms of the box opening are ignored, so nobody settles it before they have read it. After that answer the box folds into a row that records whose call stood ("Declined", "Your call, against the agent's. Logged for review.").
- The last row says what was done, so it shows only once the app has done it. Until then a small spinner stands in the pressed button: in place of the check when the calls agree, in place of the words on "Keep" or "Switch". If it fails, nothing was done and the buttons can be pressed again.
- A decision belongs to its request. When the next request takes the card, it starts with nothing decided and nothing of the agent on it.

No dot before the amber label.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
