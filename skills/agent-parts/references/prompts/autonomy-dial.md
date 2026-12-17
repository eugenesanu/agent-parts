# Autonomy dial

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

One knob sets how much the agent does alone. The list under it shows what that means.

**Use when:** People want different amounts of help, and trust grows over time.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/autonomy-dial.json`
- The files it adds: `components/agent-parts/autonomy-dial.tsx` and `autonomy-dial.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/autonomy-dial/

## What it does

- Puts every level on one scale, from suggesting to acting alone.
- Shows what each level means for real actions, so nobody has to guess.
- Keeps asking before what cannot be undone, at the highest level too.
- Lets one action be set by hand from a menu at the end of its row. It keeps that when the dial turns.
- Turns by drag, by a click on a level’s name, and by the arrow keys.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "autonomy dial" for an AI agent product.

One control sets how much the agent does without asking, and the list under it shows what that means for each kind of action. A setting nobody can picture is a setting nobody trusts.

- One dark card. Its title is "Autonomy", with the agent's name in quiet text at the right.
- A round knob in the middle with a ring of fine ticks around it, open at the bottom. Four stops on the ring, each with its name beside it: "Suggest", "Ask first", "Act and tell", "On its own".
- The knob looks like a thing you can hold: a soft gradient lit from above, a sunk face in its middle, a fine grip around its edge and one white mark. The light stays put; only the mark and the grip turn.
- Press anywhere on the knob or the ring and the mark sweeps to the nearest stop while the ticks fill behind it. Keep holding and turn: the mark follows the pointer; let go and it settles on the nearest stop. Every move is one smooth ease of about 640ms, with no bounce and no run past the mark. On arrival the knob starts at zero and fills to its level in one slower glide, 1.2s with a soft start and a long gentle landing (cubic-bezier(0.45, 0.05, 0.2, 1)), never a flick that brakes hard. A click on a stop's name goes there too. Arrow keys move one stop, Home and End go to the ends.
- The knob shows it is held: under the pointer it brightens a little; held, its edge gets a crisp light ring, the grip and the mark light up, the mark grows and the shadow tightens as if pressed. No glow.
- The ticks light up from the start of the ring to the knob's mark. The sunk face shows the level as a large number between "Level" and "of 4". The number rolls like a counter: going from 1 to 3 it passes 2, in step with the knob, and its window fades at the top and bottom so no digit is cut by a hard edge.
- Under the knob, one sentence says what the level means, starting with its name in white.
- Then one row per kind of action ("Draft replies", "Send emails", "Refund up to €50", "Delete records") with what happens to it at this level at the right, a small icon before the words: "You do it" faint, "Asks you first" in amber, "Tells you after", "On its own". When the knob moves, only the rows that change move.
- The words at the end of a row are a button with a small chevron. It opens a menu under it with the four choices, each with its icon; the one in force has a check, and the one the dial's level gives is marked "Level 3" in faint text. Picking another sets that action by hand: the row then says "Set by you" in faint text before the button and keeps its choice when the dial turns. Picking the one marked with the level hands the action back to the dial.
- The menu opens and behaves like a good select: it grows from the corner at its button (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way in 150ms. The keyboard stays on the button: Up and Down open it and move through the choices, wrapping at the ends and skipping locked ones; Home and End jump; typing the first letters jumps to a choice; Enter or Space picks; Escape, Tab or a press outside closes it. The pointer and the keys share one tinted highlight, the choice in force keeps the tint too, and only the keys draw a ring. With no room under the row it opens above.
- An action that cannot be undone asks at every level, the highest one too. In its menu the freer choices are dimmed with a lock, and a line at the foot says why: "Deleting cannot be undone, so it always asks first."
- The stops' names and each row's button: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. The knob, the arrow keys and the menu's choices take every press.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
