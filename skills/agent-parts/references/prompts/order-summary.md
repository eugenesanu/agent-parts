# Order summary

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent put an order together and asks you to pay. Change a count or take a line out and the sums follow; the white key always says the exact total, and nothing is charged until you press it.

**Use when:** The agent is about to spend the person’s money on something it put together: a reorder, a basket, a booking with extras.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/order-summary.json`
- The files it adds: `components/agent-parts/order-summary.tsx` and `order-summary.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/order-summary/

## What it does

- Lists each thing with its count, what it costs and ×, then the subtotal, delivery, VAT and total, then where it goes and what pays, each with a pencil in the × column.
- Puts the exact total on the white key: “Pay €412.60”. Change a count and the key says the new one; only the digits that change roll.
- Keeps a removed line in its place as one quiet line with Undo, so nothing under it moves and nothing is lost by a slip.
- Turns Pay into “Paying…” once pressed, never greyed; Cancel goes, as there is nothing left to cancel. The count boxes, × and the pencils go too, and every amount slides to the edge as plain facts.
- Paid, folds into one small row: a green tick, “Paid” and the total. A press opens what it was for, with the order number.
- Confirms it in colour: once it is paid, one wide wave of blue, violet, pink and peach rises through the row and sinks. Turned down, there is none.
- If the bank says no, one red line says so and that nothing was charged, and the white key becomes “Use another card”.
- Pressed with nothing left in the order, Pay says so in amber and takes the keyboard to Undo.
- The counts move with the arrow keys; a screen reader hears each change once, with the new total.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "order summary" card for an AI agent chat: the agent put an order together and asks the person to pay for it.

The person asked the agent to reorder the paper and ink they bought in February. The usual way is a sentence ("That's €412.60, shall I go ahead?") and an agent that charges the card on "yes", or a checkout page somewhere else. Here the order sits in the chat as lines the person can change, the sums follow every change, and the one key that pays names the exact total. Nothing is charged until it is pressed.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- While the order waits for Pay, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Head: the title, 15px semibold on 24px ("Paper and ink reorder"), and under it, 2px down, where it came from in soft 13/18: "For Okapi Print Studio, from your February list".
- 12px down, one line per thing, each with a hairline over it (7% white), 9px above and below. A grid: the name (14px medium) over what one is and costs (soft 13/18, "250 sheets, €38.90 each"), both wrapping and never cut, then the count, then the line's price (14px medium, tabular figures, right-aligned in at least 72px, more when a price needs it), then × (a 28px icon key, radius 8, soft 15px icon). 10px between columns.
- The count: a sunk box 32px tall, radius 10, black 24% with a 1px edge at white 10%, holding a minus key, the number and a plus key (keys 28px, radius 8, soft 14px icons). At 1 the minus key is dimmed on purpose (white 26%) and its name says why: "At least 1: remove it with ×". The number is a spinbutton: the arrows move it, Home and End go to 1 and the most.
- Under the lines, a hairline, then Subtotal, Delivery and "VAT 20%" in rows 28px tall (labels soft 13px, amounts 13.5px), then Total, 34px, in 15px semibold with its label in 14px medium. Every amount ends on the same edge as the line prices: the sums keep the room × takes, 38px, at their right.
- Then one hairline and two rows read the same way as the sums, 28px each with no line between them: "Ship to" and "Pay with" at the left (soft 13px), the value at the right in 13.5px ("14 Kiln Yard, Lindenmoor", "Card ending 4417"), ending where the prices end. In the × column, a quiet pencil key (lucide Pencil, 14px, the same 28px key and grey as ×) named "Change address" and "Change card"; its name shows over it, hung from its right edge, after 400ms under a resting mouse or at once on keyboard focus. So the ×s, the pencils and every right edge make one column. A long address wraps to a second line, right-aligned and whole, never cut; the pencil stays level with its first line.
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Cancel" (raised, 8% white) and "Pay €412.60" in white (#ececec, #d2d2d2 on hover, #121212 words). The key always names the exact total, in tabular figures; its width comes from the grid, so a new total never moves it.
- The part does no sums: the app hands in every amount as it writes it and works them out again after each change. A whole amount reads "€412", never "€412.00"; one with cents keeps two decimals ("€9.90").

Changing the order:
- A count goes up or down by one; the line's price, the subtotal, the VAT, the total and the key's total all follow. In each amount only the characters that change roll: the new one comes in from 60% below in 320ms (cubic-bezier(0.23, 1, 0.32, 1)) while the old one leaves upward in 140ms; going down, the other way.
- × takes a line out: in the same room, the line gives way to its name in soft grey over a faint "Removed", and a small "Undo" key with an undo arrow where the count and price were. Nothing under it moves. Undo puts it back as it was.
- A pencil swaps its row's value; the new words rise 5px and fade in, 320ms.

Pay:
- Pressed, the key says "Paying…" and stays white; it is never greyed. Cancel fades out in 140ms (there is nothing left to cancel). The count boxes, × and both pencils fade out too (140ms), and the column they stood in closes up: every price, sum and row value slides 38px right to the card's edge, transform only, 320ms on cubic-bezier(0.23, 1, 0.32, 1). Each count stays as a soft number just left of its price, never written with ×; until then it is unseen there and takes no press, as it lies over the plus key.
- Paid: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Paid" in medium, the total in soft, and a faint chevron at the right end. The words of the order fade in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it.
- The row is one key, 44px tall. A press opens what was paid for under a hairline (440ms, 320ms to close) and the chevron turns over: the title, the lines, the sums, where it goes and what paid, then one more row, "Receipt sent" and the order's number ("OK-20418"). Removed lines are gone: they were never part of it.
- Declined: a line folds open under the keys, 12px down, so the keys never move: a red "!" disc (#ff8a7e on a 17% red disc, 18px) and "Your bank declined it." in the text colour, then "Nothing was charged." in soft, 13/18. The white key turns into "Use another card"; a new card puts the key back to "Pay €412.60". A key that has just changed takes no press for 400ms, no second click of a double click and no held Enter, so "Use another card" and Undo never go on to pay.
- Pressed with nothing left in the order, Pay says "Nothing left to pay for. Put something back first." in amber (#f5b544, 13px) in the same place, and the keyboard goes to the last Undo.
- Cancel folds the order away under the title (440ms open, 320ms closed); one line says "Order cancelled" and "Nothing was charged", with a small Undo.

Keyboard and screen reader:
- Tab reaches each count, each ×, each pencil and the keys. × names itself to its left ("Remove", and "Remove Matte paper, A3" to a screen reader); the count keys under them, after 400ms under a resting mouse, never under a finger.
- Focus never falls to the page: × moves it to that line's Undo and Undo back to ×; paid, it lands on the row that opens the order; cancelled, on the line that says so.
- One status line says each change once: "Matte paper, A3: 5. Total €459.28.", "Gloss paper, A4 removed. Total €356.86.", "Paying €412.60.", "Paid. Order OK-20418. Receipt sent.", "Your bank declined it. Nothing was charged. Use another card."

Narrow (the card's own width, not the window's): under 340px of room each line takes two rows, the name with × at its right over the count and the price; the price leaves the × column free, so it still ends where the sums and rows end.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top: the head, each line 72ms after the one above, the sums, the rows, the keys last.
- Words that change rise 5px and fade in, 320ms. A press dips a key at once (scale 0.97).
- Paid, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, where Pay was, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave. Declined, there is none.
- With prefers-reduced-motion everything changes at once; names still wait 400ms for a resting mouse.

The pay key always shows the exact total, and nothing is charged until the person presses it.
