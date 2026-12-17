# Scheduled task

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent set up a task that runs on a clock and shows it before it is scheduled: when it runs next and what it can touch. Once scheduled the card folds small, those facts one press away behind a chevron, and a switch in its corner pauses it in one press.

**Use when:** The person asks for something to happen again and again (a weekly summary, a daily check, a monthly report) and the agent will do it later, on its own, without them watching.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/scheduled-task.json`
- The files it adds: `components/agent-parts/scheduled-task.tsx` and `scheduled-task.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/scheduled-task/

## What it does

- Shows the task as label and value rows before anything is scheduled: the next three runs, where it sends what it makes, and what it can read.
- Says the time zone with the time, “Every Monday at 09:00 (your time)”, as the app writes it.
- Schedule reads “Scheduling…” until the app answers. Then a green check draws “Scheduled”, the switch comes into the corner, and the keys become Run now and Edit.
- Confirms it in colour: the moment it is scheduled, one wide wave of blue, violet, pink and peach rises across the card and sinks.
- Once scheduled, folds the facts behind a chevron after its news line, so the card is its name, one line and its keys.
- Keeps the first key the next thing to do with the task: Run now, “Running…” while it runs, Run again after a failed run, Resume while paused.
- Pauses in one press on the switch: the line reads “Paused” and the next run waits for Resume.
- While a run is going, says what it is touching: “Reading Billing”, under a moving band of light.
- After a run, one line says when it ran and what it made, with View; a failed run gets a red “!” and why.
- Moves focus to the task’s name when Schedule leaves, and says each change once to a screen reader.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "Scheduled task" card for an AI agent chat: the agent set up a task that runs on a clock, and the person confirms it before it is scheduled.

The person asked "Every Monday at 9, send me a summary of new invoices." The usual answer is "Done, I'll do that every week": no next date, no word on what it reads, and no way to stop it short of asking again. Here the card says when it runs next and what it can touch, before it is scheduled and every moment after, and a switch in its corner pauses it in one press.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62).
- While the task waits for Schedule, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Head: a 36px tile (radius 10, white 8%) with a filled 18px calendar icon, then the name, 15px semibold on 24px ("Monday invoice summary"), and under it in soft 13/18 when it runs, with the time zone: "Every Monday at 09:00 (your time)". At the right a 40px corner is kept empty, so the words never rewrap when the switch arrives.
- 12px down, the facts as label and value rows, 13.5px, the label soft in an 88px column, the value medium with tabular figures, divided by hairlines (white 7%), each at least 40px: Next runs "Mon 2 Mar" with "Mon 9 Mar" and "Mon 16 Mar" under it in soft regular; Sends to "This chat and your email"; Can read "Billing". A long value wraps, and a long address breaks where it must: what the person agrees to is never cut.
- 12px down, two raised keys at one width, 40px, radius 12, 8% white lit a little from above, 8px apart: "Cancel" and a white "Schedule" (#ececec, words #121212, hover #d2d2d2).
- The part takes formatted strings: dates and times come as the app writes them.

Schedule:
- Pressed, it reads "Scheduling…" until the app answers (never greyed; a second press does nothing). Then a line folds open 8px under the head (440ms on a drawer curve, cubic-bezier(0.32, 0.72, 0, 1)), 40px, 13px: a green check (#6ee7a0) in an 18px mark that draws itself, and "Scheduled" in green.
- The switch comes into the corner (scale 0.95 to 1 and a fade, 320ms, 180ms late): a 34 × 20 track on a 40 × 28 key, on with a green knob on green at 28%. Under the pointer, while off, the knob brightens. Its name is "Runs on schedule"; under a resting mouse it says what a press does, "Pause" or "Resume".
- The facts fold away (320ms), so the card is the head, one line of news and the keys. Right after that line's words, the chevron 10px from them, sits a small ghost key, 28px, radius 8, with a 16px chevron in faint white, named "Details" (its name shows after a 400ms rest, as the switch's does, at the key's right side so the line's fold never clips it and the words stay clear). Under the pointer it gets a 8% white fill, the chevron turns white and nudges down 1.5px. Pressed, the facts open under the line (440ms, drawer curve), each row after a hairline, the chevron turns over (320ms) and the key keeps a 6% fill while they are open.
- The keys become "Run now" and "Edit", in the same places. The first key is always the next thing to do with the task: "Run now"; "Running…" while it runs; a white "Run again" after a failed run; a white "Resume" with a small filled play mark before it while paused. It turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored: a double click on Resume never starts a run.

Live:
- Paused, the knob slides left and goes grey (#8c8c8c on a sunk track) and the line reads "Paused" in soft words after two soft bars. In the facts the later runs fold away and the next run reads "When you resume it".
- Run now: the line reads "Reading Billing" under a moving band of light, after an open soft ring. Done, it reads "Ran just now, 14 invoices", a check drawn before it and a 28px "View" key at the far end of the line, away from the chevron. The dates don't move: a run by hand is not a run on the clock.
- After a Monday run: "Ran Mon 2 Mar, 14 invoices", and the next runs read Mon 9, 16 and 23 Mar.
- Failed: a red "!" on a red disc (#ff8a7e at 17%) and "Last run failed: Billing didn't answer", the reason soft. The first key reads "Run again".
- Cancel instead of Schedule: the facts and the keys fold away and the line says "Not scheduled".

Keyboard and screen reader:
- The facts are a description list named "Task". The Details key says whether it is expanded and names the list it opens. The switch is a switch, checked while it runs on schedule.
- When Schedule leaves, focus goes to the task's name, never the page.
- One status line says each change once: "Scheduled. First run Mon 2 Mar.", "Paused. It won't run until you resume it.", "Running now, reading Billing.", "Ran just now. 14 invoices.", "Last run failed: Billing didn't answer".

Narrow (the card's own width, not the window's): a no-break space keeps "(your time)" in one piece when the line wraps. Under 340px of room the label column is 80px; under 260px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the head, each row and then the keys follow 36ms apart.
- Words that change rise 5px into place (320ms). Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed); what leaves fades in 140ms, before its room closes. A press dips a key at once; the switch shrinks to 0.97.
- Scheduled, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, where Schedule was, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- With prefers-reduced-motion everything changes at once and the running words are plain soft text; the switch's name still waits 400ms for a resting mouse.

The rule never broken: the person always sees when it runs next and what it can touch, and can pause it in one press.
