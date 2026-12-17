# Heard it right?

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

What it heard you say, with only the words it is not sure of marked. One press on a word shows both ways it could have heard it, and nothing is done until every marked word is settled.

**Use when:** A person speaks a request to an agent and speech to text is unsure of a word that changes what happens: a number, a name, a place. Acting on the wrong one books 50 seats instead of 15.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/heard-it-right.json`
- The files it adds: `components/agent-parts/heard-right.tsx` and `heard-right.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/heard-it-right/

## What it does

- Lands the words in the person’s bubble one by one as they are heard, with their voice as a wave under it.
- Or, with one setting, the voice runs along the bubble’s own foot as bars in soft colour, and their room closes once it has heard.
- Marks only the words it is not sure of, with a dotted amber line. Everything it is sure of stays plain.
- One press on a marked word opens a small card right under it: the two ways it could have heard it, at the same weight, and a pencil to type another.
- When the app can play the recording, the card also holds just that bit of it, lit from left to right as it plays, to hear it again before choosing.
- Picking swaps the word in place: only that word moves, and the line under it goes.
- The key to go ahead is never switched off. Pressed while words still wait, it opens the first of them; pressed once all are settled, it acts once, so a double tap never books twice.
- Counts what is left beside the key, rolling only the digit, and lights the key once nothing is.
- A screen reader hears each marked word with what else it could be: “50, not sure, also heard 15”.
- Leaves the agent’s own lines to the app: it places the one that asks between the bubble and the key, and can hold the key back until that line is out.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "heard it right?" chat exchange for an AI agent product that takes spoken requests.

A person says "Book a table for 15 at Lumen on Friday at 8". Speech to text is unsure of two words: it heard "50", or maybe "15", and "Lumin", or maybe "Lumen". The usual ways are both wrong: it acts on its best guess and books 50 seats, or it asks the person to read the whole sentence back. Mark only the words it is not sure of, let one press settle each, and do nothing until they are settled.

- A chat column, 456px wide at most. The person's message is their bubble on the right: 82% of the column at most, white at 9%, radius 18 18 6 18, padding 9px 14px, 15px words on a 22px line.
- While it hears, each word lands in the bubble on its own as it comes (a fade and a 4px rise, 320ms). No caret. Under the bubble, at its right end, 6px down: the person's voice as a wave, 24 bars 3px wide and 3px apart, radius 1.5, in the text colour, from a 3px dot to 16px tall, the newest bar coming in at the right every 70ms, read from the voice level the app hands in. When nothing moves (a still picture, reduced motion, no level), the bars stand as the levels the app hands in for the voice so far, or lie flat as dots with none. Beside it, 8px away, the time spoken in faint, 12.5px, tabular ("0:02").
- When it stops hearing, the wave cross-fades into the faint word "Spoken" in its place, and the time stays where it is, 8px after it ("Spoken 0:03").
- One setting draws the voice inside the bubble instead, as bars along its foot cut to its round corners: 3px wide, 3px apart, from 2px to 14px tall, each from 42% to full strength as it gets louder, coloured by one sweep from blue (#6f9bff) through violet (#a58bff) and pink (#ff8fc8) to peach (#ffb47a) over 374px. All of them move at once with the voice, louder where two slow swells drift across. The bubble's foot is 22px while it hears, and it is never smaller than 72 by 53px. The bars are counted from the right, so they stay put as the bubble grows to the left. Only the time stands under the bubble. When it stops hearing, the bars fade in 140ms, then the foot closes to 9px in 320ms.
- The words it is not sure of stay white but get a dotted amber line 4px under them (dots 1.7px wide, 4px apart), drawn in as they turn into buttons. They are the only amber on screen.
- Under the bubble, 22px down, room for the agent's own line, which the app hands in and the part places there, 15px on a 24px line: "Before I book, check the words I wasn’t sure of." Once it is out (the app holds the row back while its line still comes in), a row opens under it, 14px down (22px under the bubble when there is no line): a raised key 36px tall, radius 10, "Book it", and beside it in grey, 13px, "2 left to check".
- A press on a marked word lights it in amber at 18% and opens a card hanging 8px under that word (236px wide, radius 14, padding 8, #0c0c0c with a 1px #3a3a3a edge and a soft shadow). It starts at the word's left edge and grows from that corner; if it would leave the column it aligns to the word's right edge and grows from there, and it follows its word when the column changes width. It may cover the lines below. No close button.
- In the card: the two readings as two raised keys of the same width and weight, 34px tall, radius 10, its best guess first ("50", "15"), then a 34px pencil key to type another. When speech to text gives only its guess, the card holds that one reading and the pencil. Under them, 8px down, only when the app can play the recording: just that bit of it, a 26px play key, the bit's bars in grey (the same 3px bars, flat dots when the app has no levels for it), and its length in faint at the right ("0:01"). Play lights the bars white from left to right over the bit's own length.
- The pencil turns the readings into a field in the same place, with a check to use what was typed and a back key. Enter uses it, Escape goes back.
- Picking a reading closes the card and swaps the word in place: the old word leaves 5px upward in 140ms, the new one rises 5px in 320ms, and the word's box takes the new width at once. Its amber line fades out. Pressed again, the card opens with the settled reading lit.
- As each word settles, only the digit of "2 left to check" rolls. At none it becomes "All checked" and the key turns white (#ececec, hover #d2d2d2).
- "Book it" is never switched off. Pressed while words wait, it opens the card of the first of them. Pressed with all settled, it acts once: until the app answers (the request it returns settles, or the state changes), more presses on the key or on the marked words are ignored, so a double tap never books twice and no word changes under a request in flight. A press within 400ms of the last word settling does nothing either, so the second click of a double click never books.
- Once it acts: the row folds away, the marked words become plain words, and the app says what it did in its own next line, and announces it in its own status line: "Booked: a table for 15 at Lumen, Friday at 20:00."
- Keyboard: Tab reaches each marked word, then the key. Enter or Space on a word opens its card with the keyboard on the reading in force; arrow keys walk the readings and the pencil; Escape closes the card and puts the keyboard back on the word; leaving the card with Tab closes it. A screen reader hears how many words wait ("2 words to check."), each marked word as "50, not sure, also heard 15", and each pick once ("Set to 15."). When the row folds away, the keyboard moves to the bubble.
- On a column under 380px the bubble may take 90% of it.

Motion:
- The card grows from its corner like a menu: scale 0.95 to 1 with a fade, 150ms, cubic-bezier(0.16, 1, 0.3, 1), and leaves the same way in 150ms ease-in.
- The row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- The digit rolls in from 60% above as the count goes down (320ms), the old one leaves 60% downward (140ms).
- The wave moves by transform only, never by a re-render.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once and the wave stands still.

Never act on a word it was unsure of until the person has seen it.
