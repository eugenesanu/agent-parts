# Small form in chat

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

When the agent needs a few details, it asks for all of them at once in a small form in the chat, filled in where it could. What it filled says where it came from, until you change it.

**Use when:** The agent cannot go on without three to six details, and asking one question at a time would take a dozen turns: booking, ordering, filing a request.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/form-in-chat.json`
- The files it adds: `components/agent-parts/chat-form.tsx` and `chat-form.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/form-in-chat/

## What it does

- Asks for everything it needs in one card, under one line in the chat, so the person answers once.
- Fills in what it could find and says where each guess came from under its field (“From your calendar”), until the person changes it.
- Keeps the fields to what the agent needs: text, a count with two quiet keys, and options to pick any of.
- Never switches Send off. Pressed too early, it says under the empty field what is missing, in amber, and takes the keyboard there.
- Sent, the card folds into one row, “Details sent”. A press shows the answers, and Change opens the form again.
- Only the digit that changes rolls in a count; the arrow keys move it from the keyboard.
- On a phone each field takes its own row.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "Small form in chat" card for an AI agent product.

The agent needs a few details before it can go on (a date, how many people, a budget) and asks for all of them at once in a small form inside the chat, under one line of its own. It fills in what it could find itself. Asking one question at a time takes a dozen turns, and a value the agent guessed that looks like one the person typed gets sent unread: here every guess says where it came from until the person changes it.

- A card up to 440px wide, padding 20px, radius 20, #1b1b1b with a 1px edge at white 6% and a soft shadow under it. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- Once nothing that must be filled in is missing and only Send is left, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Head: the title (15/24, 600), "Room for the team day", and under it in soft 13/18 what the details are for: "I’ll look for rooms near the office with these."
- Fields, 16px under the head, in two columns 12px apart, rows 16px apart; a field may take the whole row. Each has its label above it (12.5/18, 500, soft), with a faint "(optional)" right after the label, 4px from it, for a field that is not required.
- A text field: 36px, radius 10, rgba(0, 0, 0, 0.24) with a 1px edge at white 38%, 50% under the pointer, 82% while typing; 13.5px words, 16px on a touch screen, so a phone does not zoom in. It may show a soft prefix inside, before the value ("€").
- A count: the same box, the number at the left with a soft unit after it ("8 people"), and two quiet icon keys at the right (minus and plus, 28px, radius 8). Only the digit that changes rolls: 60% up and fading in 320ms, the old one leaving 60% the other way in 140ms. At the end of the range a key is dimmed on purpose and its name says why ("At least 1"). The number itself is a spinbutton: arrows move it by one, Page Up and Down by five, Home and End to the ends.
- Options to pick any of: chips 32px tall, radius 10, 13px words, raised (white 7%, a 1px edge at white 4%) with white words and a faint plus; picked, the chip is pressed into the card: a sunk fill (black 30%, a 1px inner shadow at the top, a 1px edge at white 8%, no light on top), white words, and a check (stroke 2.5) in the plus's place, so the chip never changes width. The plus goes in 80ms and the check draws itself in its place, the stroke running from its short arm up the long one (dash offset from the whole path to 0), 320ms on cubic-bezier(0.32, 0.72, 0, 1). Unpicked, the check fades in 140ms and the plus comes back. Colours ease over 200ms; a press shrinks the chip to 97% in 75ms. A picked chip's hover name says what pressing it does: "Not needed".
- A guess: a field the agent filled carries a soft note under it, 6px down, 12.5/18, saying where the value came from: "From your calendar: the team’s free day", "From your team list". The moment the person changes the value the note fades, and its line stays empty. Nothing else marks it: the value itself reads like any other.
- Then one white key the width of the card, 20px under the fields, 40px, radius 12: "Send details" (#ececec, words #121212, hover #d2d2d2). It: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- Sent too early: Send is never switched off. Pressed with a required field empty, that field's edge turns amber at 55% (full amber while the person is in it), a line in amber under it says what is missing ("Add the most you’d pay."), and the keyboard goes into the field. As soon as it has a value the line fades. A field that can have a line under it holds its room from the start, 24px, so nothing under it ever moves: not while typing, not when Send is pressed.
- Sent: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Details sent" in medium, and a faint chevron 6px after the words, with a small raised "Change" key (28px, radius 8) at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the answers under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. The answers are label and value rows, 13.5/20, at least 40px tall: the label soft in a fixed 64px column, the answer (500) left-aligned 12px after it, rows divided by hairlines (white 7%); a value nobody gave reads "None". Change opens the form again with every answer in it.
- Keyboard: Tab goes through the fields in reading order, one stop for a count and one per chip; Enter in a text field sends. Opened again with Change, focus lands on the first field. A screen reader hears each field's note with it, "Add the most you’d pay." once when Send finds it empty, and the answers once when sent.
- A narrow card (under 340px of room): one field to a row.

Motion: the card rises 6px and fades in (440ms, quint), then each field one after another, 72ms apart, the key last. Under a field only the words change: the old ones fade in 140ms, then the new ones come in over 320ms. Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave. Everything else then changes at once.

Never send a value the agent guessed as if the person had said it: every guess shows where it came from until the person touches it.
