# Failed answer

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

An answer that stops before its end keeps every word that arrived, says in one line what went wrong and what happens next, and offers the one key that helps.

**Use when:** An answer can be cut off half-way: by the network, by a usage limit, or by the person pressing Stop.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/failed-answer.json`
- The files it adds: `components/agent-parts/failed-answer.tsx` and `failed-answer.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/failed-answer/

## What it does

- Keeps every word that arrived, ending where they stopped. No full stop is added, and no dot or caret is left at the end.
- Lost connection: a red “!”, “Trying again in 0:04” counting down, and “Retry now”. Offline, it waits and tries the moment the connection is back.
- Reconnecting is one word with a band of light. Once through, the line folds away and the answer carries on from its last character, never typing a word twice.
- A reached limit is not a fault, so it has no red: a grey clock, when the limit resets, and “Copy what arrived”.
- Stopped offers “Continue” and “Try again”. A fresh answer keeps the old one as version 1 of 2.
- Is read out once by a screen reader when the line opens. The countdown is never read.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "failed answer" block for an AI agent product: the agent's answer in a chat when it stops before its end.

An answer can be cut off half-way: the connection drops, the person reaches their usage limit, or they press Stop. The usual way throws the half answer away or covers it with a red error box. Keep every word that arrived, say in one line what went wrong and what happens next, and give the one action that helps.

The answer:
- Plain text, 15px on 22px lines. A blank line starts a paragraph, 12px below the last. A long link breaks where it must.
- Typed as it arrives, with a thin caret (1.5px wide, the colour of the text) after the last character: at least 2 characters every 22ms, and whatever is waiting is typed out within about half a second, so a burst never piles up.
- When it stops, the words end exactly where they stopped. No full stop is added, and no dot or caret is left at the end.
- What is there when the answer is first drawn is drawn at once. The same words are never typed twice.

The line under it:
- It opens once the last word that arrived is typed, 14px under it, by a fold: the grid row goes from 0fr to 1fr (440ms open, 320ms closed) and its words fade in.
- 14px words on 20px lines. An 18px mark on the left, the words 10px after it, the keys pinned at the right end, so they never move when the words change. Each sentence wraps whole. In an answer narrower than 400px the keys stand under the words.
- Small raised keys: 28px tall, radius 8, 13px words. None is white: no key outweighs the answer.
- "Retry now", "Continue" and "Try again": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. The version arrows take every press.

Connection lost:
- Mark: a disc tinted with red at 17%, and a red "!".
- "Lost the connection." in soft grey, then, fainter, "Trying again in 0:04". The app counts down whole seconds, as plain text with tabular figures: each second simply replaces the last, with no animation. At nought it tries again by itself.
- Key: "Retry now".
- Offline, with no connection at all: "You’re offline. Waiting for the connection", and no countdown. It tries again the moment the connection is back.
- While it tries: the line becomes one word, "Reconnecting", crossed by a band of light every 2.2s. No mark and no key. A keyboard user who pressed Retry now lands on the line.
- Once through: the line folds away and the answer carries on typing after its last character.

Limit reached:
- Not a fault, so no red. Mark: a grey disc with the hands of a clock.
- "You’ve reached today’s limit." then, fainter, "It resets at 18:00." The app formats the time.
- Key: "Copy what arrived". Pressed, it says "Copied" with a green check that draws itself in 320ms, for 2 seconds, at the same width.

Stopped by the person:
- Mark: a grey disc with a small rounded square, the mark of the Stop button they pressed.
- "Stopped", in faint grey.
- Two keys of equal weight: "Continue" carries on from where it stopped; "Try again" writes a fresh answer.
- Try again keeps the old answer as version 1. Under the answer a small switch appears: a chevron left, "2 of 2" (only the digit that changes rolls), a chevron right. Each chevron is a 28px button with its name in a tooltip; one with nowhere to go stays in its place, dimmed. The left and right arrow keys step through. An older version shows its line without keys.

Screen reader:
- One polite status line, said once when the line opens: "Lost the connection. The answer carries on once it is back." It does not change while counting down, offline or reconnecting. The countdown is never read out.
- A key that goes hands focus on: Retry now to the line, Continue and Try again to the answer.

Motion:
- The mark, words and keys of the line rise 5px and fade in over 320ms on cubic-bezier(0.23, 1, 0.32, 1). When only the words change (offline, then back), only the words rise again.
- Reduced motion: no typing (the words appear at once), no band of light, no roll; the fold and the fades take 1ms.

Never throw away words that already arrived, and never show a failure without saying what happens next.
