# Run timeline

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A run laid out along time. Every step is a bar on its own lane, so you see where the time went and what waited for a person.

**Use when:** A run is over, stuck or failed, and somebody asks what took so long.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/run-timeline.json`
- The files it adds: `components/agent-parts/run-timeline.tsx` and `run-timeline.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/run-timeline/

## What it does

- Gives each step its own slim lane, as long as the whole run. The step is the part of it that is lit.
- Puts one axis over the lanes, with round marks: every minute, not every 47 seconds. On a narrow card it shows fewer, so none touch.
- Draws waiting for a person in striped amber, the one accent. The line under the title is its key, with the total when the run waited more than once.
- Shows a try that failed as a short red bar, with the retry right after it on the same lane.
- Ends a run as Done, Failed or Stopped. What never started keeps its empty lane.
- While it runs, a fine line marks now. The step in hand grows with the clock.
- A line follows the pointer across every lane and reads the moment it stands on.
- A row opens to what happened, in a sentence or two, with the tool’s name in small type.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "run timeline" for an AI agent product: one run laid out along time.

The usual way is a log: four hundred lines with timestamps, where nobody can see that half the run was spent waiting for a person. Draw the run instead, so "what took so long?" is answered at a glance.

- One dark card with large round corners. At the top what the run was for in white ("Refunds for 14 late orders") and a quiet grey pill in the corner (24px tall, radius 8): "Running" and "Waiting for approval" in white on grey. A run ends one of three ways: "Done" in green on a green tint, "Failed" in light red on a red tint, or "Stopped" (a person stopped it) in white on grey. The pill keeps the room of its longest word, so the title never rewraps when the word changes; a word longer than 60% of the card ends in "…" with the whole word as its hover label.
- Under the title one grey line that says where the time went: all of it ("4 min 12 s", and "1 min 32 s so far" while it runs), then a small striped amber swatch, the same pattern as the waiting bar, with "Waiting for a person": the key to the chart. When the run waited more than once the key carries the total ("3 min 40 s waiting for a person"); with one wait the row already says how long. The key holds its place, unseen, before any waiting.
- Then an axis: small faint marks at round moments ("0", "1 min", "2 min" … "5 min"), five gaps at most. Pick the step from 5 s, 10 s, 15 s, 30 s, 1 min, 2 min, 5 min and up, and end the axis on a round mark. Give it a length the run is expected to take, so it does not stretch every few seconds. Every time on the card, marks included, is written one way ("30 s", "1 min 30 s", "1 h"), through one function the app can replace. Where two marks would come within 8px of each other, show every other one, counted back from the end, or fewer.
- Under the axis one row per step. A row is two lines: the step's name in white with how long it took at the far end in grey ("18 s", "2 min 10 s"), and under them a slim lane, 6px tall, as long as the whole run, in a faint grey. The part of the lane where the step ran is lit.
- The agent at work is a near white bar. Waiting for a person is striped amber with a fine amber outline: the one accent on the card. A try that failed is a short red bar, and the retry stands right after it on the same lane, 2px apart: its start gives way, its end stays on its moment.
- A step that has not started has a faint name, an empty lane and no time. When a run fails or is stopped, what it never reached keeps that look.
- A name too long for its row ends in "…", with the whole name as its hover label; the time keeps its room.
- While it runs: the step in hand grows with the clock. A working bar is a little dimmer, a waiting bar lets its stripes drift. A fine tick on every lane marks now, so the ticks line up into a column without running through the names. It leaves once the run is over.
- Under the pointer the same kind of tick follows on every lane, and a small chip on the axis reads the moment it stands on ("2 min 30 s"), leaning so it stays inside the card at both ends. The marks dim while it reads.
- A row with something to show is a button; a row with nothing to show is plain text, with no Tab stop. Once its step is over a button row shows a small chevron after the time that points down and turns over when open, and it opens to a quiet grey box with no border under the lane: what happened, in a sentence or two ("The payment provider timed out on the first try. The second try sent all 14."), and the tool's name and number of tries in small faint type ("refunds.create · 2 tries"). Opening one never shuts another, so the row just pressed never jumps.
- Keyboard: the button rows are in reading order, each with a 2px ring at 50% white, inset 2px. Enter or Space opens and closes. A second click of a double-click, a held key and any press within 400ms of the last one that opened or closed a row, on whichever row, are ignored, so a row never flickers shut.
- Screen reader: the pill is the status line and says each change once ("Waiting for approval", "Failed"). Each row also says in hidden words what its lane shows in colour: "Done", "In progress", "Waiting for a person", "Waited for a person", "Failed once, then done", "Failed 2 times", "Stopped", "Not started". The axis and the lanes are hidden from it.
- Width: the card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.
- Narrow: the card is measured by its own width. Under 360px of room inside it the key under the title takes its own line from the start, so the rows never move while the run goes on.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 8px, then the rows fade in with a 5px rise, 36ms apart.
- When the axis gets a new end, the bars and the marks glide to their new places in 500ms.
- A row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and nothing drifts.

Never let the rows move while the run goes on: a changing pill, a growing time or the arrival of the waiting key must not rewrap anything above them.
