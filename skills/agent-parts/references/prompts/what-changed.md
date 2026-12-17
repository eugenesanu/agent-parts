# What changed

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A side panel with every change the agent made, a few lines each. Read them, step through them, undo the one you do not want.

**Use when:** An agent changed several things, and you want to see exactly what before you move on.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/what-changed.json`
- The files it adds: `components/agent-parts/what-changed.tsx` and `what-changed.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/what-changed/

## What it does

- Slides in from the right as a floating panel over a dimmed page. Escape, the cross or a press outside closes it.
- Gives each change its own block: what was wrong, the file, and only the lines that changed.
- Marks the exact words that differ inside the old and the new line.
- Walks through the changes with two arrows and a count, the one being read lit a little.
- After the fixes each block has one Undo. Before them the same panel shows what would change, with a box to tick.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "what changed" side panel for an AI agent product.

An agent has changed several things, or is about to. The panel shows each change as a few lines of before and after, so a person can read them, step through them and take one back.

- A panel that slides in from the right and floats: 12px from the top, right and bottom of the window, 90% wide up to 512px, corners of 12px, a deep soft shadow. Under 640px it fills the screen with square corners. Behind it the page is dimmed with black at 70%.
- Escape, a cross in the top right corner (16px in, level with the title: a bare 28px button with a 16px icon, named "Close" beside it under the pointer) or a press on the dimmed page closes it. The keyboard focus goes into the panel when it opens, stays inside while it is open, and goes back to the button that opened it. The second click of a double click on that button lands on the dimmed page, and does not close it again.
- Head: a semibold 18px title ("What changed") and under it in grey how many changes and the total in small monospace ("5 changes  +8 −4"). A hairline under the head.
- Body, scrolling, its scrollbar thin and quiet (white at 16% on nothing), as on a code box that scrolls sideways: one block for each change. In the block: what was wrong in one line, the file under it in small faint monospace, and at the right what this change added and took out ("+1 −1").
- Under that, the lines in a grey box with no edge, in 12px monospace: only the lines that changed, with a line of what is around them. A sign column at the left shows "−" and "+". The old line has a faint red wash and light grey text, the new one a faint green wash and white text. Inside each, the exact words that differ have a stronger wash of the same colour, with white words on it. Every word and sign on a wash stands at 7 to 1 or more.
- A long change shows its first lines and, under the box, "Show 3 more lines" as a small text button (26px, grey words that turn white on a soft tint under the pointer), which opens the rest.
- Each block has one small raised key, "Undo". Pressed, the block's lines fold away, its title goes grey, the arrow on the key turns round and it reads "Redo", which opens them again. There is no Keep button: keeping is what happens if it is left alone.
- Foot, above a hairline: at the left an up arrow, "2 of 5" and a down arrow, the arrows bare 28px buttons with a soft tint under the pointer and their names over them ("Previous change", "Next change"; once one has shown, the other shows at once). They move to the previous or next change, bring it into view, and past the last one start again at the first. The change being read has a slightly lit background. At the right one key, "Done".
- The same panel serves before the fixes: title "What it would change", each block has a quiet box to tick instead of Undo (soft grey with a white check, hollow when unticked), and the key at the foot is a lit white key that counts, "Fix 4". With nothing ticked it reads "Pick what to fix" and a press lights the boxes once.
- "Fix", "Done" and "Undo", each on its own: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. The arrows and the tick boxes take every press.

Motion, the part that matters here:
- The panel comes in over 440ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) from fully off to the right, fading in. It leaves in 200ms, ease-in, moving 40% of its width and shrinking to 98% as it fades.
- The dim fades in over 150ms and out over 150ms.
- The blocks rise in one after the other from 160ms into the panel's slide, 50ms apart.
- When a count changes ("Fix 5" to "Fix 4", "2 of 5" to "3 of 5", the totals in the head) only the digit rolls, like a counter. The words stay put.
- A press answers at once: a key gives 3%, an arrow key dips to 95%. Hover tints only on devices that hover, and a white key dims under the pointer.
- With prefers-reduced-motion everything changes at once.
