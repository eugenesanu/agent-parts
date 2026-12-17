# Answer actions

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The few things to do with an answer, in one quiet row under it. Each button says what it did, right where you pressed.

**Use when:** People copy answers, ask for another try, or tell you an answer was bad.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/answer-actions.json`
- The files it adds: `components/agent-parts/answer-actions.tsx` and `answer-actions.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/answer-actions/

## What it does

- Keeps to four buttons: copy, try again, thumbs up, thumbs down. They show once the answer is whole.
- Names each button in a small label. The first one waits a moment; move to the next button and the label glides there at once.
- Answers a press in place. Copy swaps its icon for a green check for a moment, and nothing in the row moves.
- Fills the thumb you gave. A second press takes it back.
- After a thumbs down it asks why right under the row, not in a pop-up. One press on a reason sends it.
- Lets you type your own reason, or close the question and leave it at the thumb.
- Keeps every try. After “Try again” a small pager shows “2 of 2” and steps back to the earlier answer.
- On a touch screen the buttons get more room to be hit.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build the "answer actions" row for an AI chat: the few buttons under an agent's answer.

The usual way is six or seven small grey icons of the same weight, a tick that flashes for "copied", a pop-up with tick boxes after a thumbs down, and a retry that throws the old answer away. Make it a calm row where every press is answered in place.

- One row of icon buttons under the answer, left aligned, the first icon on the edge of the text above. Four buttons, in this order: copy, try again, thumbs up, thumbs down. Each is 28px with a 16px icon, faint grey, and turns white on a soft tint under the pointer. The row shows once the answer is whole, with a fade and a 6px rise.
- Each button has a name, shown in one small label over it: "Copy", "Try again", "Good answer", "Bad answer". The label is near black with a solid grey edge, so it stands clear of the text behind it.
- The label has two ways to appear. Cold: the pointer must rest on a button for 400ms, then the label rises in over it. Warm: once a label is showing, moving to another button shows its name at once, and the same label glides over to it (200ms) instead of fading out and in. The row stays warm for 300ms after the pointer leaves it, then the wait is back. With the keyboard the name shows at once. A finger gets no label.
- A press is answered in the button itself. Copy: the copy icon swaps to a green check in the same place, and back after 1.5 seconds. The old icon shrinks to half and blurs out (200ms) while the new one grows from half and sharpens in (200ms), both on cubic-bezier(0.32, 0.72, 0, 1). No word is added and nothing in the row moves. The label over the button reads "Copied" meanwhile, and a screen reader hears it once. Nothing changes if the copy fails.
- Thumbs up: the thumb fills, and the label over it says "Thanks" for 1.7 seconds, under a finger too. It takes no room, so no button moves and the next press lands where it was meant. A second press takes the verdict back.
- Thumbs down: the thumb fills and one quiet grey box with no border opens right under the row. It asks "What went wrong?" and offers the reasons as raised chips of the same weight (32px, radius 10), each a whole press: "Not correct", "Not what I asked", "Too long", "Something else". One press sends the reason, the box folds away, and the label over the thumb says "Noted, thanks". No pop-up, no tick boxes, no second Send.
- "Something else" turns the reasons into one line to type in, with a round send button that lights once there is text. Enter sends.
- A small cross closes the box and leaves it at the thumb. A reason is never required.
- Try again asks for a new answer and keeps the old one. From the second try on, a pager stands at the far end of the row: an arrow, "2 of 2", an arrow. The arrows step through the tries and wrap round.
- Copy, Try again, the thumbs and the reasons, each on its own: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. The pager's arrows take every press.
- On a touch screen the buttons are 36px with more air between them, and no names show on hover. The field's text is 16px there, or an iPhone zooms the page.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A thumb's thanks rises in like a name does, in 200ms, and fades out in 140ms.
- The box under the row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms and closes in 320ms.
- A press answers at once: the button dips to 95% of its size for as long as it is held.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
