# Failed step

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A run stops at the step that broke, says why, and picks up from there.

**Use when:** An agent runs several steps and one can fail without undoing the rest.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/failed-step.json`
- The files it adds: `components/agent-parts/run-steps.tsx` and `run-steps.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/failed-step/

## What it does

- Says why in one plain sentence, and what is safe.
- Asks once, with two ways forward.
- Keeps the finished steps. Retry starts at the broken one.
- Shows only the keys the app can act on, and takes a double-click as one press.
- Ends in red when the run gives up, in grey when someone stops it.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "failed step" panel for an AI agent product.

An agent runs several steps in a row and one of them breaks. Starting the whole run again would redo work that already landed, so the run stops at the broken step, keeps every finished one, says why in plain words, and asks the person once: try this step again, or go on without it.

- One dark card, up to 420px wide, radius 20, padding 20px 20px 8px. The run's title at the top left ("Reconcile March invoices", 15px, weight 600) and a pill at the top right (24px tall, radius 8, 12px words) that says where the run stands: "Step 2 of 4" while it runs, "Needs you" when a step fails, "Done" in green at the end, "Failed" in red when the run gave up for good, "Stopped" when a person stopped it. Only Done and Failed are coloured; every other pill is the plain grey one with white words. The card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.
- While the run goes on, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms, also when it fails or needs the person. With reduced motion it stands still.
- Under it, the steps in order. Each step: an 18px mark at the left, 12px from its label (14px, weight 500), one quiet line under the label (13px, soft grey), and, once the step ends, how long it took at the far right ("2 s", 12px, faint, tabular figures). A 1.5px line joins each mark to the next and lights up once the step above has ended.
- Not started: a faint hollow ring, a dim label, and the line says what the step will do ("42 invoices in the March folder").
- Running: a white arc that turns on a faint ring, a band of light that crosses the label, and the line shows live progress ("Matched 18 of 42").
- Done: the arc closes into a soft white disc with a tick; the line gives the result ("42 invoices read").
- Skipped: a ring with a short dash, a dim label, "Skipped by you".
- Failed: a soft red disc with a red "!" (never a cross). The run stops there. The step's line gives way to a box that opens under the label (10px below it, radius 14, white at 5%, padding 14px 14px 12px): why it failed in one plain sentence, typed out ("The ledger did not answer for 30 seconds.", 13.5px), then what is safe in soft grey ("Nothing was written. Steps 1 and 2 are saved."), then two raised keys 8px apart (40px tall, radius 12, 14px words): "Retry from here" in white with a retry icon, since it is what the agent recommends, and "Skip step" in dark. A failure with no reason still gets its box and keys.
- A key is drawn only when the app can act on it: no Retry or Skip handler, or a step marked as one that must not run twice or cannot be skipped, and that key is left out. A run that failed for good or was stopped keeps the reason and shows no keys.
- Pressed, the key's step leaves the failed state: Retry turns it back to running ("Trying again"), Skip to skipped. The box folds shut and the step's own line comes back.
- One press is one press. A double-click, Enter twice or a held key counts once: a second press within 400ms of the first is ignored, and so is a press on a step that is no longer failed. While its box folds shut the box is inert, so its keys cannot be pressed on the way out. The card gets shorter as the box folds, so the rest of a double-click can land on the next step or below the card: wherever it lands on the page, it selects no words and takes no focus.
- Keyboard: the keys are reached with Tab in reading order and carry a 2px white ring at 50%, 2px out. The keys stay out of reach until the reason has finished typing. When they fold away, focus moves to the step itself, whose new line says what happened, with no ring.
- Screen reader: every step says its state in words after its label ("Not started", "Running", "Done", "Failed", "Skipped"), and the running step is marked as the current step. A failure is announced once, naming the step, then why and what is safe ("Post to ledger failed.", then the reason). The keys sit outside the announced part, so their arrival after the typing does not repeat it. A step that fails again builds a fresh box, so it is announced and typed again. The pill says each new state once, politely.
- Narrow: under 300px of room inside the card the two keys stand one over another, full width, white key first. No key label is ever cut: a long label wraps inside its key. A long step label wraps and its time keeps its room.

Motion:
- The steps rise 6px into place in 440ms on a quick-off, soft-landing curve (cubic-bezier(0.23, 1, 0.32, 1)), 50ms apart. The pill's new words rise 6px in 320ms on the same curve.
- A turning arc takes 800ms a turn; the band of light crosses a running label in 1.1s and rests as long. A finished arc closes its ring in 440ms and the tick draws on as a stroke in 320ms.
- Failed: the red disc fades in and the "!" draws on as the mark and the label shake once, 3px side to side, in 440ms. The box opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms and closes in 320ms. The reason types at 15ms a letter with a thin caret, its full height held from the first letter. Then the safe line and the keys fade in and rise 6px (440ms), the keys 90ms after.
- A press answers at once: the key gives to 97% in 75ms and its shadow closes up.
- Drawn still for a picture, nothing moves, and the running label is plain white. With prefers-reduced-motion everything changes at once, the reason appears whole, and the running label is plain white.

Never leave a key that no longer does anything: a key that cannot act is not drawn, and a key on its way out cannot be pressed.
