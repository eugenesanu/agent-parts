# Confidence threshold

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A fader sets how sure the agent must be to act alone. Its past decisions stand above it as dots, and every one answers as you drag.

**Use when:** An agent scores how sure it is, and a person decides where it may act alone and where it must ask.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/confidence-threshold.json`
- The files it adds: `components/agent-parts/confidence-fader.tsx` and `confidence-fader.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/confidence-threshold/

## What it does

- Shows the cost of a setting on real past decisions, not on a promise.
- Colours each decision by where it would go: white on its own, amber to you.
- Marks the calls that turned out wrong, and turns them red where they would slip through.
- Counts all three under the fader, rolling like a mechanical counter.
- Answers a drag at once, and a click or a key with a glide and a ripple up each column.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "confidence threshold" control for an AI agent product.

A person sets how sure an agent must be before it acts alone. Below that line the agent sends the job to a person. The control shows the cost of each setting on the agent's own past decisions, live, as the person drags.

- One dark card. Title "When it refunds alone", and at the right in grey "Last 200 refunds".
- The centre is a chart of dots: one column for each percent from 50 to 100, one small dot (5px) for each past decision, stacked from the floor, 7px apart. Most stand high on the right (it is usually sure), with a long thin tail to the left.
- A dashed vertical line crosses the dots at the threshold, with a small tag on top ("85%"). Dots right of it are white: the agent would act alone. Dots left of it are amber: they would come to you. Amber is the one accent, kept for what waits for a person.
- Some decisions turned out wrong. Left of the line such a dot is an amber ring (you would have caught it). Right of the line it turns solid red with a soft glow: a mistake that would have slipped through.
- Under the chart, on the same scale, a hardware fader. A thin slot cut into the card, dark and sunk, with the light catching its lower lip; the slot is lit soft white right of the cap and faint amber left of it. Under the slot a ruler: a small tick every 2%, a taller one every 10% with "50%" to "100%" under it; the ticks right of the cap are lit.
- The cap is a raised block (26 by 38px), lit from above, with fine ridges across both faces and one white index line down its middle that glows a little. Held, it sinks 1px and a white edge lights round it.
- Under the fader, three counts in a row, each with a small dot of its colour and a grey label: "On its own" (white), "To you" (amber), "Would be wrong" (red; green when it is 0).
- The fader is a slider for the keys too: arrows move 1%, Page Up and Down 5%, Home and End to the ends. A screen reader hears the value and the three counts.

Motion, the part that makes it:
- On arrival every column grows from the floor, one dot on top of the other: each dot comes in at its place from 30% size in 320ms, 36ms after the one under it, all columns at the same pace. No sweep from left to right.
- Dragging, the cap, the line, the lit slot and the lit ticks sit under the pointer with no delay; only the first 110ms eases to the pointer. Every dot that crosses the line changes colour at once.
- A click or a key glides the cap and the line there in 440ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)), and the dots that change side turn in a ripple that climbs each column, 12ms a row.
- Each count rolls like a mechanical counter: every digit is a window on a strip of 0 to 9 that turns through the digits between, in 520ms (200ms while dragging).
- With prefers-reduced-motion everything changes at once.
