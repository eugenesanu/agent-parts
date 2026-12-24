# Wait with a limit

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent is doing in one line, and its steps under it. When a step waits for something slow, it says for how long, and goes on without it when the time is up.

**Use when:** A step waits for things the agent does not control: checks, quotes, other agents. One of them is slow, and people cannot tell a wait from a stall.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/wait-with-a-limit.json`
- The files it adds: `components/agent-parts/wait-limit.tsx` and `wait-limit.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/wait-with-a-limit/

## What it does

- Says what the agent is doing in one line, in its own words.
- Gives each step an icon on a small tile. A light runs round the tile of the one in hand, and a check takes the icon’s place when it is done.
- Counts what is back and says how long it will wait: “8 of 9 back, 3 min left”.
- Draws the wait as the line down to the next step. It fills as the time runs, and when it is full the agent goes on.
- Offers one key, Skip, to go on now without what is still out.
- Says what it left out, “1 left out”, a step brighter than the rest, and offers Try again. The steps after it go on meanwhile.
- Opens to everything it waits for: the slow one first, then what found something, then what is fine. A press on “2 issues” says which.
- Says less on a small phone: one thing on each line, and the rest a press away.
- Keeps the end of a long plan behind one line, “4 more steps”, which opens when the work gets there.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "wait with a limit" card for an AI agent product: what the agent is doing, its steps, and an honest wait when one of them is held up by something slow.

The usual way is a list of steps with a spinner, and somewhere under it "Waiting up to nine minutes, 6m 13s". Nobody can tell a wait from a stall, whether the time is gone or left, what happens at the end of it, or how to get past it. Say it inside the step that waits, and give the wait an end.

- One dark card, 420px wide at most, radius 20, padding 20. At the top one sentence in white, 15px medium, in the agent's own words: "I'm getting the shop ready for Friday." No title, no pill, no count of steps. Once every step is done it says what there is now: "The shop is ready for Friday." It keeps the room of the longer sentence, so the keys under it do not move up.
- While any step is in hand, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Under it the steps, one under the other, 16px apart. Each has a square tile, 26px, radius 8, with a 14px icon for the kind of work, and 12px beside it its words, 14px, on one line level with the tile. Still to come: a faint tile and icon, soft grey words ("Schedule the sale"). In hand: the tile a step lighter, its icon white, and a light in the glow's four colours (blue, violet, pink, peach) that runs round the tile's edge, from a fine tail to a round, wider end, once round every 1.5s; its words are medium weight with a soft band of light crossing them ("Fixing 3 issues"). Done: a grey check draws itself where the icon was, and the words say what was done ("Fixed 3 issues").
- A step that waits says so in its words ("Waiting on 1 check"). Under them one grey line, 13px: how many are back, and how long it will still wait, "8 of 9 back, 3 min left". Round the minutes up, since it is the most it can take. In the last minute: "last minute". With no limit, say how long it has waited instead, rounded down: "6 min so far", and nothing in the first minute.
- A line, 2px wide, runs from the tile of the step that waits down to the next tile, and it is the clock: a faint track that fills with white from the top as the time runs. When it is full the agent goes on, and the line goes grey. No other step has a line, and there is no other bar and no ticking number.
- At the right end of that step one small raised key, 28px: "Skip". It goes on at once without what is still out. If the last one comes back first, the key goes.
- Time up, or skipped: the step gets its check and says what is true, "8 of 9 checks done", and under it, a step brighter than the other grey lines, "1 left out, 3 issues". Never leave this out: the result has a hole in it. Whatever is not back when the step ends counts as left out, all of it. The key in the same place now reads "Try again". It sends the missing one again with a new clock, and the steps after it go on meanwhile, so two tiles can have a light.
- All back in time: "9 checks done", and under it what came of them, "3 issues".
- The grey line under the step that waits is a key with a small chevron after its words. A press opens what it waits for, right under it, on a drawer curve (440ms, 320ms to close). One row each, 28px (32px on a touch screen), 13px words: the name at the left, where it stands at the right. What is still out comes first ("Page speed", "42 pages" with the band of light), then what found something, in white ("Prices", "2 issues"), then what is fine, in grey. The rows keep their places while the list is open: one that comes back changes where it stands. The one that was left out says "Left out".
- A row that found something has its own chevron, just left of where it stands, and a press opens what it found under it, one sentence each. So the right ends of all the rows line up, on the right edge of the key above.
- More than six steps: show five, then a grey line "4 more steps" with a chevron. A press opens the rest under it. It opens by itself when the work gets there, even if it was closed by hand before. A step that has begun in plain view never goes behind that line, also when the plan grows.
- Skip and Try again: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- On a small phone each line says one thing, so nothing wraps beside the key: the grey line drops the count and says "3 min left", and "1 left out" drops what follows it. On the smallest, under 290px, the key is its icon in a 28px square, and a screen reader still hears its word.
- Keyboard: Skip and Try again are one key in one place, so the focus stays on it. When it goes because the last one came back, the focus goes to the grey line under the step. A screen reader hears each step as it starts, and what was left out, once each. It does not hear the minutes.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- New words rise 6px and fade in (320ms). The icon fades and shrinks a little while the check draws itself (440ms).
- The clock's fill moves on the same curve in 440ms, so a jump in the time is a glide.
- Nothing a person is about to press moves by itself: the lists open under their keys, and the keys stay where they are.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once, and the light stands still.
