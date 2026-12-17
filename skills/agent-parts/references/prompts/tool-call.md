# Tool call

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

One line for every tool the agent uses. It says in plain words what each is doing, and opens to what came back.

**Use when:** The agent looks things up or acts in other systems, and people want to see what it touched.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/tool-call.json`
- The files it adds: `components/agent-parts/tool-call.tsx` and `tool-call.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/tool-call/

## What it does

- Says what each tool does as a sentence, in the tense of its state: “Checking stock”, then “Checked stock”.
- Lets the tools take turns on one line, so the chat under it stays where it is. Then it sums up: “Used 3 tools”.
- Opens to a row for each tool, with the one thing that came back at its end: “All in stock”.
- Gives each tool its own small icon. While the tool runs, a light travels round it and across the words.
- Opens each row to what was sent and what came back, as plain labels and values, not raw code.
- Keeps the tool’s real name and the time it took in small type, for the people who build with it.
- A failed call keeps the line, says why in one sentence under it, and offers one more try.
- On a phone or a narrow card the result drops under the words of its row.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "tool call" line for an AI chat: the line that shows the tools the agent uses.

The usual way is a grey box with a function name ("inventory_check") and a block of raw JSON. That reads as a debug log. Make it a calm line a person can read, with the detail one click away.

- One line for all the calls of one piece of work, in the agent's place in the chat. Not a card, no border. Each call takes its turn on the line, so nothing under it moves while the agent works. A sentence stays 700ms at least, so a quick tool can still be read; one that came and went in that time is skipped.
- When the agent is done the line sums up: "Used 3 tools", with a wrench in the tile.
- The whole line is one button. A press opens a row for each call under it, all of them at once, 10px apart, on the column of the line's words. While it is open the line says only "Using tools", then "Used 3 tools", and the rows do the rest.
- The line and the rows are drawn the same. At the left a small tile, 26px with rounded corners, a touch raised and lit from above, with the tool's own icon in it (a parcel for orders, a warehouse for stock, a truck for couriers).
- Then a sentence in the tense of its state: "Checking stock in Rotterdam" while it runs, "Checked stock in Rotterdam" once it is back, "Could not check stock in Rotterdam" when it fails. Never the function name.
- While it runs, one soft light travels round the edge of the tile and a band of light crosses the words. No spinner.
- Once it is back, the one thing that came back stands at the far end in small grey text: "All in stock", "3 rates". It keeps its room while the tool runs, so nothing shifts when it lands.
- A small chevron right after the words says a line or a row opens: it points down, is always there on one that opens, and turns over while it is open.
- Each row is one button too. Open, one quiet grey box with no border sits under the words, in two halves. "Sent": what the agent gave the tool, as labels and values in two columns, with the tool's real name in small monospace at the far end of that line ("inventory.check"). "Got back": what the tool returned, the same way, with the time it took at the far end ("0.6s"). Plain labels and values, not JSON. While the tool still runs only "Sent" is there, and "Got back" folds in when it lands.
- Failed: the tile and its icon turn a quiet red, the sentence turns white, and one grey sentence under it says why ("The courier service did not answer within 10 seconds."). At the far end a small raised key: "Try again". A press sets the call running again. A failed call keeps the shared line until it has worked.
- The line, each row and "Try again", each on its own: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. The line and the rows still open while a tool runs.
- On a row narrower than 400px (a phone, a side panel) the result drops under the words of its row and is left out of the shared line, which keeps its one height. The rows start at the left edge, "Try again" goes under the reason as a taller key, and the open box takes the full width. Size it by the width of the row, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces.
- The line fades in with a 6px rise. When the sentence changes, the new tool's icon fades in on the same tile, the old words go at once and the new ones type in, one letter after the other, in half a second at most, while the line eases to the new width so the chevron glides.
- The light takes 1.5s for one turn round the tile and fades out in 320ms when the tool is back. The result rises in 5px, 80ms later.
- The row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its words fade in after the room. Closing takes 320ms and the words go first.
- A press answers at once: the row dips a little for as long as it is held. Hover effects only on devices that hover.
- With prefers-reduced-motion the light stands still, there is no band, and everything else changes at once.
