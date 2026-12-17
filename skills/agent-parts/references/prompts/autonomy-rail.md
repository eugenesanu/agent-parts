# Autonomy rail

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A knob rolls along a rail to set how much the agent does alone. The list under it shows what that means.

**Use when:** The same choice as the autonomy dial, in a panel or a sidebar with little height to spare.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/autonomy-rail.json`
- The files it adds: `components/agent-parts/autonomy-dial.tsx` and `autonomy-dial.css`, with the kit beside them
- Its prop `shape="rail"` draws the rail. Without it you get the autonomy dial.
- Live, in every state: https://agentsparts.com/autonomy-rail/

## What it does

- Puts every level on one rail, from suggesting to acting alone, in a third of the dial’s height.
- Rolls the knob one full turn from stop to stop, so its mark always lands on the level’s name.
- Shows what each level means for real actions, and keeps asking before what cannot be undone.
- Lets one action be set by hand from a menu at the end of its row. It keeps that when the knob moves.
- Moves by drag, by a press on the rail or a level’s name, and by the arrow keys.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "autonomy rail" for an AI agent product.

One control sets how much the agent does without asking, and the list under it shows what that means for each kind of action. It is a knob that rolls along a rail, for a panel or a sidebar with little height to spare.

- One dark card. Its title is "Autonomy", with the agent's name in quiet text at the right.
- A dark groove as wide as the card, 40px tall with fully round ends, holds a row of fine ticks with a taller one at each of four stops. The ticks are lit from the start of the rail up to the knob.
- A round knob, 56px, rides in the groove and stands a little proud of it: a soft gradient lit from above, a fine grip ring, a sunk face with the level's number, and one small white mark at its foot. The number rolls like a counter: going from 1 to 3 it passes 2, and its window fades at the top and bottom so no digit is cut by a hard edge.
- The knob rolls: its grip and its mark turn one full turn from each stop to the next, so the mark always lands pointing down at the name under it. The light on the knob stays put. Press anywhere on the rail and it rolls to the nearest stop, drag and it follows the pointer, let go and it settles. Every move is one smooth ease of about 640ms, with no bounce. On arrival it rolls in from the start in one slower glide, 1.2s with a soft start and a long gentle landing (cubic-bezier(0.45, 0.05, 0.2, 1)). A drag across the rail still scrolls the page. Arrow keys move one stop, Home and End go to the ends.
- Under the rail each level's name stands under its stop ("Suggest", "Ask first", "Act and tell", "On its own"), the first and the last kept to the ends of the rail, the one in force in white. A click on a name goes there.
- Under the names, one sentence says what the level means. On a card too narrow for four names in a row, the names go and the level's name, in white, leads the sentence.
- Then one row per kind of action ("Draft replies", "Send emails", "Refund up to €50", "Delete records") with what happens to it at this level at the right, a small icon before the words: "You do it" faint, "Asks you first" in amber, "Tells you after", "On its own". When the knob moves, only the rows that change move.
- The words at the end of a row are a button with a small chevron. It opens a menu under it with the four choices, each with its icon; the one in force has a check, and the one the rail's level gives is marked "Level 3" in faint text. Picking another sets that action by hand: the row then says "Set by you" in faint text before the button and keeps its choice when the knob moves. Picking the one marked with the level hands the action back to the rail.
- The menu grows from the corner at its button (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way. The keyboard stays on the button: Up and Down open it and move through the choices, skipping locked ones; Enter or Space picks; Escape, Tab or a press outside closes it.
- An action that cannot be undone asks at every level, the highest one too. In its menu the freer choices are dimmed with a lock, and a line at the foot says why: "Deleting cannot be undone, so it always asks first."
- The names under the rail and each row's button: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. The rail, the arrow keys and the menu's choices take every press.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
