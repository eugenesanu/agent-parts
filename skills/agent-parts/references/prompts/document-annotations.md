# Document annotations

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent’s notes stand in the margin, level with the words they are about. Select any words to add your own, or to ask about them.

**Use when:** An agent reads a contract, a report or any long document for someone, and that person wants to answer on the page, not in a chat beside it.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/document-annotations.json`
- The files it adds: `components/agent-parts/doc-notes.tsx` and `doc-notes.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/document-annotations/

## What it does

- Shows how far the agent has read: a line grows down the edge of the pages. Nothing is dimmed, so every word stays readable.
- A note lands as the agent passes its words. The words turn white on a solid dark mark, painted like a highlighter goes over a line, and the note stands in the margin, level with them.
- At rest a note is one quiet line. Open, it is a card with why, and the notes round it give way. A ring is the agent’s, a filled dot is yours, an amber ring with a point in it is the one to read first.
- Note and words light each other up under the pointer. A press on either opens the note.
- Select any words and two keys appear over them: “Add note” and “Ask”. The note is written in the margin, beside the words, not in a box over the page. Pick other words half-way and the text comes along.
- The same without a pointer: with the keyboard on the pages, Up and Down pick a paragraph and Enter goes to the two keys. The keyboard always lands somewhere: the new note, the pages, or Undo.
- Checked for contrast: white words on a mark stand at 7 to 1 or more, and the quietest text at 4.5 to 1.
- A question stays where it was asked. The agent’s answer is typed under it, next to the clause it is about.
- Under the pages, where it covers none of them: the page in view and two arrows that walk the notes. A removed note can be put back from there for six seconds.
- The pages take any real text: your own markup or the text layer of a PDF renderer. A note finds its words by quoting them.
- On a narrow card the margin goes, and the open note stands over the foot of the pages.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build "document annotations" for an AI agent product: the agent reads a document and leaves its notes on the page, and a person adds notes and questions the same way.

The usual way is a chat beside the document: the agent writes "clause 4.1 is unusual" and the person scrolls to find it, then types "what about the bit on subletting?" and the agent guesses which bit. Put both sides on the page instead. A note stands next to the words it is about, and a question is asked by selecting the words.

- One dark card with large round corners, up to 820px wide. At the top what this is in white ("Lease check"), what it is about under it in grey ("Unit 3, 14 Calder Street"), and a quiet grey pill in the corner: "Reading" with a soft band of light crossing it while the agent reads, then the count ("4 notes").
- Under the head a darker sunk pane, 480px tall, that scrolls. On its left the document: real pages, a little lighter than the pane, in a serif, with a faint running head and, at the foot, a page number, both in tiny monospace capitals. On its right a margin, a bit more than a third of the width. Pages and margin scroll as one sheet.
- The pages hold real text that can be selected: your own markup, or the text layer of a PDF renderer. A note says where it is by quoting its words ("page 2, 'including the roof, the structure and the outside walls'"), and the part finds them. Never store pixel positions.
- While the agent reads, a thin line grows down the left edge of the pane, with a small white tick at its end, level with the line it is on. Never dim what it has not reached: those words stay at full strength, so they can still be read.
- A note lands as the agent passes its words. The words are painted like a highlighter goes over a line, left to right, one line after the other: a solid dark grey for a plain note, a solid dark amber for one to read first, and the words on the paint turn white. Keep the paint dark: white words on it stand at 7 to 1 or more, never on a mid grey. Each mark has a fine edge at 3 to 1 against the page, so it is not told by its tint alone. Amber is the only colour on the card.
- In the margin the note stands level with its words. At rest it is one quiet line: a small mark and a title ("You pay for the roof"). The mark is a ring for the agent, a filled dot for a person, and an amber ring with a point in the middle for the note to read first, so it is not told by colour alone.
- A press on a note, or on its words in the document, opens it: a card lighter than the pane, with a solid edge, that holds the title, why in one or two grey lines ("Tenants usually repair the inside only. Ask to take the roof, the structure and the outside walls out."), who wrote it in small faint type ("Agent"), and right after it a bare bin button to remove it: never at the far end, where the send key of a note just saved stood a moment ago. One note is open at a time. The open note stays level with its words, the ones above it give way upward and the rest downward. The document glides so the words and the note are both in view.
- Under the pointer a note and its words light each other up: the row gets a faint tint, the paint gets a little lighter and its edge brighter.
- Select any words in the document and a small floating bar opens over them with two keys: a pencil and "Add note", a question mark in a bubble and "Ask". The selection stays painted. If there is no room above the words, the bar opens under them.
- The same without a pointer: the pages take the keyboard, with a ring round them. Up and Down pick one paragraph after the other, Enter goes to the two keys, and the line under the pane says so while the keyboard is there. The keyboard is never left nowhere: after a save it is on the new note, after a cancel back on the pages, after a remove on Undo.
- A press on either key opens a small composer in the margin, level with the words, not in a box over the page: a faint label ("New note", or "Ask about these words"), a bare x to cancel, a field that grows with the text, and a round send key that turns white once there is something to send. Return sends, Shift and Return makes a new line. A Return that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari), nor does one held down. Words picked while a note is half written take the composer over to them with its text, so nothing typed is lost. The send key is never disabled: pressed empty, the press goes to the field.
- A saved note is a person's: a filled dot, their words as the title, "You" under it. Its words get the plain paint.
- A question stays where it was asked. While the agent works, "Reading it again" stands under it with the band of light. Then the answer is typed out there, one letter after another, in grey ("No. It bans sharing any part of the unit. Ask for subletting with the landlord's consent."). Under it: "You asked".
- Under the pane, outside it, so it covers no line of the document: on the left one faint line until a person has added a note ("Select words to add a note or ask"), on the right an up arrow, the page in view ("Page 2 of 2"), a down arrow. The arrows are bare 28px buttons with their names over them under the pointer ("Previous note", "Next note"). They walk the notes in the order they stand on the pages. Up and Down in the margin do the same.
- Removing a note takes it away at once, paint and all. For six seconds the arrows give way to "Note removed" and a small raised key, "Undo", which puts it back where it was, open. The six seconds wait while the pointer is on it.
- Save, Ask, remove and "Undo": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.
- Escape steps back one thing at a time: the picked words, then the composer, then the open note. It also puts away the name shown over a small key.
- Quiet text is still text: the faintest type on the card stands at 4.5 to 1 against what it is on. Every key shows a ring when the keyboard is on it, and the composer gets a brighter edge while its field has the keyboard.
- On a card narrower than 620px there is no room for a margin. Size it by the width of the card, with a container query, not by the screen. The page takes the whole width, and the open note, or the composer, stands over the foot of the pages as a sheet.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px. A note fades in with a 6px rise as its paint starts.
- The paint sweeps across each line in 520ms, the next line 130ms after the one before.
- A note opens, and the notes round it move, on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms).
- The bar over picked words opens from the words, from 95% of its size, in 150ms.
- The reading line glides from one place to the next at a steady pace, never back up the page.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the document jumps instead of gliding.
