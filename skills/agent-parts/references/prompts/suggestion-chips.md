# Suggestion chips

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A few things to ask, as chips over the box. A press writes the prompt into the box and leaves the sending to you.

**Use when:** People open the chat and do not know what to ask, or what to ask next.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/suggestion-chips.json`
- The files it adds: `components/agent-parts/suggestion-chips.tsx` and `suggestion-chips.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/suggestion-chips/

## What it does

- Shows a few chips over the box: a few words each, with a small icon to tell them apart.
- On a press the chip drops onto the box’s border and melts into it like a drop, then the full prompt appears, with the caret at its end. It never sends for you.
- Steps aside. The chips fold away while there is text in the box and while the agent works, and come back for an empty box.
- Offers follow-ups after an answer in the same place, so the next question is one press away.
- Comes in one chip after the other, and answers a press at once.
- Is one stop for the Tab key. The arrow keys move between the chips.
- On a phone or a narrow card the chips stay one row that scrolls sideways, with a soft edge where there are more.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build "suggestion chips" for an AI chat: a few things to ask, shown over the prompt box.

The usual way is a grid of big cards with an emoji and two lines each, and a press sends at once, before the person has seen what goes out. Make it a quiet row of chips that write into the box and leave the sending to the person.

- A row of chips right over the prompt box, left aligned. Each chip is a small raised key, 32px tall with 10px corners, in 13px type: a soft grey fill, lit a little from above, a fine edge. On it a small icon in grey and a few words in white ("Summarise this week", "Draft a reply", "Find late orders"). Three chips, never a wall.
- An optional line of faint small text over them: "Try asking".
- A chip says little and writes a full prompt. A press puts the prompt into the box ("Summarise this week in support: what came in, what is still open, and what needs me."), with the caret at its end, so Enter sends it and typing adds to it. It never sends for the person.
- The chips are for an empty box. While there is text in the box, and while the agent works, they fold away and give their room back. With the box empty again they come back.
- After an answer the same row offers follow-ups, with no icons and no title: "Make it shorter", "Compare with last week", "Send it to the team".
- The row is one stop for the Tab key. The arrow keys move between the chips, Home and End go to the first and the last.
- On a row narrower than 430px (a phone, a side panel) the chips do not wrap. They stay one row that scrolls sideways, 38px tall, with a soft edge of 28px at the end where there are more. Size it by the width of the row, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The row makes its room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms). The chips fade in with a 6px rise, one after the other, 36ms apart. Folding away takes 320ms and the chips go at once.
- A press answers at once: the chip dips to 97% of its size for as long as it is held.
- The pressed chip drops onto the box's border and melts into it like a drop, the way Stop flows out of Send in a prompt box. It never goes inside the box. It all takes 240ms. A copy of it falls straight down, gathering speed (cubic-bezier(0.5, 0, 0.75, 0)), and a neck joins it to the box's top edge just before it gets there. At 55% its bottom hits the border; then, on cubic-bezier(0.23, 1, 0.32, 1), it flattens into a line 2px thick and a quarter wider than the chip, lying right on the border's own line, and thins away into the border from 70%. The chip's grey is the border's grey, so the line becomes part of the border. Its words fade out in the first 30%.
- It lands only on the straight part of the border, between the rounded corners (2px clear of each). A chip over a corner, the first or the last in the row, narrows as it falls so it never hangs past the curve, and its line stays on the straight part too. It moves sideways only when its own middle is over a corner.
- The drop is an SVG filter over the copy and a stand-in for the top of the box in the box's own grey, 2px inside its edge so the box's fine edge stays in sight: a 3.2px blur, then an alpha matrix of 18 and -7 to sharpen the edge again, then the crisp shapes drawn back on top. Drops only join cleanly as solid shapes, so both are opaque, with no shadow: the chip's see-through fill mixed with what is behind it, and the box's own gradient on the stand-in, so no patch shows.
- The others and the "Try asking" line fade out with the press (140ms), and the box's empty line with them. The prompt goes into the box the moment the chip has gone in and fades in over 110ms, with the caret at its end. The chip's place in the row stays empty meanwhile, so the others do not jump.
- The falling copy lives in a layer of its own over the whole page (fixed, above everything, no pointer events), so the folding row it leaves cannot cut it off. The filter runs only over the room round the chip and the top of the box, and only while it falls.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and nothing travels.
