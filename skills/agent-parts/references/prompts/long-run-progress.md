# Long-run progress

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A job that takes minutes, not seconds. One card says what it is doing, how far it is and how long still, and that it is safe to leave.

**Use when:** An agent runs a job long enough that people will switch to something else while it works.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/long-run-progress.json`
- The files it adds: `components/agent-parts/long-run.tsx` and `long-run.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/long-run-progress/

## What it does

- Names the phase in hand in one line, with a soft band of light across the words while it works.
- Draws the run as one slim bar cut into its phases, each as wide as its share of the time.
- Says under the bar where the phase stands and how long still: “31 of 86 articles”, “About 4 min left”.
- Opens right under that line to every phase: done with its time, in hand, still to come.
- Says it keeps going if you close it, on a strip that hangs under the card. One key asks to be told at the end, and stays down once pressed.
- Is honest when it slows down: the bar breathes and the estimate gives way to “Slower than usual”, the one amber on the card.
- Ends on what there is now, how long it took under the green “Done”, and one lit key to the result. The bar is gone: a finished run needs none.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "long-run progress" card for an AI agent product: the card for a job that takes minutes or hours, not seconds.

The usual way is a spinner and "Working…" for twenty minutes, or a percent bar that makes its numbers up. Nobody knows what is done, how long is left, whether it is stuck, or whether closing the tab kills it. Answer those four things on one calm card.

- One dark card with large round corners. At the top the name of the job in white ("Translating the help centre into German") and a quiet grey pill in the corner: "Running", and "Done" in green at the end.
- Until the job is done, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Under the title one line that names the phase in hand ("Translating the articles"), in grey, with a soft band of light crossing the words while the agent works. When the phase changes, the old words go at once and the new ones type in. The line is a button: a small chevron after the words points down, is always there, and turns over while the phases are open. A press opens the phases, right under that line and above the bar.
- Then one slim bar, 6px tall, cut into the phases of the run with 4px between them, each piece as wide as its share of the time. A finished piece is full white. The piece in hand fills from the left in a dimmer white and lights up when it is whole. The rest is a faint track. It is a reading, not a button: flat, no gradient, no shadow.
- Under the bar, in grey: at the left where the phase in hand stands, in real numbers ("31 of 86 articles"), at the right how long still ("About 4 min left", and "Under a minute left" at the end). Round the estimate to minutes. Leave it out when it cannot be told.
- Open, a quiet grey box with no border sits between the line and the bar and lists every phase in order, each with a small mark and its words in the tense of its state: a drawn check, grey words and the time it took for a finished one ("Read 86 articles", "1 min"), a pulsing dot and white words for the one in hand, a hollow ring and faint words for one still to come ("Check the links").
- At the foot of the card, while it runs: one raised key as wide as the card with a bell: "Tell me when it is done". Pressed, the key stays down and reads "I will tell you". A second press lets it up again.
- This key: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.
- Under the card, and joined to it: a strip a shade darker than the card that shares its outer shape, with one grey sentence, centred: "It keeps going if you close this.". Build it as a shell with the card's corners that holds the card and, under it, the strip. The strip folds away once the run is done.
- Slowed down, with no progress for a while: the piece in hand stops and breathes slowly, and the estimate gives way to "Slower than usual" in amber. That is the only amber on the card. No alarm, no red.
- Done: the pill turns green, the line under the title says what there is now, a step brighter than before and still a step under the title ("86 articles translated and saved as drafts"), how long it took stands under the pill at the far end of that line as just "7 min", the bar and the readings under it fold away (a finished run needs no progress bar), and the key at the foot turns into the way to the result: "Open the drafts". It is the same key in the same place. Its words swap, the bell gives its room back, and it lights up to white over half a second. Do not fold one key away and fold another in: that makes the card jump twice.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The bar never jumps and never runs ahead of itself. Draw it from one number for the whole run that eases toward the real one (a fifth of the gap every 40ms), and give each piece its share of that number. So a piece is always whole before the next one starts, however far apart the readings come. Do not put a width transition on each piece: two pieces would then move at once.
- The phases and the foot open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and their words fade in after the room. Closing takes 320ms.
- When the line under the title says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- A check draws itself in 440ms. A press answers at once: a key gives 3%.
- Hover effects only on devices that hover. With prefers-reduced-motion there is no band of light and everything else changes at once.
