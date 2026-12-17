# Code change

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent proposes a code change and the person reads it before anything is written: each file’s diff in grey, with its line numbers, and one key that says how many files it will write.

**Use when:** The agent wants to change code, config or any text file it can write. The person should read the change and decide, so nothing lands in their files on the agent’s word alone.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/code-change.json`
- The files it adds: `components/agent-parts/code-change.tsx` and `code-change.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/code-change/

## What it does

- Names the change and where it would be written: “Round VAT on each line”, “billing-api · main”.
- Shows each file it touches as a tab with how many lines it gains and loses, “invoice.ts +6 −2”; a raised thumb slides to the file shown, and the box eases to that file’s height.
- Draws the diff in green and red: lines added are white with a green “+” on a faint green wash, lines taken out are struck through with a red “−” on a faint red one, and the lines kept sit soft between the two.
- Folds the lines the change leaves alone into one row, “12 unchanged lines”, that opens them in place; its chevron points down and flips.
- Long lines wrap under themselves instead of running off the edge, so every character of the change stays in view on a phone.
- The white key says how many files it writes, “Apply 2 files”, says “Applying…” while it writes them, and never greys.
- Applied, the card folds into one row, “Applied 2 files”, with Undo at its end. A press opens the diff again.
- If a file changed since the diff was written, nothing is written: a red “!” says which file, with one white key, “Show the new file”.
- A screen reader hears “Added:” or “Removed:” before each changed line, and each change of the card once.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "code change" card for an AI agent chat: the agent proposes a change to code, and the person reads the diff and applies it.

The person said Halden Freight's invoices come out a cent off. The usual way is an agent that edits the files itself and says so afterwards, or a wall of patch text in the chat. Here the card shows each file's diff, file by file, and nothing is written until the person presses one key that says how many files it writes.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- While the change waits for the person, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Head: what the change does, 15px semibold on 24px ("Round VAT on each line"), and under it where it would be written, soft 13/18, as the app names it: "billing-api on main".
- 16px down, the diff's box: radius 12, solid #161616 with a 1px edge at 6% white, padding 4.
- Along its top, a bar of tabs as an editor shows them: the files by name, 13px medium, 40px tall, padding 0 10px, each followed 6px on by how many lines it gains and loses in 12px tabular figures: "invoice.ts +6 −2", "tax.ts +1 −1". A hairline (8% white) runs under the whole bar. The file shown has its name in the text colour, its counts in full green and red, and a 2px white line under it, as wide as its words; the others are soft with their counts a little quieter and brighten under the pointer. The line is measured to the picked name and slides to the next in 320ms, cubic-bezier(0.23, 1, 0.32, 1). The part counts the lines from the diff itself, so a tab can never disagree with what it shows.
- 6px under the bar, the lines: 12px monospace (ui-monospace, SF Mono, Menlo) on 20px, no syntax colour. Three columns: the line number in faint, right-aligned, as wide as the longest number in any of the files so it never shifts between them; a 16px column for the sign; the code.
- Colour says what changed. A line added is the text colour on a faint green wash (green #6ee7a0 at 8%, mixed solid onto the diff's ground), with a green "+", a 2px green edge at the box's left and its number in green (88% mixed onto the ground, so it reads 7 to 1 on the wash). A line taken out is the text colour at 74% on a faint red wash (red #ff8a7e at 8%), struck through from its first character (never across the indent) with a 1px line in red at 60%, with a red "−", a 2px red edge at the box's left and no number (it has none in the file as it will be). A line kept has no wash and sits soft: the text colour at 66%, so the eye lands on the change. Each file's count reads "+6" in green and "−2" in red, a little quieter for the file not shown. The numbers are the file's once the change is applied.
- A long line wraps under itself rather than running off the edge, so every character of the change stays in view.
- Lines the change leaves alone fold behind a small raised key that starts where the code starts: 26px, radius 8, 8% white with a fine light top edge (13% under the pointer), a soft 14px chevron down, then "Show 12 unchanged lines" in 12.5px medium; 5px of room above and below. Pressed, the lines open in place under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1), the lines fading in 80ms after) the chevron flips and the key says "Hide 12 unchanged lines"; pressed again, they close in 320ms. Each run opens on its own.
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Copy" with a copy mark (raised, 8% white) and "Apply 2 files" in white (#ececec, #d2d2d2 on hover, #121212 words). Apply always names how many files it writes: "Apply 1 file" for one.

Switching files:
- Pressing another file's name shows its diff, fading in over 320ms, and the box eases from the last file's height to the new one's in 320ms on cubic-bezier(0.32, 0.72, 0, 1), through its grid row, the keys following. Never pad a short file with empty lines.

Copy:
- Pressed, the copy mark becomes a green check (#6ee7a0) that draws itself in 320ms, and the key says "Copied" for 2.4 seconds, then goes back. It never greys, and its width never changes.

Apply:
- Pressed, the white key says "Applying…" (the words rise 5px and fade in, 320ms). It stays white, is never greyed, and a second press does nothing.
- Written: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Applied" in medium and "2 files" in soft, and a faint chevron 6px after the words, with a small raised "Undo" key (28px, radius 8, 13px, with an undo arrow) at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the diff under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. Undo puts the files back as they were, and the card opens with its keys.

Conflict:
- If a file changed since the diff was written, nothing is written, not even the files that did not change. The keys fold away and, 14px down, a red "!" disc (#ff8a7e on a 17% red disc, 18px) sits beside "invoice.ts changed since this was written." in the text colour, medium, then "Nothing was applied." in soft, 13/18. 16px down, one white key across the card: "Show the new file", which opens the file as it stands now.

Keyboard and screen reader:
- Tab reaches each file's name, each folded row, Copy and Apply. The names are buttons with aria-pressed, read with their counts in words: "invoice.ts: 6 added, 2 removed". A folded row says whether it is open; while closed, its lines are inert.
- A screen reader hears "Added:" or "Removed:" before each changed line; the numbers and signs are hidden from it.
- When a control leaves, focus goes to the next thing on the card, never to the page: from Apply to the row that says "Applied", or to "Show the new file"; from Undo back to Apply.
- One status line says each change once: "Applying 2 files.", "Applied to invoice.ts and tax.ts.", "Nothing was applied. invoice.ts changed since this was written.", "Undone. invoice.ts and tax.ts are back as they were.", "Showing tax.ts: 1 line added, 1 taken out.", "12 unchanged lines shown.", "Change copied."

Narrow (the card's own width, not the window's): under 340px of room the code steps down to 11px and its columns close up. Under 250px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top, 72ms apart: the head, the diff, the keys last.
- Applied, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- With reduced motion everything changes at once.

Never write a file before the person presses Apply, and never let Apply hide how many files it touches: the key always names the count, and every one of those files is a tab on the card with its whole change.
