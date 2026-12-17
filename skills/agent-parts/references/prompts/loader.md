# Loader

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What a tool or a file shows while the agent waits on it: a light runs round the icon and another crosses the words. Both stop together when the answer is in.

**Use when:** An agent connects, reads or makes something that takes a few seconds, and you want to show which thing it is waiting on.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/loader.json`
- The files it adds: `components/agent-parts/loader.tsx` and `loader.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/loader/

## What it does

- Runs one light round the edge of the icon’s tile. Its tail fades in and it widens toward the end, so you can see which way it goes.
- Comes in white, or in the colours of the voice parts: blue, violet, pink and peach.
- Runs one light or two. Two go slower, half a turn apart, each with half of the colours.
- Fits three sizes of tile: 26, 36 and 60 pixels.
- Puts what came back where “Connecting” stood, or the reason it failed, with a key to try again.
- Says the name and the state to a screen reader. With motion turned down, the light stands still and the words are plain.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "loader" for an AI agent product: one row that shows a tool being connected, with a light running round its icon.

The usual way is a grey spinner beside the word "Loading". Here the thing itself is alive: the icon's tile carries the light, so with three tools connecting at once you see which ones are still on their way.

- A row: the tool's filled icon on a soft rounded square, its name, and under the name one grey line that says where it stands.
- Three sizes. Small: a 26px tile with 8px corners and the name and the line side by side. Medium: 36px, 10px corners. Large: 60px, 14px corners. The icon is about half the tile.
- Working: a light runs along the edge of the tile and the line shimmers: "Connecting".
- The light is one line, a little over half of the way round, that follows the tile's corners. Its tail starts at nothing and fades in over the first two thirds; it grows from 0.75px at the tail to 2.5px at the end (2.25px on the small tile, 1px to 3.5px on the large one). The end is round and solid, and belongs to the line: never a dot that sits on it.
- Draw it as an SVG over the tile: 32 copies of the same rounded rectangle with pathLength 100, each dashed to one stretch. They all end at the same point, and each is shorter, wider and more opaque than the one under it. The copies that make the last third are fully solid with round caps. Turn them all with stroke-dashoffset.
- Two looks: white (#f2f2f2), or coloured from tail to end: blue #6f9bff, violet #a58bff, pink #ff8fc8, peach #ffb47a. Nothing else in the row is coloured.
- Two lights, for the large tile: half a turn apart, each about a third of the way round, the first blue to violet, the second pink to peach.
- Done: the light fades, the tile turns a little lighter, and the line says what came of it: "Read only, 3,410 deals".
- Failed: the tile and its icon turn a quiet red (#ff8a7e, the tile at 15%), the line gives the reason in one sentence, and a small raised key at the far end says "Try again". A press sets the row working again.
- A screen reader hears "CRM: Connecting", then "CRM: Connected. Read only, 3,410 deals".

Motion:
- One light takes 1.5s to go round, two take 2.2s, at one speed. It fades in and out in 320ms.
- The shimmer is a band of white light that crosses the words in 1.1s and rests as long, again and again.
- New words rise 6px into place in 320ms (cubic-bezier(0.23, 1, 0.32, 1)); the old ones go at once.
- With prefers-reduced-motion the light stands still on the tile, the words are plain, and everything else changes at once.
