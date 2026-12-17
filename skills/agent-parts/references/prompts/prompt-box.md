# Prompt box

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Where you tell the agent what to do. It keeps taking messages while the agent works, and lines them up.

**Use when:** People talk to an agent that takes a while, and think of the next thing before it is done.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/prompt-box.json`
- The files it adds: `components/agent-parts/prompt-box.tsx` and `prompt-box.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/prompt-box/

## What it does

- Grows with the text, up to six lines, then scrolls inside.
- Lights the send button once there is something to send. Enter sends, Shift and Enter makes a new line.
- Shows the shortcut once you type: “Enter ↵” comes out from behind the button and settles beside it.
- Shows attached files as chips in the box, each with a way to remove it.
- While the agent works, Stop splits off from Send like a drop and settles beside it. Send never moves.
- Or, with one setting, Stop takes Send’s place while there is nothing to send.
- Takes a message sent in the meantime and holds it above the box as “Next”, until its turn.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "prompt box" for an AI agent chat: the box where a person tells the agent what to do.

An agent takes a while. People think of the next thing before it is done, so the box keeps taking messages while the agent works.

- One dark box with large round corners, lit a little from above, with a fine edge and a soft shadow. Under the pointer the box lifts a shade and its edge brightens a little. While the caret is in it the edge goes to 20% white and a 2px ring at 50% white stands 2px outside it. No glow.
- The text grows the box as it is typed, up to six lines, then scrolls inside. Placeholder: "Ask, or say what to do". Enter sends, Shift and Enter makes a new line, and Enter that picks a word (Japanese, Chinese) does neither. On a touch screen the text is 16px, or an iPhone zooms the page.
- Once there is something to send, the shortcut shows left of the send button: the word "Enter" in small faint text and a small return arrow after it, as an icon with no box round it, 10px from the button. It comes out from behind the button (half its size at first, 440ms on the ease-out curve) and goes back in when the box is empty again. It is a reading, not a button: no fill, no edge, no pointer. Hidden on touch screens.
- Under the text, a row of round buttons: a plus at the left to attach a file, and Send at the right with an arrow up.
- A button that is only an icon names itself in a small near-black label with a grey edge, after the pointer rests on it for 400ms, at once from the keyboard, never on a touch screen. At the box's edges the label lines up with the button's outer edge, so it never hangs out past the box.
- Send is quiet grey while there is nothing to send, and a lit white key once there is text or a file. Pressed with nothing to send, it puts the caret in the box.
- Attached files show as chips at the top of the box: a file icon, the name, the size in light grey, and a small remove button. A removed chip closes up sideways, so the chips after it slide over instead of jumping.
- While the agent works, a stop button with a small square splits off from Send like a drop and settles at its left. It comes out from behind Send, the two shapes stay joined by a neck for a moment, then part. When the agent is done, Stop flows back into Send. Send stays where it is, because a message can still be sent, and Stop keeps one place for as long as it is there.
- How the drop is made: both buttons have solid fills and sit in one wrapper. Stop travels 38px on cubic-bezier(0.45, 0.1, 0.1, 1) in 640ms, growing from 70% of its size: a slow swell, a quick parting, a soft landing. While they move, and only then, the wrapper gets an SVG filter: a blur of 3.2, then a colour matrix that sharpens the alpha again (multiply by 18, subtract 7), then the crisp buttons drawn back on top of the result. At rest there is no filter.
- A second version of the same box, picked by one prop: Stop takes Send's place. While the agent works and there is nothing to send, the one button is Stop and its arrow turns into the square. Once there is text it is Send again, and what it sends waits its turn.
- A message sent while the agent works is not lost and does not interrupt: it waits above the box in small grey words, "Next" in faint text, then the whole message, wrapped and never cut, then a small button to take it out. When the agent is done, the line leaves and the message goes.
- Send, Stop and the small remove buttons: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open. Enter in the text still sends right after the first letter, and while the agent works. If a send fails, its words come back to the box, unless new ones were typed.

Motion, the part that matters here:
- Typing is never animated: the box takes the height of its text at once.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320ms). Nothing bounces or runs past its place.
- A block that comes or goes (the files, the queue) first makes or gives back its room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- A press answers at once: a round button dips to 95% of its size for as long as it is held.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
