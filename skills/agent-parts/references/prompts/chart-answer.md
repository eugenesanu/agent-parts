# Chart answer

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A question about numbers, answered with a chart. It lights the bars the answer is about and says how they were counted.

**Use when:** People ask the agent about numbers, and will act on what the chart seems to say.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/chart-answer.json`
- The files it adds: `components/agent-parts/chart-answer.tsx` and `chart-answer.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/chart-answer/

## What it does

- Says the finding in words first. The chart is the proof under it, not the answer.
- Lights the bars the answer is about and leaves the rest dim, so the eye lands where the words point.
- Marks the one thing that happened, as a fine dotted line with a few words: “Sizing guide live”.
- Reads one figure in one place: the total at rest, and the bar under the pointer while you move across.
- Starts the scale at zero and draws a week that is still running striped, so nothing looks like a drop that is not one.
- Turns into a table of the same numbers in the same room, so the card does not jump.
- Opens to how it was counted: what was counted, how it was grouped, what was left out, how many rows.
- The chart is one stop for the Tab key. The arrow keys walk the bars.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "chart answer" for an AI chat: what the agent shows when the question is about numbers.

The usual way is a chart dropped into the chat with a legend and a rainbow of colours. It does not say what it shows, every bar shouts the same, and nobody can tell how the numbers were counted. Make the words the answer and the chart the proof under them.

- The answer comes in words first, as plain chat text: "Yes. Refunds fell by about a third once the sizing guide went live: 41 a week over the four weeks since, down from 61 before." Under it, one dark card with large round corners holds the chart.
- The card's head: what is counted in white ("Refunds per week"), and at the far end a small switch, "Chart" and "Table": a sunk track (4px inside, radius 12) with a raised pill (radius 8, lit from above) that slides under the one in force. The other word turns white on a soft tint under the pointer.
- Under the head one figure with a few grey words after it, on one baseline: "601 refunds in 12 weeks". It is the only readout on the card. While a bar is picked the same place shows that bar: "38 Week of 16 Nov". The line that leaves fades quickly, the one that comes rises in. No floating tooltip.
- The chart is bars, one colour only. The bars the answer is about are near white, the rest a dim grey, so the eye lands where the words point. While a bar is picked it turns full white, the other lit bars step back to half, and a soft band stands behind its column. The whole column takes the pointer, not just the bar. A bar is at most 20px wide with 3px of air at each side; with many points the air gives way first and a bar keeps 70% of its column, so three months of days still draw bars and nothing runs past the card.
- The scale starts at zero. Three faint lines cross the plot with their numbers in small faint type in a gutter at the left, at round values (25, 50, 75). A slightly stronger line is the floor. Under the bars only a few labels: the months, each centred under the bar of its first week. A label wider than its column starts at the column's left.
- One mark: a fine dashed line in the gap between two bars, with a few grey words at its top that run away from it: "Sizing guide live". It says what happened, where the bars change.
- A point that is not complete yet (the week still running) is drawn striped with a fine outline, and its name says so: "Week of 30 Nov, so far". Say it in the words above too.
- The table shows the same numbers in two columns that fill downward, each row a name in grey and its value in white with a hairline under it, 32px tall. A long name takes a second line (16px) inside its row instead of being cut. It takes exactly the room of the chart, so the card does not move.
- The foot is about the numbers. At its left the period they cover, in quiet grey ("14 Sep to 2 Dec"). At its right "How this was counted" in grey with a small chevron that points down and turns over when open. It opens a quiet grey box with no border under the foot: labels in grey in one column, values in white in the next ("Counted: Refunds issued", "Grouped by: Week, from Monday", "Left out: Test orders and 14 chargebacks", "Read: 601 rows in Refunds").
- The chart is one stop for the Tab key. Left and Right walk the bars, Home and End go to the ends, Escape lets go. A tap picks a bar on a touch screen, a second tap lets it go. The readout is announced as it changes.
- On a card narrower than 380px the gutter and the gaps shrink. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 8px. The bars grow from the floor, one after the other, 36ms apart, 640ms each; more than 24 of them share the time of 24. The mark fades in after 620ms, while the last bars still rise.
- Chart and table swap in place: the one that leaves fades in 140ms, the one that comes rises 6px in 440ms. The pill of the switch slides in 320ms.
- "How this was counted" opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
