# Files edited

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What the agent just wrote, file by file: how many lines each one gained and lost, its lines one press away, and a way to put back one file or all of them.

**Use when:** An agent writes to files on its own (code, config, notes) and the person should see what landed, read any of it in place, and take back what they do not want.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/files-edited.json`
- The files it adds: `components/agent-parts/files-edited.tsx` and `files-edited.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/files-edited/

## What it does

- Counts the files while the agent writes them, “Editing 3 files”: the file in hand turns and its counts tick up. Done, the title says “Edited 4 files”.
- Gives each file one row: a mark for code or text, its name, its folder in faint, and what it gained and lost in two columns that line up down the list, “+6 −1”.
- Says “New” for a file the agent made, where the lines taken out would be.
- Opens a file’s lines under its row: lines added on a green wash, lines taken out struck through on a red one, and the lines left alone folded behind “Show 2 unchanged lines”.
- Under the lines, “Undo this file” puts back that file alone: its mark turns while it goes back, then its row folds away, the title counts one less, and one line under the list says what is back, with Redo.
- “Undo all” stays pinned to the end of the head. With every file back the card says so, and the same key turns into Redo.
- Undo and Redo take a moment, and the card shows the work file by file: the file in work turns, the marks of the files waiting their turn stand back, the title shimmers and counts what is left, “Undoing 3 files”, and the head key holds a spinner until the last one is done.
- A screen reader hears each file as it is written, and each undo and redo once as it starts and once as it ends, by name.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "files edited" card for an AI agent chat: what the agent just wrote, file by file, with a way to put files back.

The person asked the agent to fix a bug and it wrote four files on its own. The usual card lists the files with their counts and one Undo for everything, and sends you elsewhere to read the change. Here each file opens to its lines in place, one file can be put back without the rest, and a file the agent made says so.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- While the agent still writes, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Head: the title, 15px semibold on 24px: "Edited 4 files", the number rolling in place when it changes. Under it, 13/18: what the files gained and lost in all, "+16" in green #6ee7a0 and "−3" in red #ff8a7e, 500 weight, tabular, 6px apart, then 8px on, soft, where they are as the app names it: "calder-sites on main". A count of 0 is faint.
- At the head's right end, pinned there and centred on both lines: a small raised key (28px, radius 8, 13px, 8% white with a fine light top edge) with an undo arrow: "Undo all".
- 12px down, the files, one row each, 36px tall, no dividers. Each row is one button reaching 10px past the words on both sides, radius 10. In it: a filled 18px mark in soft (a page with angle brackets cut out for code, a page with lines for text, picked by the name's ending), 12px on the name in 500 weight, then 8px on its folder in faint 12.5px ("src/lib"); the folder gives way first when room runs short. Then two right-aligned columns in 12.5px medium tabular figures, as wide as the longest count on the card so they line up down the list: "+6" in green and "−1" in red. A file the agent made shows a faint "New" in the second column instead. The second column reads from the left and sits 6px after the first, so the pair stays close whatever is under it. Last, a 16px chevron down in soft.
- Under the pointer a row lights to 6% white, its mark grows 8% and turns white, and its chevron leans 1.5px down.

Opening a file:
- Pressing a row opens that file's lines under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1), the content fading in 80ms after). It stays open until its row is pressed again: were it to fold as another opens, the row just pressed would jump. An open row stays lit at 4% and its chevron turns over.
- The lines sit in a box from the row's mark to its chevron: radius 12, solid #161616 with a 1px edge at 6% white, 6px of room top and bottom, at most 360px tall and scrolling past that. 12px monospace on 20px in three columns: the line number in faint, right-aligned; a 16px column for the sign; the code, wrapping under itself two characters in from where it starts.
- A line added is the text colour on a faint green wash (green at 8%, mixed solid onto the box), with a green "+", a 2px green edge at the left and its number in green. A line taken out is the text colour at 74% on a faint red wash, struck through from its first character with a 1px line in red at 60%, a red "−" and no number. A line kept sits at 66% with no wash.
- Lines the change left alone fold behind a small raised key where the code starts: 26px, radius 8, "Show 2 unchanged lines" with a 14px chevron. Pressed, they open in place and it says "Hide 2 unchanged lines".
- 10px under the box, a small raised key: "Undo this file".

Putting files back:
- "Undo this file" folds that row away (its content fades in 140ms while the room closes in 320ms) and the title rolls to "Edited 3 files". A line opens under the list, 12px down, a hairline above it: "domain-check.md is back as it was" in soft 13px (for several, "2 files are back as they were"), with a small raised "Redo" key at its right end that writes them again.
- "Undo all" folds every row away. The title says "Undone", the line under it "All 4 files are back as they were", and the same key now says "Redo". It turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored. With every row gone the 12px gap over the list closes too, so the card's padding stays even.
- Putting a file back or writing it again takes a moment, and the card shows the work file by file. The file in work has the turning spinner in place of its mark; files waiting their turn have their mark at 40% opacity, their words left readable. A row folds away only once its file is back, and a file written again unfolds at once. The title counts what is left, "Undoing 3 files", "Redoing 2 files", in soft grey with a band of white light crossing it every 2.2s (the same shimmer runs on "Editing 2 files" while the agent writes; a still or reduced motion shows it plain), and the head key holds a spinner in place of its words (same size, presses do nothing) until the last file is done. The totals roll as each file lands.

While the agent writes:
- The title says "Editing 1 file", "Editing 2 files"…, the rows arrive one by one (each rises 6px and fades in), the file in hand has a turning spinner in place of its mark and its counts tick up as its lines come in. There is no Undo key yet: it fades in when the agent is done and the title says "Edited".

Keyboard and screen reader:
- Tab reaches the head key, each row, and inside an open file its unchanged-lines keys and "Undo this file". Each row says its file to a screen reader: "domain-check.ts in src/lib: 6 lines added, 1 taken out".
- When a key folds away under the keyboard, focus goes to the line that says what is back, never to the page.
- One status line says each change once: "Editing dns-setup.tsx.", "Edited 4 files.", "Undoing 4 files." as an undo starts and "Undone. All 4 files are back as they were." as it ends (never one line per file), "Redone. domain-check.md has the change again."
- On a card under 380px the folders go and the code steps down to 11px.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); its rows follow 50ms apart. New words rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never leave a file's row on the card once it is back as it was, and never let Undo all put back more than the card shows.
