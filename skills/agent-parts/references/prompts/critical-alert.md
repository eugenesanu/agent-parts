# Critical alert

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent stopped something that cannot wait. The card says what it held and why, pages the next person if nobody answers, and makes the way out that cannot be taken back a key you hold down.

**Use when:** An agent finds something that cannot wait for the next review: money about to leave, data about to be shared, a run going wrong. A person has to decide now, and the alert must not sit unread.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/critical-alert.json`
- The files it adds: `components/agent-parts/critical-alert.tsx` and `critical-alert.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/critical-alert/

## What it does

- Says in the title what the agent already did to make it safe (“Payment held”), so nobody decides in a rush.
- Gives the reasons as two or three short facts, the strongest first. Nothing else is on the card.
- Keeps a red mark that sends out a slow ring, and a fine red edge, only while nobody has it. Red means one thing here.
- Counts down to the next person, over a fine line that drains as the time runs: “I page Dana Whitlock in 0:11”. The clock does not stop for a pointer resting on the card.
- One key, “I’m on it”, stops the paging: the red light goes and the clock folds away.
- Then the two ways out take its place. The one that can be taken back is a white key, one press. The one that cannot is held down for a second while it fills with red; let go early and it drains.
- Once decided the card goes quiet: a green check, what was decided, who decided and when.
- A keyboard holds the key with Space or Enter. A screen reader, which cannot hold a key, presses twice.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "critical alert" card for an AI agent product.

An agent finds something that cannot wait for the next review: a payment about to leave for an account that changed this morning. It holds the payment and needs a person now. The card says what was held and why, pages the next person if nobody answers, and makes the way out that cannot be taken back a key you hold down.

- One dark card, 420px wide at most, every line of words starting at the same left edge. Keep it bare: an alert is read in seconds.
- Head: the title in white ("Payment held") and under it, in grey, the size of it ("€18,460.00 to Okapi Print"); in the top right corner, 12px clear of the words and level with their middle, a round red mark (#ff8a7e, 36px) with a dark "!" on it. The title says what the agent already did, so nobody decides in a rush.
- Under the head, two or three short facts in white, the strongest first ("Bank details changed today", "New account name: OK Print Trading", "First payment to this account"). They start at the title's left edge. No bullets, no box round them and nothing else: no status pill, no paragraph.
- Then one row that says who is next: in grey "I page Dana Whitlock in 0:24", the time in white with tabular digits, and 10px under it a fine line, 2px with round ends, white at 12%, whose white fill drains toward the left as the time runs. The clock never stops for a pointer resting on the card: reading an alert is not answering it. When it runs out the line fades out but keeps its room, so the key under it never moves, and the row reads "Paged Dana Whitlock at 15:13", led by a 16px amber bell that sits in the line of words.
- At the foot one full-width white key: "I’m on it".
- Until someone has it the card has a fine red edge, a little red light behind the mark in its corner, and a ring that leaves the mark and fades every two seconds. When someone takes it all three go, and only the mark stays red.
- "I’m on it": the clock row stays and reads, in grey, "You have it. Paging stopped.", its line faded out, so nothing moves, and the key gives its place to the two ways out, side by side. The one that can be taken back is a white key, one press ("Cancel the payment"). The one that cannot is a dark key with red words ("Hold to release"): it is held down for 1.2 seconds while a red fill with a bright front line crosses it from the left. Let go early and the fill drains back, and the key says "Press and hold" for a moment. A slip of the finger never fires it. If the release fails, the fill drains and the key can be held again.
- The white keys: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. "Cancel the payment" lands where "I’m on it" was, so the end of a double click must never reach it.
- When someone else takes it there are no keys: one line says "Dana Whitlock took it at 15:14".
- Decided: the mark turns into a green check on a soft green disc, the title changes ("Payment cancelled" or "Payment released"), the facts, the clock row and the keys fold away, and one grey line says who decided and when ("Decided by you at 15:14"). The card is three lines tall and quiet.
- Keyboard: Space or Enter holds the key the same way, and letting go early drains it. A screen reader cannot hold a key, so there the first press arms it ("Press again to confirm") and the second confirms. The alert is read out once when it is raised and once each time it changes hands; the ticking clock is never read out.
- On a narrow card each key is as wide as its words need. Narrower still, the two stand one over the other.

Motion, the part that matters here:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The facts, the clock row and the key follow 36 to 78ms apart, all in place within three quarters of a second: an alert is not slow.
- The ring round the mark only scales and fades (2s, from 1 to 1.9, gone by 70%). The red edge and the light are one layer that only fades (600ms). Nothing with a shadow or a filter moves.
- The line's fill is a transform that moves at an even speed. The held key's fill is a transform, linear over the hold; draining takes 320ms.
- Each block that comes or goes first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms. The two sets of keys swap in the same place: the old one leaves upward as the new one rises.
- The check draws itself in 440ms. A press answers at once: a key gives 3%. Nothing bounces or runs past its place.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once, but the key is still held for its full time.
