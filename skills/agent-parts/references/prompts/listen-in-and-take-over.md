# Listen in and take over

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A person listens to an agent’s live call as it is said. When the call goes past what the agent may do, one line says so, and one press takes over without the caller hearing silence.

**Use when:** An agent answers calls and a person watches over several at once: support, billing, bookings. Most calls need nobody, but when one asks for more than the agent may give, the person must step in at once, in the same place every time, while the caller keeps hearing someone.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/listen-in-and-take-over.json`
- The files it adds: `components/agent-parts/listen-in.tsx` and `listen-in.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/listen-in-and-take-over/

## What it does

- Shows the call as it is said: the agent’s words typed in step with its voice, the caller’s landing one at a time, the newest at the foot. Scroll up to read back, and it stays put until you return to the foot.
- Keeps a small live meter in the pill that rises while anyone on the call talks, and rests while nobody does.
- Says in one line when the call goes past the agent’s limit, with a ring mark, and turns the key white. Nothing else on the card is amber.
- Takes over with one press or T, at any moment, flagged or not. The agent tells the caller a colleague is coming, then you are on. A press within 400ms of the last is ignored, so a double click never takes over and hands straight back.
- Marks each hand-over in the transcript with the time, so the record says who spoke when.
- Gives a screen reader each line once, when it is final (all of it shown, unless your app says otherwise), so live speech recognition is never read out word by word.
- Keeps one key in one place: it turns from Take over into Hand back, and its width never changes.
- Prints T on the key as a key cap, on screens with a keyboard. One key as wide as the card, so there is nothing else at the foot.
- Takes the voice’s loudness from your app once a frame, so the call’s own audio drives the meter. Without it the meter stands still: it never makes up a voice.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "listen in and take over" card for an AI agent product.

An agent answers a phone call; a person watches over it from a screen. They read the call as it is said, and when it goes past what the agent may do alone, they take over with one press and hand back with the same key. Supervisor screens often bury this under a call list with a red Barge button: here the call is a transcript, the one key never moves, and the caller never hears silence.

- One dark card, 460px wide at most, radius 20, padding 20. Head: the caller's name in white, 15px semibold ("Maya Lindqvist"); under it, soft grey 13px, what the call is about and the call time in tabular figures ("Refund request, 3:36"). A long name wraps, a long topic ends in an ellipsis, the time is never cut. When a second passes only the digits that changed move. At the right end a pill, 24px tall, radius 8, 12px medium: "Agent on call", "You’re on" or "Ended". Its three words share one cell, centred, so the pill keeps the width of the longest and never jumps.
- 16px under the head, the transcript: a pane with radius 12 and a faint white fill (3.5%), padding 12px 14px, showing a fixed 150px (about five lines). The newest line sits at the foot. Each line is a row: a faint 12.5px speaker name in a 44px column ("Agent", "Maya", "You"), wrapped if longer, no avatars, then the words in 14px/20px. The pane scrolls, with no scroll bar: while you read at the foot it follows each new line; scroll up even a little and it stays where you are until you scroll back to the foot. An edge fades over 28px only while there is more past it.
- The agent's words are typed letter by letter in step with its voice, with no caret. The caller's and your words land whole, one at a time. Words not said yet already hold their room, so a line never re-wraps as it fills.
- When the call goes past the agent's limit, one line joins the transcript in place of a name: an amber ring with a point in it, and the words in the text colour: "Asked for €340.00. The agent may refund up to €200.00." That mark is the only amber on the card. At the same time the key turns white. The agent keeps talking to the caller while it waits.
- A faint centred line, with hairlines either side, marks each change of hands: "You joined at 3:42", "Handed back at 4:10", "Call ended at 4:12".
- In the pill, before its words, a live meter: three bars 2px wide, 2px apart, 10px tall, in the pill's text colour. While anyone talks they follow the loudness the app hands in, each bar at its own speed so they never move as one, and when nobody talks they ease down to 30% of their height. With no loudness from the app they rise in 200ms and stand still at about two thirds while anyone talks: the card never makes up a voice. The transcript already says who is talking, so the meter carries no name.
- Foot, 16px under the pane: one key as wide as the card, 40px tall, radius 12: "Take over", a quiet raised grey before the flag, white with near-black words once flagged (hover #d2d2d2). After the words, a 20px key cap with "T" (10% white on the grey key, 9% black with #2a2a2a on the white one), hidden on touch screens. Taken over, the same key says "Hand back", with no cap. Both words share one cell, so the key never moves.
- Take over works at any moment, flagged or not. The key answers at once and the pill says "You’re on". Nobody is cut off: whoever is talking ends their sentence, then the agent says "Let me bring in my colleague, one moment." so the caller hears no gap, the joined line appears and your words land as you speak. Hand back works the same way: your sentence ends, the handed-back line appears, the pill says "Agent on call", and the agent carries on.
- Ended: the key folds away under the transcript and the pill says "Ended", with no meter.
- The app hands in the transcript as items with stable ids, and the loudness as a function read once a frame (0 to 1). A line whose words may still change (live speech recognition, a line still being said) is marked not final; a line not marked either way is final once all of it shows. The real microphone opens only after the person's own press on Take over, and closes the moment they hand back, the call ends or the page goes.
- Keyboard: Tab reaches the transcript, which the arrow keys scroll (its ring goes round the pane), then the key; T takes over while focus is anywhere in the card. A press within 400ms of the last one and a held Enter are ignored, so one press never takes over and hands straight back. If the key held the keyboard when the call ended, it moves to the pill. The transcript is a log named "Transcript": a screen reader hears each line once it is final ("Maya: No, both of them…"), the flag once ("Needs you. Asked for €340.00…"), and each change of hands; never word by word, never the ticking time.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- A new line rises 6px and fades in over 320ms; when the transcript grows while you read at the foot, it slides up into place in 320ms instead of jumping. A landed word rises 4px in 320ms.
- The flag's ring draws itself round in 440ms and the point fades in after it. A hand-over line's hairlines grow out from the middle.
- The meter's bars move from script through transforms, never a re-render per frame, and the loop runs only while someone talks and the app gives a loudness. When the talk stops they ease down to rest in 200ms.
- The pill and key words swap in place: the old fades out where it stands in 140ms (cubic-bezier(0.4, 0, 1, 1)), the new rises 5px in 320ms. The key's colour changes over 320ms. The foot folds away in 320ms.
- With prefers-reduced-motion everything changes at once and the meter stands still.

Taking over is one press from any moment, in the same place, and the caller never hears silence.
