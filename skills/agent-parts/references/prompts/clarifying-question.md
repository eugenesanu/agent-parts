# Clarifying question

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent stops before it acts and asks one thing, with three answers at most.

**Use when:** A request can mean two things and a wrong guess costs more than one question.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/clarifying-question.json`
- The files it adds: `components/agent-parts/clarifying-question.tsx` and `clarifying-question.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/clarifying-question/

## What it does

- Asks one question, in the agent’s own line.
- Gives two real choices and a search, never more than three rows.
- Shows the one detail that tells the choices apart.
- The third row searches everyone else: type, and a panel drops with matches.
- The two choices stay clickable while you search.
- After a long run it can sit on the prompt box instead: the box grows to hold the question and stays in view while the chat scrolls. What you type there is the answer, and the question moves into the chat with it.
- When the answers are things to look at, two cuts of a film or two layouts, it shows them side by side. Point at one and it plays. The one you pick goes into the chat as your answer, and plays there too.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "clarifying question" block for an AI chat.

When a request can mean more than one thing, the agent stops before it acts and asks one question.

- The question is the agent's own line in the chat, typed out with a caret.
- Under it, one dark card with three rows at most: up to two real choices and a search.
- Each choice has a round mark with initials, a name, and the one detail that tells it from the other ("Finance, emailed last week").
- The third row ("Someone else") turns into a search field when picked. The two choices stay above it and stay clickable. The field has a bare 28px close button at the right, named "Close search" beside it under the pointer; Escape and a click outside close it too. Its type is 16px on a touch screen, so a phone does not zoom in.
- Typing drops a panel under the card with up to four matches from everyone else: round mark, name with the typed letters in white, team at the right. Up and Down move and wrap at the ends, Enter picks. The pointer and the keys share one tinted highlight; only the keys draw a ring. The panel grows from its top corner (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way in 150ms. Key hints in the panel's footer are drawn icons, not typed arrows.
- No match: the panel shows an icon in a soft circle, "No one called “zed”" with no full stop, and a "Clear search" link under it.
- Number keys 1 to 3 pick a row. Each row shows its key at the right.
- Every way to answer: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.
- After a pick the other rows fold away, the chosen row stays with a check, and the agent carries on in the next line.

Never show more than three rows.

A second place for the same question, for a long run whose chat would push it out of view: on top of the prompt box.

- The question and the prompt box are one surface (radius 20, the box's own fill and edge). Inside it the question draws no card: the question in 15px weight 500, the two choices under it, a hairline inset 16px and as close to the last choice as the line between the two, then the box's text field. The surface takes the box's focus ring.
- When the agent asks, the room over the field opens in 440ms on a drawer curve, cubic-bezier(0.32, 0.72, 0, 1), and the question fades in at once, not typed. The chat above gives up the height and keeps its last line in view.
- There is no third row: the field is it. Its placeholder says "Or type another name", and what is sent while the question waits is the answer. It is in the chat at once, so the room closes in the same moment and the question stands above it as the agent's own line. A name nobody has gets one line back in the chat ("No one here is called “zed”. Who should get it?"), and the room stays closed.
- It never takes the focus when it arrives. A screen reader is told the question.
- In the chat, the finished steps fold into one line ("6 steps done") that opens them again.
- After a click on a choice the other row folds away and the chosen one holds its check for 620ms. Then the room closes in 320ms, and the question and the answer stay in the chat as two ordinary messages. Answered from the keyboard, the focus goes to the field.

When the answers are things to look at (two cuts of a film, two layouts), each choice is a picture instead of a row. This works in the chat and on the prompt box.

- The choices stand side by side in equal columns. Each is one key: a 16 by 9 picture (radius 8, a 1px inner edge at 8% white), and under it the name, the detail that tells them apart ("10 s, one long shot") and its number key at the right.
- A choice can have a short clip without sound. It plays over the picture, from the start and in a loop, while the pointer or the keyboard is on that choice, and goes back to the picture after. A 2px line along the foot of the picture shows how far it has come. The picture stays until the clip's first frame is there, so nothing flashes black.
- A touch screen has nothing to point with, so there the clips play by themselves. With prefers-reduced-motion they do not.
- Picked, the picture is pressed into the card: it shrinks to 94% inside a sunk well, and a tick draws itself on a dark 22px disc in its top right corner. The other choice goes grey where it stands. Nothing folds, so nothing moves under the pointer.
- After 620ms the room closes, and the picked picture travels from the box to its place in the chat in 560ms, fast off the mark with a long soft landing, and lands as the person's own message with the name under it.
- In the chat the picture still plays: while the pointer or the keyboard is on the message, and at a tap on a touch screen. At rest a 22px disc with a play mark sits in its bottom right corner, and fades while the clip runs.

Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.
