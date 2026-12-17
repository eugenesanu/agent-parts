# Map and places

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent found a few places and shows them on a calm map and in a list that move together. Every place says how far it is and whether it is open now; pick one and the walk there draws in.

**Use when:** The agent looked for places near the person (somewhere to eat, a pharmacy, a room to meet in) and they should choose with the map in front of them.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/map-and-places.json`
- The files it adds: `components/agent-parts/map-places.tsx` and `map-places.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/map-and-places/

## What it does

- Draws the map itself in calm greys, streets, a river and parks, with no map service: numbered pins and a “You” mark stand on it.
- Gives every place its walk from the person and whether it is open now, on its row, in every state.
- Pointing at a row stands its pin up, and pointing at a pin lights its row; the number on both turns white together.
- A place that closes soon says so in the card’s one small amber mark: “Closes in 20 min”.
- Picking a place folds the others away, and their pins with them; the walk there draws in on the map as a dashed line.
- Under the picked place, Directions opens the walk in the person’s maps, and the white Book a table is the main thing to do.
- Book a table turns into the booking itself, each step on the way to a yes; booked, the whole card folds down to when and where, and the way there.
- Show the other places, at the foot, brings every place back; pressing the picked place again does the same.
- The arrow keys move along the places; a screen reader hears each pick once, with its walk.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "map and places" card for an AI agent chat: the agent found a few places near the person and shows them on a map and in a list that move together.

Dana asked for somewhere vegetarian for lunch near the office. The usual way is a list of names and links in a sentence, with no sense of where anything is, or a busy map service dropped into the chat. Here a calm drawn map and a short list are one card: every place says how far it is and whether it is open now, and picking one draws the walk there.

The card:
- At most 440px wide, padding 20 at the top and sides and 10 at the foot (the last place carries 10 of its own), radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- Head: what was looked for, 15px semibold on 24px ("Vegetarian lunch nearby"), and under it where the walks are measured from, soft 13/18: "3 places, walking from the office". The line under the title always has the card's whole width.
- 14px down, the map: 2 to 1, radius 14 (12 on a card under 380px), sunk into the card (#141414, a 1px inner edge at 6% white, a 2px inner shadow). No map service: it is an SVG drawn in a 400 by 200 box, in greys only: blocks #191919 with 3px corners, two parks #1a1a1a with tree dots #242424 every 9 units, a river #0b0b0b 18 wide, side streets #232323 7 wide, and two main streets #282828 10 wide that cross where the person is. Your own streets can replace it, drawn in the same box.
- The person: a 12px white dot with a 3px edge in the ground's colour, and beside it, 8px to its left, a "You" tag: 18px tall, radius 6, #0c0c0c with a 1px #3a3a3a ring, 11px semibold.
- The places: numbered pins, 26 by 32, a round head of radius 12 with its tip on the place. #4a4a4a with a 1.5px #6b6b6b edge, so the pin holds 3 to 1 on the ground and its white 12px semibold number 7 to 1. A soft 16 by 6 shadow stays on the ground under the tip. Pins and the person stand on the map by the box's numbers, so they stay on their streets at any width while keeping their own size.
- 6px under the map, one row per place, as one key each: a 22px grey disc with the same number as its pin, the name in 14px medium, the walk at the right in 13px medium ("6 min walk"), and under them, in soft 13/20, whether it is open now, a filled 13px star and the rating, and the price level, kept apart by 14px of room and no dots: "Open until 22:00   ★ 4.6   €€". Out of room, the line wraps between facts, never inside one. The row has 10px of padding and its own radius 12, so its paint reaches 10px past the text.
- A place that closes soon says it in the card's one small amber mark, in place of its open words: 20px tall, radius 6, amber #f5b544 on amber at 13%, 12px medium, "Closes in 20 min".
- The part takes formatted strings: the walk, the open words, the rating and the price come as the app writes them.

Pointing:
- Pointing at a row, or focusing it, paints it white 5% and stands its pin up 5px (200ms ease-out), its shadow growing to 1.25. Pointing at a pin lights its row. In both, the number on the row and on the pin turns white (#f2f2f2, number #121212) together, in 200ms.

Pick:
- Pressing a row or a pin picks the place. The other rows fold away (each in its own grid row, 0fr in 320ms on cubic-bezier(0.32, 0.72, 0, 1), their words fading in 140ms) and their pins fade in 140ms, shrinking to 0.85: the losing places leave, never stay dimmed.
- The picked pin stays white and sits back down on the end of the walk. The walk draws in on the map: a dashed white line, 3 wide, dashes 5 with gaps of 6 and round caps, revealed from the person to the place by a mask whose stroke is drawn through stroke-dashoffset, 900ms on the drawer curve after 160ms. The walk always reaches the pin's tip from the side or from below, so the pin never stands on its own line.
- Right under the picked place, 8px down, two keys at the same width, 8px apart, 40px tall, radius 12 (one over the other on a card under 300px): "Directions" (raised, 8% white, a soft arrow up and to the right, opening the walk in the person's maps in a new tab) and "Book a table" in white (#ececec, #d2d2d2 on hover, #121212 words).
- At the foot, 10px under the keys, a quiet row: "Show the other 2 places" (36px, radius 10, soft 13px medium) with a 16px chevron down centred in the numbers' column and the words in the names' column, a 5% white fill under the pointer. It, or pressing the picked place again, brings every place back.
- The keys come in where the list stood, so the second click of a double click, a held Enter, a press within 400ms of the pick and any press while the app still works on the booking are ignored: nobody books a table, or undoes the pick, by a second click.

Book a table:
- The two keys and the way back to the other places fold away, and in their place the key becomes the booking: a sunk panel (white 4%, a 1px ring at white 5%, radius 14, padding 12px 14px 6px) that starts a little smaller and lit like the key it was (scale 0.96, white 16%) and settles in 520ms on cubic-bezier(0.23, 1, 0.32, 1). The place stays picked until it is done.
- Its head: "Table for 1" in 13.5px medium with "Today at 12:45" under it in soft 12.5px, and at the right a small pill, 24px tall, radius 8, white 7%: "Confirming".
- Under it the steps, one 34px row each, a mark and the words, as in Step states: a faint ring not started, a turning white arc while in progress, a check that draws itself on a soft disc when done. A short rail (1.5px) joins each mark to the one above and lights up once the one above is done. Words: "Request sent", "Table confirmed", "Added to your calendar"; faint before they start, soft and under a moving band of light while in progress, where they say what is happening ("Waiting for an answer"), white when done. No times, no extra detail.
- Every step done: the pill turns green ("Booked", #6ee7a0 on green at 13%) and every check turns green with it.
- A moment later the whole card folds down to the booking alone: the title, the map, the place and the steps fold away (320ms) while the summary opens (440ms, drawer curve). The summary: a 36px green disc (green at 14%) whose check draws itself, "Table booked" in 15px semibold and "Added to your calendar" in soft 13px; then, 12px down, two rows with no box around them, each at least 60px: a 36px round tile (white 8%), the check's size and in its column, with a filled 18px icon at white 86%, then 12px on, under the title, the words 14/20 medium with a soft 12.5px line under them. The clock row says "Today at 12:45" over "Table for 1"; the place mark row says "Fennel Yard" over "6 min walk", with a small raised "Directions" key and its arrow at its right end (32px tall, radius 10, 13px). A hairline (white 7%) sits above each row, starting at the words, never under the tiles.

Keyboard and screen reader:
- The rows are toggle keys in one group, "Places"; Up and Down move along the places on show, Home and End go to the ends. Each row reads its number, name, walk, open words, "Rated 4.6" and the price.
- What folds away never keeps the focus: it goes to the picked place, or back to the place that was picked.
- The map is one picture by name ("Map of where you are and the 3 places"): the list says everything it does.
- One status line says each change once: "Fennel Yard picked, 6 min walk. The walk there is drawn on the map.", "Back to all 3 places.", "Asking Fennel Yard for a table. Today at 12:45.", "Table booked at Fennel Yard. Today at 12:45."
- When the keys turn into the booking, the keyboard goes to the booking panel, and when the card folds down, to the summary. Its steps are a list named "Booking"; each step says its state after its words.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the map 60ms later. The pins drop 12px into place, 520ms each, 90ms apart from 220ms; each row rises 6px with its pin, 90ms apart from 260ms.
- A row dips to 0.99 when pressed, in 75ms. A key gives 3%.
- With prefers-reduced-motion everything changes at once: the walk appears whole.

The rule never broken: every place shows how far it is from the person and whether it is open now.
