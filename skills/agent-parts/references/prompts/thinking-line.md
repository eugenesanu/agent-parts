# Thinking line

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

One line says what the agent is doing right now. Open it to follow every step.

**Use when:** The agent needs more than a second or two before it answers.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/thinking-line.json`
- The files it adds: `components/agent-parts/thinking-line.tsx` and `thinking-line.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/thinking-line/

## What it does

- Names the step in progress in a few words, and swaps the words as the work moves on.
- Counts the seconds, so a long wait still looks alive.
- Opens into a trail: the live step, the one before it, and the earlier ones tucked behind one row.
- Folds into “Thought for 7s” when the answer starts. The trail stays one click away.
- Keeps a Stop button at the far end of the row, where it never moves, and says how far it got when stopped.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "thinking line" for an AI chat: the one line that shows while the agent works, before it answers.

A wait with nothing on screen looks broken. A wait that says what is happening looks like work.

- One line in the agent's place in the chat, not a card: a small mark, a few words, the seconds so far in faint text, a small chevron that points down and turns over while the trail is open. The whole line is one button that opens the trail.
- The mark is a small brain seen from the side, drawn in dotted lines (about 24 by 20 pixels): the outline with its lobes and stem, and two folds inside, the dots about two widths apart so it stays light, with a wave of light passing through the lines one after the other. When the agent is done the brain shrinks away and a check draws itself in its place.
- The words name the step in progress ("Looking up Anna Keller's orders") and a soft band of light crosses them, then rests. Before the first step has a name they read "Thinking".
- When the step changes, the old words go at once and the new ones type in, one letter after the other, in half a second at most, while the line eases to the new width, so the seconds and the chevron glide instead of jumping.
- The seconds tick up, and only the digit that changed moves.
- A click opens the trail under the line: one row per step with a mark, the words, and the seconds it took in faint text. Finished steps have a small drawn check, the live one a pulsing dot and the band of light. A short rail joins one mark to the next and is drawn when the next step arrives. A new step first makes its own room, then its words rise into it. While the trail is open the line itself reads "Thinking".
- The line is the agent's only mark in the chat: no logo or avatar beside it.
- Stop is a real button with its word on it, a small square and "Stop" on a raised key, at the far end of the row. It never moves, whatever the words of the line do. Stopped, the line reads "Stopped after 4s" and the step that was cut off gets a hollow ring.
- While the agent thinks, the open trail is about now: it shows the step in progress and the one finished before it. Older steps tuck away behind one faint row, "2 earlier steps", which opens them. Once the agent is done, the trail shows every step.
- Done, the words become "Thought for 7s", the seconds close up into them, and the answer starts under the line. The trail stays one click away.

Motion, the part that matters here:
- Everything that arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces or runs past its place.
- What leaves is faster than what arrives (about 140ms).
- Text moves 6px and fades. No blur, no scale on text.
- The trail opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its rows come in one after the other, 36ms apart. Closing takes 320ms and the rows go at once.
- A press answers at once: the line dips to 99% of its size for as long as it is held.
- Hover tints only on devices that hover. Every state change is a transition, so a second click mid-way turns it round instead of restarting.
- With prefers-reduced-motion there is no band of light, the wave stands still and everything else changes at once.
