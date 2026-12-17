# Edit and resend

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Change what you asked, right where you asked it. Each send is a version, and the message and its answer switch together.

**Use when:** People rephrase a question after reading the answer, and want to compare what each wording got them.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/edit-and-resend.json`
- The files it adds: `components/agent-parts/edit-resend.tsx` and `edit-resend.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/edit-and-resend/

## What it does

- Shows Edit and Copy under the message while the pointer is on it or the keyboard is in the row, and always on a touch screen.
- Turns the message into a box in the same place, at the same width, so nothing else in the thread moves. It grows with the text.
- Sends with Enter or the white key, cancels with Escape. Shift+Enter starts a new line.
- Lets the old answer fade and give up its room, then types the new one in.
- Keeps every try. A switch under the message steps through the versions without moving from under the pointer, and the message and its answer change together.
- Leaves a chevron with nowhere to go in place, dimmed, and its name says why.
- Makes a new version at the end when an older one is edited, so nothing is overwritten.
- Steps the versions with Left and Right from the keyboard, and says “Version 2 of 3” once to a screen reader.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "edit and resend" block for the person's message in an AI chat.

A person sent a message, read the answer, and wants to change what they asked. The usual way replaces the message and its answer, so the first try is gone, or opens a big box that pushes the whole thread down. Here the message turns into a box where it stands, and each send is a version: the message and the answer it got switch together, and every earlier try stays one press away.

- A chat column, 456px wide at most. The person's message on the right: a bubble at most 82% of the column, padding 9px 14px, radius 18 18 6 18, 9% white, 15px text on a 22px line. The answer on the left under it, as plain text, 15px on a 24px line.
- Under the bubble, right aligned, 6px down, a row 28px tall. Two icon buttons, 28px with a 16px line icon in grey (rgba(214, 214, 214, 0.62)): "Edit" (a pencil) and "Copy". They show while the pointer is on the message or the keyboard is in the row (150ms fade), and always on a touch screen. The last glyph lines up with the bubble's edge.
- Edit: the bubble becomes a text box in the same place, at the same width (240px at least) and with the same radius, padding and type, so no word moves. It sinks: 24% black with a 1px edge at 10% white, almost white (62%) while the caret is in it. It grows with the text, one line at a time. The caret lands at the end.
- In the same 28px row, at the right: two small raised keys (28px, radius 8, 13px medium): "Cancel", then "Send" in white (#ececec, #d2d2d2 on hover). Escape cancels, Enter sends, Shift+Enter starts a new line. An Enter that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari). Nothing else in the thread moves while editing. Send opens right over the pencil, so for 400ms after the box opens or closes a press does nothing, and neither does the second click of a double click or an Enter held down.
- Send with an empty box: nothing is sent, "Write something first" shows in amber (#f5b544, 13px) left of the keys, and the caret goes back in the box.
- Send: the box settles back into a bubble where it stands. The old answer fades out and its room closes; then the new answer is typed in. A version switch now stands at the right end of the row: a left chevron, "2 of 2" in grey 13px tabular figures, a right chevron. When the count changes, only the digit that changed moves.
- The message keeps the room of its tallest version, up to six lines, with the bubble at the foot of that room: the row under it stays put, and the chevrons stay under the pointer.
- The chevrons step through the versions. Each step swaps the message and its answer together. A chevron with nowhere to go stays, dimmed to 22% white on purpose, and its name says why: "No earlier version", "No later version". It is never disabled.
- Editing an older version makes a new version at the end ("3 of 3"); the one it came from stays as it was, with its answer.
- Names of the icon buttons show in a small near black label (#0c0c0c, a 1px #3a3a3a ring, 12px) over them after 400ms under a resting mouse, at once from the keyboard, never under a finger. Once one shows, the next shows at once until the pointer has been away for 300ms.
- Copy puts the shown message on the clipboard; its icon gives way to a green check (#6ee7a0) in the same place for 1.5s.
- Keyboard: Tab from the message reaches Edit, Copy, then each chevron; Left and Right step the versions while the switch has focus. Cancel puts focus back on Edit, Send on the message. A screen reader hears "Version 2 of 3" once on each change, and the switch is named the same.
- On a touch screen the buttons are 36px and the row 36px tall. The box's words are 16px there, or an iPhone zooms the page, and the box is wider by as much, so each line breaks where it did.

Motion:
- The old answer's words fade in 140ms (cubic-bezier(0.4, 0, 1, 1)); 150ms after the send its room closes in 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)). The new answer starts 560ms after the send.
- The box settles back in 320ms: its 24% black and bright edge ease into the bubble's 9% white.
- A version step: the message and its answer rise 5px and fade in together, 320ms, cubic-bezier(0.23, 1, 0.32, 1). No slide.
- A digit in the count rolls: the new one in from 60% below in 320ms, the old one out 60% upward in 140ms; going back, the other way.
- A press dips the button at once. With prefers-reduced-motion everything changes at once.

An edit never throws away the earlier try: every version, with the answer it got, stays one press away.
