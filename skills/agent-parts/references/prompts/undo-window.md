# Undo window

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent acts on its own, tells you, and gives you ten seconds to take it back.

**Use when:** An action is cheap to reverse for a moment, so asking first would cost more than it saves.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/undo-window.json`
- The files it adds: `components/agent-parts/undo-window.tsx` and `undo-window.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/undo-window/

## What it does

- Says what was done, in the past tense, with the one detail that matters.
- Counts down on a dial and stops the clock while your pointer is on it.
- After the window the button leaves, so nothing promises an undo that no longer works.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "undo window" bar for an AI agent product.

The agent has just done something on its own. The bar says so and gives the person a short time to take it back.

- One dark bar: a round dial at the left, two lines of words, one button at the right.
- The words say what was done in the past tense ("Refund sent to Anna Keller") and the one detail that matters ("€48.00 to Visa ending 4421").
- The dial is a ring that drains over ten seconds with the seconds left in its middle.
- The clock stops while a mouse pointer or the keyboard focus is on the bar. A tap on a phone does not stop it. It also stands still while an undo is being carried out, so the window never closes under it.
- "Undo" is the only button: a small raised key (28px, radius 8) with an undo icon. Pressing it swaps the words to "Refund undone" and "Nothing left the account", the dial to an undo icon, and the key to "Redo" with a redo icon, which opens a new window. The key turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored.
- When the window runs out, the dial becomes a green check, the second line reads "Can no longer be undone", and the button's column closes so the words take the room. Never leave an Undo button that no longer works.
- On a narrow bar (366px or less, as on a phone) the dial is 28px with its number in 12px, and Undo and Redo drop their icons, so the words keep the room.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
