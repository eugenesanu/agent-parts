# After the call

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What happened on a call an agent took, on one card: the call as one strip of both voices, what waits for you, what it did, and what was said. Every line plays the call from its own moment.

**Use when:** An agent answers calls on its own, for support, bookings or billing, and a person reads them afterwards. A summary alone asks them to trust it. Here each line can be checked against the call with one press, and the one thing the agent could not decide comes first.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/after-the-call.json`
- The files it adds: `components/agent-parts/after-call.tsx` and `after-call.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/after-the-call/

## What it does

- Draws the whole call as one strip from your recording’s loudness: the caller’s voice in white, the agent’s in grey, silences as dots. With no loudness given, each turn is level bars, never a made-up voice. Marks above it show where the ask and each action happened.
- Puts what waits for a person first, with two keys of the same weight. The pressed one takes the row, then the row settles into a record: “Refunded €340.00 to Maya”, “By you at 14:20”.
- Gives every line its own stretch of the call, and the whole row plays it: press “Refund €340.00 to Maya” to hear the moment it was asked for, and press again to pause. The rest of the strip steps back, what has been heard lights, and a quoted line lights word by word.
- Keeps the stretches the card points at bright on the strip and lets the rest of the call step well back.
- Shows one thing in white: what waits for you, in the card’s only box. What the agent did is grey, and what was said is folded away until you open it.
- Ties each row to the call: point at a row and its mark grows on a soft disc and its stretch of the voices lights. Point at a mark and its row lights.
- Keeps Undo beside what can still be taken back, and folds it away once used.
- The strip is a slider: Space plays and pauses, the arrows move 5 seconds, Home and End jump. The marks answer the pointer only, since each row’s time does the same from the keyboard.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "after the call" card for an AI agent product.

An agent took a phone call alone and a person reads it afterwards. A summary on its own asks them to trust it, and a recording on its own asks them to listen to six minutes. Here every line of the summary carries its moment in the call and plays it with one press, and the one thing the agent could not decide comes first.

- One dark card (#1b1b1b), 460px wide at most, radius 20, padding 20. Head: "Call with Maya Lindqvist" in white, 15px semibold on a 24px line; under it "Today 14:02" in grey, 13px.
- 16px down, the call: a 28px round play key (white, #d2d2d2 under the pointer, a dark 13px icon), then the strip, then the time at the right in faint 12.5px tabular figures, the whole length when nothing plays ("6:12"), the playhead's time while it does; only the digit that changed moves.
- The strip is 28px tall and holds as many bars as its width fits: 2px wide, 2px apart, radius 1, from a 2px dot to 28px. Each bar is one slice of the call: the caller's voice in the text colour (#f2f2f2), the agent's in grey (#8f8f8f), a silence a dot at 22% white. Its height is the loudest of the recording's levels under it (0 to 1, handed in by the app). With no levels it never makes up a voice: each turn is drawn as level bars at half height.
- Only the stretches a line on the card points at (the ask, each action, each quote) stand at full strength. The rest of the call steps well back, as scenery: the caller's white to 26%, the agent's grey to 34%, silences as they are. The eye goes to the moments that matter.
- Over the strip, a 16px lane of marks, each over the middle of its stretch: a 6px grey dot for each action, the amber ring with a point (#f5b544, 11px) for what waits. A press plays from it. A click on the strip itself plays from that point: a click, not a pointer going down, so a scroll that starts on the strip never starts the call.
- A row and its mark answer together. With the pointer on a row, on its time, or on the mark itself: the mark grows (a dot by half, the ring by 28%) and a soft flat disc of its own colour (22% strength, 24px) opens behind it, white for an action, amber for what waits; a band opens behind that stretch of the strip (white at 12%, amber at 22% for what waits, 4px taller than the bars each way, radius 6, at least 14px wide), its bars go white and every other bar drops to 22%; and the row itself is lit. No glow anywhere: the disc and the band are flat fills.
- One rule decides the colours: only what waits for a person is white. Everything that is done is grey.
- Section "Waits for you" (13px semibold, white), 22px under the strip. What waits stands in the card's one box (white at 5% with a fine edge, radius 14, reaching 10px past the words on each side): a row with a 20px mark (the amber ring), "Refund €340.00 to Maya" in white 14px medium, under it "Over the agent’s €200.00 limit" in grey 13px, and at the right its time ("1:26") as a quiet key, faint 12.5px, 24px tall. Under the row, inside the box and as wide as it, two raised keys of the same width and weight, 40px, radius 12: "Decline", "Refund €340.00". They are the only raised keys on the card. Under the pointer the whole box lifts to 8%.
- Section "What it did" (its heading grey): one row per action, a faint check, the action in the past tense in grey, regular weight ("Updated Maya’s billing address", "Was 14 Harbour Street" fainter under it), a quiet Undo (words only, 28px, a tint under the pointer) when it can still be taken back, and its time. Rows are 44px at least, with no lines between them. A row turns white while it is the one in question.
- A press anywhere on the ask row or an action row (not on its keys) plays its moment, the same as its time. A row reaches 10px past its words for a 5% white tint under the pointer and while its moment plays, and a second press pauses.
- "What was said" is one grey heading with a small chevron after it, pointing down: the lines are folded away until it is pressed, and the chevron turns up. A line that starts to play opens them by itself. Inside: lines quoted word for word, each a whole row button: the speaker's name in faint 12.5px ("Maya", "Agent"), the line in grey 13.5px on a 20px line, its time at the right. A press plays that stretch of the call.
- Every line (the ask, each action, each quote) carries its own stretch of the call, from its moment to its end, and a press plays exactly that stretch: the ask 1:26 to 1:34, the address change 3:30 to 3:38, the receipt 5:22 to 5:30. While anything plays, the strip's bars drop to 18% (the marked stretches to 40%) and the bars heard since the press light to full; a 2px white playhead with a 2px ring of the card's colour walks the strip at the call's own pace. A row or a quoted line being played gets a 5% white tint and its time turns into three 2px bars moving like a level meter; a quote's words also light white one by one as they are heard. At the end of the stretch the playhead rests 0.9s, then the strip comes back whole.
- Decided: the pressed key takes the whole row and the other fades, then the pair folds away. After a beat (0.5s) the row settles into a record in the same place: the box lets go, the label becomes "Decided" in grey, the ring becomes a green check (#6ee7a0) that draws itself, the words become "Refunded €340.00 to Maya" and "By you at 14:20". A decline becomes a grey check and "Refund declined". The mark on the strip turns into a plain dot. Both answers: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. A save that fails frees the keys.
- Undone: Undo's room closes, the check turns to a faint undo arrow, the action is struck through in grey and its detail becomes "Undone".
- Keyboard: the play key; the strip is a slider ("The call", "1:26 of 6:12"): Space or Enter plays and pauses, arrows move 5 seconds, Home and End jump. Then each row's time ("Play from 1:26", named "Pause" while its stretch plays), the keys, Undo and each quote. The marks take no Tab stop, since each row's time does the same. When a key the keyboard was on folds away, the keyboard lands on its row's words. A screen reader hears each change once, the latest only: "Refunded €340.00 to Maya.", later "Undone: Updated Maya’s billing address." The slider keeps its value while the call plays and moves on a pause or a jump, so the seconds are never read out.
- Names of the quiet keys show after 400ms under a resting mouse, at once from the keyboard, never under a finger.
- On a card under 380px the two answers stack and a quote's name sits above its words.

Motion:
- The card rises 6px as it arrives (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- Words that change in place leave 5px upward in 140ms (cubic-bezier(0.4, 0, 1, 1)) as the new ones rise 5px in 320ms.
- The picked key spreads in 440ms; the keys fold 380ms later in 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)). Undo's room closes the same way.
- The playhead eases 320ms when it jumps and moves linearly between ticks while playing.
- With prefers-reduced-motion everything changes at once, the record settles at once, and the meter stands still.

Every summary line can be checked against the call itself, and what waits for a person is never buried under the summary.
