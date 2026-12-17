# Agent handoff

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent hands a job to a person with a short packet: why it stopped, what it found, what it would do. Then it takes the job back.

**Use when:** An agent reaches a step it may not take alone, like a refund over its limit, and a named person has to decide.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/agent-handoff.json`
- The files it adds: `components/agent-parts/agent-handoff.tsx` and `agent-handoff.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/agent-handoff/

## What it does

- Says why it stopped in one line, with the limit it hit.
- Hands over a packet of the facts the person needs, so they decide without opening anything else.
- Shows who holds the job right now, and moves a dot along the line when it changes hands.
- Puts the agent's pick on the light key, and keeps the other way out one tap away.
- Takes the job back, then folds the whole card into one line: what it did and who was told, or a red “!” if it could not finish.
- Keeps the details one tap away under that line, and lets you dismiss it.
- Ignores a second click, a second Enter or a held key right after a press, so the key that has just turned into Approve is never pressed by mistake.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "agent handoff" card for an AI agent product.

An agent reaches something it may not do alone and hands the job to a person. It says why it stopped, hands over a short packet so the person can decide without digging, and waits. The person picks it up and decides; the agent takes the job back and finishes it.

- One dark card. Title "Refund over the limit", and under it in grey why the agent stopped, in one line: "The refund is €840. The agent may refund up to €500."
- Once the agent has the job back, until it is done, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- A plain grey pill in the corner (24px tall, radius 8, white words) says who has the job: "Waiting for Dana", "Dana has it", then "Back with the agent". A name too long for it ends in "…" and shows whole on hover.
- Under the reason, one row: the agent at the left (a round badge with a small robot icon, "Support agent"), the person at the right (a round badge with initials "DK", "Dana Kim", and "Billing" in small grey under the name), and one thin line between them. The side that holds the job is at full strength, the other steps back to half. A 6px dot on the line sits at the end of whoever has it: amber while the job waits for the person (but for the glow, amber is the card's one accent), white in hand, green once done, red if it failed, white if declined. A long name ends in "…" with the whole name on hover; the agent's name gives way first, down to one letter and its "…", and the person's keeps up to 60% of the row.
- The packet: a grey box with no border, one fact a row, a short grey label at the left. Customer: "Anna Keller, Pro annual since 2023". Order: "#4471, arrived damaged". Tried: "Sent a replacement. Anna refused it." Suggests: "Approve. Her first claim in 3 years." No packet, no box.
- At the foot, one light key across the row: "Pick it up". It is a raised key (at least 40px tall, radius 12), lit from above, with a fine edge and a soft shadow.
- Picked up: the same key's words change to the agent's pick, "Approve €840", and it gives half the row to a dark key, "Decline", which grows in from the left. The light key always carries the agent's pick. A label too long for its key takes a second line, never "…": it may carry the amount.
- Either key: both fold away and one grey line takes their place, shimmering while the agent works ("Refunding €840 to Anna's card"). With no such words, no line.
- Done: the whole card folds into one line. At the left a 40px soft green disc with a tick, then the title "Refund sent" with a chevron right after it, 10px from the words, and under it in grey "Anna was notified by email." The chevron, a quiet 28px icon button, opens the details under the line (who had the job and the packet) and turns over to close them. At the right end one more quiet icon button, a cross that dismisses the card. Declined, the disc is grey with a cross: "Refund declined", "Anna was told why by email." Failed, when the agent could not finish, the disc is soft red (#ff8a7e at 13%) with a red "!": "Refund failed", "Her card was closed. Nothing was sent."
- Keyboard: the keys are in reading order, each with a 2px ring at 50% white, 2px out. When the keys fold away, focus moves to the pill, then to the one-line summary; neither draws a ring, and a Space pressed there does not scroll the page.
- Screen reader: the pill is the status line and says each change once; while the agent works it says the whole sentence, "Back with the agent. Refunding €840 to Anna's card." The summary line is said once when it opens.
- Narrow: under 260px of room inside the card the two keys stand one over another, full width, and Decline grows in from above.
- The card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.

Motion:
- Handed over, the dot sets off from the agent and travels to the person's end in 900ms on an ease that starts and lands gently (cubic-bezier(0.65, 0, 0.35, 1)), then waits there in amber. Handed back, it travels home the same way.
- The side that holds the job brightens and the other dims in 320ms.
- Keys change width by flex-grow on one curve (cubic-bezier(0.23, 1, 0.32, 1), 440ms); the one that leaves also fades in 140ms. A key's new words rise 6px into place in 320ms; the old ones go at once. A key whose words need a second line opens to it at an even pace over 440ms, never in one frame.
- Each block that comes or goes (the keys, the line) first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- The line under the packet types its words in, one letter after the other, in half a second at most, and a soft band of light crosses it while the agent works.
- Done, the title, the packet and the line fold away while the one-line summary opens in their place, so the card shrinks into it. Its disc grows in from 60% and the tick draws itself in as a stroke. The details open and close on the same drawer curve, and the chevron turns over in 320ms.
- Dismissed, the card fades and lifts 4px in 200ms (cubic-bezier(0.4, 0, 1, 1)), then leaves the page.
- The icon buttons name themselves beside them after a rest of 400ms under a mouse, at once from the keyboard, never under a finger.
- A press answers at once: the key gives 3%. With prefers-reduced-motion everything changes at once.

The rule that must not be broken: one press decides once. The same key turns from "Pick it up" into "Approve €840" and Decline grows in under the pointer, so the end of a double-click, a second Enter or Space within 400ms of the last press the card took, or a held key's repeat does nothing, on any key of the card, nor does a press while the request is still on its way.
