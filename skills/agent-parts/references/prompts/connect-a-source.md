# Connect a source

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

One row per tool the agent can read, with what it will look for there. Connecting turns the key into Cancel, then a check, and the agent starts looking.

**Use when:** An agent needs a team's tools before it can work, and some of them only an admin may connect.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/connect-a-source.json`
- The files it adds: `components/agent-parts/connect-sources.tsx` and `connect-sources.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/connect-a-source/

## What it does

- Says on every row what the agent will look for there, before anyone connects it.
- Turns one key into the next thing it can do: Connect, Cancel, a drawn check. Never a greyed copy of itself.
- Shows what a source opened up the moment it is in, then what the agent is looking for there.
- Keeps what it reads and what it never does one press away, under the name.
- Lets a person ask the admin with a ready line they can change, then shows the ask and what is missing until it lands.
- Lets Continue work from one source on; pressed with none, it lights the rows instead of going grey.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "connect a source" card for an AI agent product: the first step of an agent that reads a team's tools.

- One dark card with large round corners. Title "Connect your tools", and a quiet pill in the corner that counts what is connected, the count alone ("1 of 4": the title says what is counted, and a screen reader hears "1 of 4 connected"); only the digit rolls when it changes.
- While a tool connects, and from the first one connected on, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms, when Continue is pressed. With reduced motion it stands still.
- One row per tool (Docs, Drive, CRM, Tickets). A row: the tool's generic filled icon on a soft rounded square (grey at first, white from the moment it connects), the name with a small chevron right after it, and under the name one grey line on what the agent will look for there ("Personas, roadmaps, strategy"). At the far end one small raised key, "Connect". The key sits at the middle of the name and its line.
- The name is a button. Its chevron points down, is always there and turns over while open. It opens a grey box with no border under the row: "Reads" and "Never" as grey labels, their lines in one column ("Pages in Product and Research", "Edits or posts"). On a connected row the box ends with "Disconnect" in soft red, words only. Opening one row never closes another, so the name just pressed never jumps.
- Connect pressed: the same key becomes "Cancel" while it connects, and one soft light travels round the edge of the tile. Connected: the key closes its width and a small green disc with a check that draws itself grows in where it stood. The line under the name becomes a skeleton bar, then what it can read ("Read only, 214 pages"). Then that same line says what the agent looks for, shimmering and typed: "Looking for personas", then the next thing, and goes back to what it can read. No new line opens, so no row and no key under it moves while a source connects.
- A tool only an admin can connect: its key says "Ask an admin". Pressed, it becomes Cancel and a grey box opens under the row: a round badge, the admin's name and role, and a sunk field with the agent's ready one-line request, typed in, then editable, with a round send that is quiet when empty and white when there is something. Enter sends, but not a held one and not the Enter that picks a word (Japanese, Chinese). Sent: the box folds, the line reads "Asked Dana, today" in amber, a third line says what is missed until then ("Until then it can't see why deals are lost."), and the key becomes a quiet text button "Remind". Pressed, the line reads "Reminded Dana, just now" and the key goes. Amber is kept for what waits on the admin.
- A failed try: the tile turns a soft red, the line gives the reason in one line, and the key reads "Try again".
- Foot: one full-width white key, "Continue". It works from one source on. Pressed with none, it lights the rows one after the other, top to bottom, and moves focus to the first key. Pressed with one, it gives way in place to a line: a drawn check and "Starting with Docs".
- No greyed-out buttons anywhere: a key turns into the next thing it can do. Because it does, the second click of a double click, a held Enter and a press within 400ms of the key changing are ignored, or Connect would cancel itself.
- On a card narrower than 380px the tile gets smaller, the key goes under the words, in line with them, and a long line breaks instead of being cut. Under 300px every line holds two rows from the start, so no key moves when its words change. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A key's new words rise 6px into place in 320ms and the key eases to its new width; the old words go at once.
- The line under a name hands over like a skeleton reveal: both layers fade across each other in place in 200ms ease-in-out, the one leaving going 2px soft. Nothing slides.
- The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- Boxes and the third line make their own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rise 6px into it; leaving, they fade in 140ms while the room closes in 320ms.
- The agent's words type in one letter after another, in half a second at most, while a soft band of light crosses them.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%. With prefers-reduced-motion everything changes at once.
