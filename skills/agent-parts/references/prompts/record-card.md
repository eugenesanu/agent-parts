# Record card

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent found a record in another system and shows it as facts, with quick actions. Every action says which system it lands in, and the card says when its data was read.

**Use when:** The agent looked something up in a system the person also works in, a customer, a deal, a ticket, and the next step is often a small write back to that system.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/record-card.json`
- The files it adds: `components/agent-parts/record-card.tsx` and `record-card.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/record-card/

## What it does

- Shows the record as label and value rows, the same as every Results card, with the money and dates as the app writes them.
- Gives one small amber mark to the one thing waiting on someone: “1 overdue” beside the open invoices.
- Says under the facts where they came from and when they were read: “From your CRM · read 2 min ago”.
- Names the system on every action: “Open in CRM”, and the call’s note is saved with “Save to CRM”.
- Log a call folds out a one-line note under the keys and puts the keyboard in it. Escape closes it.
- Saved, the note folds away and Last contact reads “Just now · call”, rising 5px, with a green check.
- Once the record is stale, the quiet refresh icon grows into a white Refresh key in the same place.
- Read again, a band passes once over every value, row after row, and the line says “read just now”.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "Record card" for an AI agent chat: the agent found a record in another system, a customer in the person's CRM, and shows it with quick actions.

The person asked what's new with a customer. The usual answer is a paragraph of facts with no source and no age, and actions that say "Done" without saying where they went. Here the facts sit in rows, the card says where they came from and when they were read, and every action names the system it lands in.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- Head: a 36px tile (radius 10, white 8%) with a filled 18px building icon, then the name, 15px semibold on 24px ("Halden Freight"), and under it in soft 13/18 one line: "Customer since 2021". At the head's right end, a tertiary key: "Open in CRM" with a 15px arrow out, 13px medium soft words, no fill, 32px tall, radius 10, its words lined up with the card's text edge. Under the pointer it takes a 6% white tint, the words go white and the arrow moves 1.5px up and right (200ms) and back.
- 12px down, the facts as label and value rows, 40px each, 13.5px, the label soft in an 88px column, the value medium with tabular figures, divided by hairlines (white 7%): Contact "Dana Whitlock", Plan "Growth, billed yearly", Invoices "2 open · €3,180", Last contact "Tue 3 Mar · email", Owner "Anna Keller".
- One small amber mark on the card, beside the invoices: "1 overdue", 20px tall, radius 6, 12px medium, amber #f5b544 on amber at 13%.
- Under the facts, after one more hairline, a 40px row in soft 13px: "From your CRM · read 2 min ago". At its right a 28px refresh icon key (radius 8) whose name says where it reads from: "Read again from your CRM".
- 12px down, two raised keys of one weight, 40px, radius 12, 8% white lit a little from above, 8px apart: "Email" and "Log a call". They are equal while their words fit; past that each keeps its words and the other takes what is left.
- The part takes formatted strings: money, dates and times come as the app writes them.

Log a call:
- Pressed, a row folds open under the keys (440ms, drawer curve): a sunk one-line field, 40px, radius 12, "What was said, in a line", and a white key, "Save to CRM" (#ececec, words #121212, hover #d2d2d2). The keyboard goes to the field. Log a call takes a lighter paint while it is open; pressed again, or Escape, folds it away.
- The note may be empty, so Save is never switched off. Pressed, it reads "Saving…" until the CRM answers; a second press does nothing.
- Saved, the row folds away (320ms) and Last contact reads "Just now · call", rising 5px, with a 14px green check (#6ee7a0) that draws itself after it.

Stale:
- Read long enough ago, the line reads "read 2 hours ago" and refresh is the suggested action: the same key grows from its right edge into a white key, the icon and "Refresh". Nothing beside it moves.
- Pressed, it shrinks back to the icon, which turns once; "read 2 hours ago" becomes "reading…" under a moving band of light; a band passes once over every value, row after row, its dimmest stop the soft grey and both ends the words' own colour. Then the line reads "read just now".

Narrow (the card's own width, not the window's):
- A value and its mark that do not fit one line put the mark under the value. A value too long for the line wraps, inside a word if it must, and so does the name: neither is ever cut. Only the key out may end in dots, and it takes 55% of the row at most.
- On a touch screen the note's words are 16px, or an iPhone zooms the page when it is tapped.
- Under 340px of room the label column is 80px, and "Read 2 min ago" takes its own line under "From your CRM" rather than breaking after the dot.

Keyboard and screen reader:
- The facts are a description list named "Record"; the check is named "Logged". Open in CRM, as a link, says it opens in a new tab.
- A held Enter counts once on every key, and Save ignores a press within 400ms of the note opening, so opening the note never saves an empty call.
- Log a call says whether its note is open. Saved or closed with the keyboard in the note, focus goes back to Log a call.
- One status line says each change once: "Saving the call to your CRM.", "Call logged in your CRM.", "Reading Halden Freight again from your CRM.", "Read just now."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the head, each row, the source line and then the keys follow 36ms apart.
- Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed); what leaves fades in 140ms, before its room closes. A press dips a key at once.
- With prefers-reduced-motion everything changes at once and the reading words are plain soft text; names still wait 400ms for a resting mouse.

The rule never broken: every action says which system it lands in, and the card says when its data was read.
