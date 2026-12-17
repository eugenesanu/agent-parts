# Data table

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Runs, approvals and agents in one table, with tabs to switch. Pick rows and a bar rises from the foot; on a phone it turns into a list.

**Use when:** People look across many runs, requests or agents at once: to compare them, act on several together, or set their order.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/data-table.json`
- The files it adds: `components/agent-parts/data-table.tsx` and `data-table.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/data-table/

## What it does

- Switches between tables of different rows and columns with tabs, each counting its rows.
- Raises a bar from the foot of the box once a row is ticked, over a blur that builds up under it. It counts what is picked, holds its count while it leaves, and asks inside itself before anything that cannot be undone.
- Sorts by a column in three presses: up, down, off. The rows glide to their new places.
- Moves rows by their grip, the arrow keys or the menu. The rows they pass glide out of the way.
- Opens a row beside the table, with every column of it, the hidden ones too.
- Hides and shows columns, and steps the less needed ones out on a narrow box.
- On a phone becomes a list: one row each with its title, one line, a value at the end and its state under it, in groups that count their rows from four up.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a data table for an AI agent product: one table that switches between kinds of rows, acts on many rows at once, and turns into a list on a phone. Plain React, no table library and no drag library.

- At the top a row of tabs on a sunk track, with a raised pill under the one that is on: "Runs 12", "Approvals 5", "Agents 5". The count is faint and rolls when it changes. Each tab is its own table, with its own columns, menus and keys. At the far end a quiet "Columns" key opens a menu of the columns, each with a check, to hide or show them.
- One dark box with large round corners. A sticky head row in faint 12.5px type; rows 48px tall, 60px when a row has a picture or a grey line under its title. A hairline under each row and a fainter one between the cells. Under the pointer the row lights a little and the cell under it a little more.
- The first column is the title. A press anywhere in that cell opens the row, and a small ↗ slides out of the end of the title while the pointer is on it. Statuses are coloured words, never badges: "Done" green, "Failed" red, "Needs you" amber, "Running" grey with a band of light crossing it.
- A sortable head cycles up, down, off. The sorted column is tinted, and the rows glide to their new places (200ms, cubic-bezier(0.23, 1, 0.32, 1)). Amount columns line up at the right and put the sort arrow before the word.
- A cell that can be copied (an ID) shows a small copy key at its end under the pointer, over a fade of the cell's own colour. Pressed, it turns into a green check for a moment.
- A ⋮ at the end of each row opens its menu, grown from the corner of the key; it opens upward when there is no room below. Red items go last, after a line. The arrow keys walk it; Escape gives the keyboard back to the ⋮.
- Ticks at the start of each row, and one in the head that ticks all, half-way when some are. Shift ticks the whole range since the last one.
- Once a row is ticked, a bar rises from the foot of the box (200ms, cubic-bezier(0.32, 0.72, 0, 1), from 12px down at 95%) over a band of blur: three blurs stacked (2, 4 and 8px), each fading out lower, so the blur builds up evenly toward the foot with no hard line. The box makes room under the rows so the last one can still be read above the bar. The bar says "3 selected", with only the digit rolling, then a quiet "Clear", the other keys, and the one that matters last, lit white. It eases to the width of what it says, and keeps its last count while it leaves (200ms). Escape clears.
- A key that cannot be taken back asks first, inside the bar: "Delete 3 runs?" with one grey line, "Their logs go with them.", a quiet "Cancel" and a red "Delete". Rows that go fold shut where they stood (320ms) and the rows under them close the gap.
- The bar's keys: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing.
- A table whose order matters (Agents) has a grip at the start of each row and no sorting. Dragged 4px, the row lifts a touch bigger with a shadow, on a spring (cubic-bezier(0.34, 1.45, 0.64, 1)), and the rows it passes glide out of its way. Near the top or foot of the box the list scrolls by itself. The arrow keys, Home and End move the row from its grip, and "Move up" and "Move down" sit in its menu before the red items. Escape puts a dragged row back.
- An opened row slides in from the right inside the box, over a dimmed table: its picture and title, then every column as a label and a value, the hidden ones too. Escape, an x in its corner or a press on the dimmed table closes it, and the keyboard goes back to the title.
- Loading: grey bones in the shape of the rows. Empty: one centred line in white and one in grey, "Nothing waits for you".
- Below 600px of the table's own width it is a list, not a table. Each row at least 64px tall: its picture, the title, one grey line under it, and at the end a value with its state in coloured words under that. One part of the row is bold: the title, or the value for a list read by its amounts. Separators start 16px in. The whole row opens a sheet from the foot of the screen; the ⋮ holds the rest, with "Copy ID" at its head and a short toast when it copies. Rows fall under headings ("Today", "Yesterday") that count their rows only from four up. No ticks and no bar: a phone acts on one row at a time.
- Columns step out of the table on a narrow box by a width each one names, so the title keeps its room.
- Every key shows a soft 2px ring when the keyboard is on it. Small grey words still read at 4.5:1 on the box. A row reached by Tab never hides under the head or the bar. Each tab names its count ("Runs, 12"), a grip says how its keys move it, and a moved row is read out ("Ledger moved to position 2 of 5."). In high contrast the ticks, the chosen tab and every floating box keep a real line.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces except the lifted row.
- Rows come in 6px from below, 36ms apart, on a table's first draw and on a switch of tab.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
