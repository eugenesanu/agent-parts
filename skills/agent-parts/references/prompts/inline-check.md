# Inline check

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent checks what you named right where it names it. Each address is a chip that shimmers while the tool runs, then turns green, red or amber, and the verdict types in after it.

**Use when:** An agent runs a few things a person gave it (email addresses, links, phone numbers, order numbers) through a tool, and each answer belongs next to the thing it is about.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/inline-check.json`
- The files it adds: `components/agent-parts/inline-check.tsx` and `inline-check.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/inline-check/

## What it does

- Writes each address as a small chip in the answer, so the thing checked and its verdict share one line.
- Runs every check at once: each chip holds a spinner while a band of light crosses the address.
- Draws the verdict on the chip as it lands: a green check for deliverable, a red warning for not deliverable, an amber question when the tool can’t tell.
- Types the agent’s words after a chip only once its check is back (“is not deliverable: no mailbox by that name”), so nothing is said before it is known.
- Copies the address on a press. “Copied” takes its place for a moment, and the line does not move.
- A screen reader hears each check when it starts and its verdict when it is back.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "inline check" for an AI agent chat: the things the agent checks, drawn as chips inside its answer, each running its check in place.

The person asks "Which of Maya’s emails is deliverable, maya@ferngrove.example or m.okafor@ferngrove.example?". The usual answer is a paragraph with the addresses in bold and the verdicts somewhere in the sentences. Here each address is a chip that shows its own check, and the agent's words about it wait until the check is back.

- The agent's line first, typed: "Let me check both on Leadwell." Then one line per address, 8px apart, 15px text on 26px, #f2f2f2.
- Each line leads with a chip that sits in the text like a word: 24px tall on one line, a full pill (radius 12), white at 7% with a faint light top edge, 13.5px medium, padding 4px left and 10px right. At its start a 16px disc, set 4px in so it shares the pill's round end; 6px on, the address. A long address wraps inside the chip, the disc on its first line, never cut: a person sends to what it says.
- Checking: the disc holds a small spinner (12px, the soft grey rgba(214, 214, 214, 0.62)) and a band of light crosses the address, from the soft grey through white. Both addresses check at the same time.
- Back, each disc takes its verdict: deliverable, a green disc (#6ee7a0 at 18%) with a green check; not deliverable, a red disc (#ff8a7e at 20%) with a red warning mark (!, never ×); can't tell, an amber disc (#f5b544 at 19%) with an amber question mark. The address turns back to plain white.
- Only then do the agent's words after the chip type in, one letter after the other in half a second at most: "is deliverable. Send it here.", "is not deliverable: no mailbox by that name.", "can’t be confirmed: ferngrove.example accepts any address." The line holds the room of the longest of them from the start, unseen, so nothing under it moves when a check is back.
- The chip is a button that copies the address. Its name shows over it after a 400ms rest under a mouse: "Copy". Pressed, "Copied" takes the address's place for 1.4s, centred, while the chip keeps its width, so nothing in the line moves.
- Under the pointer the chip's fill rises to 13% white and its disc grows 10%. A press sinks it to 97% at once (75ms) and lets it back softly (200ms). The keyboard reaches each chip and sees a 2px ring at half white.
- A screen reader hears "Checking maya@ferngrove.example" when a check starts and "maya@ferngrove.example: Deliverable" when it is back, and "Copied" after a press. The chip's name is "Copy maya@ferngrove.example".

Motion:
- The lines rise 6px and fade in (440ms, cubic-bezier(0.23, 1, 0.32, 1)), 60ms apart.
- The band of light takes 1.1s to cross and rests as long. A verdict's disc fades in (200ms) and its drawing draws itself (320ms, 90ms later; the warning's dot 130ms after its stroke). A warning gives one small shake, 1.5px.
- With prefers-reduced-motion there is no band (the address stays plain white) and everything else changes at once.
