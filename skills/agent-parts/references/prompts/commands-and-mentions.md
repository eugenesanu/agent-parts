# Commands and mentions

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Type “/” for a tool or “@” for a person or a file. A menu opens beside what you typed, and what you pick becomes a chip in the text.

**Use when:** People hand an agent tools, colleagues and files while they write, without leaving the sentence.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/commands-and-mentions.json`
- The files it adds: `components/agent-parts/mention-menu.tsx` and `mention-menu.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/commands-and-mentions/

## What it does

- Opens a menu from a “/” or “@” that starts a word, hung beside it and grown from its corner.
- Draws a command’s chip in violet, apart from people and files. Rest the pointer on it, in the box or in a sent message, and a small card says what the command does.
- Narrows as you type, and lights the letters you typed in each name.
- Groups “@” into People and Files. Past five rows it scrolls, its foot fading only while there is more.
- Turns what you pick into a chip in the text, with the caret after it and a space.
- Backspace beside a chip lights it first, and the next one takes it out whole.
- Keeps the caret in the text the whole time: arrows, Home and End move the highlight, Enter or Tab picks.
- Escape closes the menu and leaves what you typed as plain text. With no match it says so, with a way to clear.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build "commands and mentions" for the prompt box of an AI agent chat.

While writing to an agent, a person types "/" to hand it a tool, or "@" to bring in a colleague or a file. A menu opens beside what they typed, narrows as they type, and what they pick becomes a chip in the text.

The box:
- A dark box (#1c1c1c, radius 20, padding 14px 12px 10px), lit a little from above, with a fine edge at 7% white; while the caret is in it the edge turns 20% and a 2px ring at 50% white stands 2px outside the box. Text 15px on a 24px line; it grows with the text up to six lines, then scrolls inside. Placeholder "Type / for tools, @ to mention" at 50% white. Under the text at the right, a round 32px Send key: quiet grey with nothing to send, white (#ececec, #d2d2d2 under the pointer) once there is text. Enter sends, Shift and Enter makes a new line. Enter that picks a word (Japanese, Chinese) does neither.
- The text is typed into a see-through textarea laid over a copy of the same text, and the copy draws the chips, so both wrap the same and a chip sits exactly under its words. On a touch screen both are 16px, or an iPhone zooms the page.

The menu:
- A "/" or "@" that starts a word opens it. It hangs from that character: below it when there is room, above the box when there is not (a chat box at the foot of a screen opens upward). Which side is settled once, when it opens. 340px wide, or the box's width when that is less, its left edge 12px left of the character and kept inside the box.
- A floating panel: #0c0c0c, a 1px #3a3a3a ring, a soft shadow (0 10px 22px -8px at 90% black), radius 14, padding 6.
- "/" rows, 40px: a filled icon (16px) in a 28px soft square (7% white, radius 8), the tool's name (14px medium, grey rgba(214, 214, 214, 0.62)), then one faint line after a dot: "Summarize · Shorten a thread or file".
- "@" rows come in two groups under small soft titles, "People" and "Files". A person: their initials on a round 28px disc, the name, their team at the right in faint 12.5px. A file: a file icon in the soft square, the name, where it lives at the right ("Finance / Planning"), at most half the row. A long name or path wraps, never cut.
- Typing narrows the list at once: a name matches when one of its words starts with the typed letters, and those letters are lit white and semibold in each name.
- Up to five rows show; past that the list scrolls, and its foot fades over the last 40px only while there is more below.
- At the foot, after an inset hairline, the keys that work, drawn as signs with no box round them: up and down arrows "Move", a return arrow "Pick", "esc" spelled small "Close". Hidden on a touch screen.
- No match: one 40px row and no foot. "Nothing called “invoice”" (no full stop) in the soft grey at the left, and at the right a small "Clear" key (24px tall, radius 8, 8% white, words at 80% white) that takes the typed letters away and shows the whole list again. The menu keeps its width and its corner.

Picking and chips:
- Enter, Tab or a click picks. The typed "/sum" or "@an" is replaced by a chip, "Summarize", "@Anna Keller" or "budget-q3.xlsx", then a space, with the caret after it. A held Enter picks once, and an Enter within 400ms of a pick does not send the message.
- A chip is a soft tile behind its words: 9% white, radius 6, white words (7 to 1 on it). Its 2px of padding is given back by a negative margin, so the words keep their place. Two chips one space apart give up half of that on the sides that face, so they never touch. A chip is one unbreakable unit: its spaces are no-break spaces and a word joiner follows each hyphen or slash, so it never splits across two lines and moves to the next line whole.
- A command's chip is violet, so a tool reads apart from people and files: a tint of #a58bff at 18%, words #cbbcff (7 to 1 on it); lit, the tint goes to 30% with a 1px ring at 55% and words #ddd3ff.
- Resting the pointer on a command's chip, in the box or in a sent message, opens a small card over it after 400ms: the command's icon in a 28px violet square (#a58bff at 16%), its name in 13.5px medium, and its one line in soft grey under it. The same floating look as the menu (#0c0c0c, a 1px #3a3a3a ring, radius 12, padding 8px 14px 8px 8px), at most 260px wide, kept inside the box. It grows from its bottom-left corner, scale 0.95 to 1, 150ms, and leaves in 140ms. In a sent message the chip takes a Tab stop and the keyboard opens the card at once; the card is its description for a screen reader. There it takes no room until it opens, and it moves left to stay 8px inside the window or a box that crops it, since sent messages stand at the right edge. Typing or scrolling the box closes it.
- A chip is one thing: a caret that lands inside it jumps to the edge it was heading for. Backspace right after a chip lights it first (20% white, a 1px ring at 32%); the next Backspace takes it out whole. Typing into a chip's words turns it back into plain text.

Keyboard: the caret never leaves the field. The field is a combobox pointing at the highlighted row (aria-activedescendant). Up and Down move the highlight and wrap, Home and End jump to the ends, Enter or Tab picks, Escape closes the menu and keeps what was typed as plain text. The pointer and the keys share one highlight (7% white, the words brightening); only the keys draw a 2px inset ring. A press in the menu never takes focus from the text. A screen reader hears how many rows match as the list narrows.

Motion:
- The menu grows from the corner nearest its "/" or "@": scale 0.95 to 1 and fade in, 150ms, cubic-bezier(0.16, 1, 0.3, 1). It leaves the same way, 150ms, easing in.
- A new chip's tile fades in over 200ms. Typing is never animated. With prefers-reduced-motion everything changes at once.

The rule never broken: the menu never takes the caret out of the text, and what was typed stays when nothing is picked.
