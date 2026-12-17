# File made

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent made a file and hands it over. The card says what the file is and what is in it before anyone opens it: its sheets by name and their first rows, with a preview that opens in place.

**Use when:** The agent’s answer is a file: a spreadsheet, a report, an export. The person should see what is in it before they download it or send it on.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/file-made.json`
- The files it adds: `components/agent-parts/file-made.tsx` and `file-made.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/file-made/

## What it does

- Names the file, with what it is under the name as the app writes it: “Spreadsheet · 3 sheets · 48 KB”.
- While the file is being made, says so in one line with a band of light, and which sheet it is on; only the digit rolls. Nothing stands in for the preview until there is one.
- Made, the preview folds open under the name: the sheets by name along its top, and the first three rows of the one picked, the last fading into the sheet.
- Pressing the rows or the chevron opens the whole sheet in place; switching sheets softens the new one in, and the preview eases to that sheet’s own height, the keys following.
- Download turns its arrow into a green check and says “Downloaded” for a moment; Open is the white key.
- If the file could not be finished, says where it stopped and why, with a red “!” and one white key, “Try again”.
- The chevron says “Preview” or “Close preview” to the left of itself; a screen reader hears each change once, in words.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "file made" card for an AI agent chat: the agent made a file and hands it over.

The person asked for Halden Freight's Q3 costs in a spreadsheet they can send on. The usual way is a bare download link, or a file chip that says nothing but its name, so the person downloads it and opens it to find out what is in it. Here the card says what the file is and what is in it before anyone opens it: its sheets by name and the first rows of one, with a preview that opens in place.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- Head: a 40px square at 7% white, radius 10, holding the file's filled mark in soft grey (20px; a grid for a spreadsheet, a page for a document), and 12px to its right the file's name, 14px medium on 20px in the card's own font, a long one wrapping so its extension stays in view ("Halden-Freight-Q3-costs.xlsx"), over what the file is in soft 13/18, as the app writes it: "Spreadsheet, 3 sheets, 48 KB".
- 16px down, the preview: a box radius 12, solid #161616 with a 1px edge at 6% white, padding 4 (2 at the foot).
- Along its top, the sheets by name, 12.5px medium, 26px tall, padding 0 9px: the one shown in the text colour on a raised thumb (radius 8, #2f2f2f to #292929 with a fine light top edge), the others soft. The thumb is measured to the picked name and slides to the next one in 320ms, cubic-bezier(0.23, 1, 0.32, 1). More sheets than fit stay on one row that scrolls sideways, with no bar and a soft 28px fade at each edge that has more; a picked name half under the fade slides clear of it, and one in full view stays where it is. At the far right, always clear of the names, a 28px chevron key, radius 8, soft, pointing down; it flips once open.
- Under them, the sheet as a table, 8px in from the box's sides: rows 28px tall with a hairline over each (7% white), 12.5px words with tabular figures, the column names in faint 12px medium. The first column starts at the left and takes 1.5 shares of the width; the rest end at the right and take 1 each, unless the sheet says otherwise (the notes sheet lines both up at the left, one share and two). Cells cut short with an ellipsis.
- Closed, it shows the first three rows; while there is more below, the last one fades into the box (a 26px gradient to #161616).
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Download" with a download arrow (raised, 8% white) and "Open" in white (#ececec, #d2d2d2 on hover, #121212 words).
- The part does no sums: the app hands in every cell as it writes it. Money in one column keeps one shape: if one value there has cents, every value shows them.

Making:
- While the file is being made, the card is the head alone: under the name, "Making the file" with a band of light crossing it (2200ms, endless), then ", sheet 2 of 3" in soft. When the sheet changes only its digit rolls: the new one comes in from 60% below in 320ms while the old leaves upward in 140ms. Nothing stands in for the preview until there is one.
- Made, the line under the name swaps to what the file is (the new words rise 5px and fade in, 320ms), and the preview and the keys fold open under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1)), the keys rising in 180ms after.

Preview:
- Pressing the rows, or the chevron, opens the whole sheet in place: the rest of its rows and its total (medium) fold open under the first three, 440ms, and the fade goes.
- Pressing another sheet's name shows that sheet; it softens in from a 2px blur and a fade in 320ms. The preview is as tall as that sheet's own rows: every row is 28px, so the room is a count of rows, and it eases to the new sheet's height in 320ms on cubic-bezier(0.32, 0.72, 0, 1), the keys following. Never pad a short sheet with empty rows. Pressing the chevron again closes it, 320ms.

Download and Open:
- Pressed, Download's arrow becomes a green check (#6ee7a0) that draws itself in 320ms, and the key says "Downloaded" for 2.4 seconds, then goes back. It never greys, and its width never changes.
- Open hands the file to its own app.
- One press, one copy: on both, and on "Try again", the second click of a double click, a held Enter and any press while the app still answers are ignored.

Failed:
- If the file could not be finished, the line under the name says where it stopped, "Stopped at sheet 2 of 3"; under it, 14px down, a red "!" disc (#ff8a7e on a 17% red disc, 18px), "Couldn't finish the file." in the text colour and the reason in soft, 13/18 ("Billing didn't answer."). 16px down, one white key across the card: "Try again". Pressed, the card starts making again from sheet 1.

Keyboard and screen reader:
- Tab reaches each sheet's name, the chevron, Download and Open. The chevron names itself to its left after 400ms under a resting mouse, at once from the keyboard, never under a finger: "Preview", or "Close preview" once open. The sheets' names are buttons with aria-pressed; the table is a table to a screen reader.
- When Try again leaves, focus goes to the file's name, never to the page.
- One status line says each change once: "Making Halden-Freight-Q3-costs.xlsx.", "Halden-Freight-Q3-costs.xlsx is ready. Spreadsheet, 3 sheets, 48 KB.", "Preview open: Costs by lane.", "Showing Fuel.", "Halden-Freight-Q3-costs.xlsx downloaded.", "Couldn't finish the file. Billing didn't answer." The rolling count is never read out.

Narrow (the card's own width, not the window's): under 330px of room the table keeps its first three columns, however many the sheet has. Under 240px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top, 72ms apart: the head, the preview, the keys last.
- What leaves fades in 140ms while its room closes in 320ms. With reduced motion everything changes at once, and the band of light becomes plain soft words.

Never let the file be the only place to find out what is in it: the card always says what the file is and shows the first rows of what it holds before anyone downloads or opens it.
