# Masked before sending

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A text is about to leave for another service. The personal details in it are covered first, each cover as wide as its words, and you can let one through before you send.

**Use when:** An agent hands text to something outside the product: a translator, another model, a search. Names, card numbers, emails and phone numbers should not travel with it unless a person says so.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/masked-before-sending.json`
- The files it adds: `components/agent-parts/masked-data.tsx` and `masked-data.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/masked-before-sending/

## What it does

- Shows the exact text that will leave, not a summary of it.
- Covers each detail with a bar as wide as its words, so the text does not move, and writes on it what kind of detail it hides.
- Draws the covers one after the other once the agent has looked, so you see what was found.
- A press on a cover lets that one detail through: its words show on an amber wash. Another press hides it again.
- Counts under the text what is hidden and, in amber, what will be sent as it is.
- Sent, the card folds into one row, “Sent with 4 hidden”. A press opens the text, the record of what left.
- A screen reader hears each detail by its kind while hidden, and by its words once let through.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "masked before sending" card for an AI agent product.

An agent is about to hand a customer's message to something outside the product: a translation service, another model. The message has a name, a card number, an email and a phone number in it. The usual way strips them silently, or not at all, and nobody sees what left. Show the exact text that will leave with each personal detail covered, and let a person let one through on purpose.

- One dark card, 440px wide at most, radius 20, padding 20. Head: where the text is going in white, 15px semibold ("Going to the translation service"), and under it in grey, 13px, "Personal details stay here".
- Until it is sent, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Under the head a sunk box (a little darker than the card, a fine edge, radius 12, padding 12px 14px) with the text, 14px on a 26px line, in paragraphs.
- Each detail the agent found is one button inside the text, 22px tall. It holds two layers in the same cell: the real words, and a cover over them. The cover is a painted bar (#474747, a fine light edge, radius 6) with the kind of detail on it in white, 12.5px medium: "Name", "Card number", "Email", "Phone". Because both layers share one cell, the cover is exactly as wide as the words under it, and nothing in the text moves when it opens or closes. A detail wider than the box, such as a whole address, wraps onto more lines and its cover grows with it.
- First the agent looks: the text stands uncovered for a moment and the line under the box says "Looking for personal details", in grey with a band of light crossing it. Then the covers are drawn over their words from left to right, one after the other, in reading order.
- Point at a cover and a small dark label rises over it, after a short rest: "Send as it is". Press it and the cover leaves to the right: the real words show on an amber wash (amber mixed into the dark at 30%, with a fine amber edge), so what will leave is plain to see. Its label now says "Hide again", and another press draws the cover back.
- Foot: on the left one line, 13px grey, that counts: "4 details hidden". Once a detail is let through it reads "3 details hidden" and, in amber beside it, "1 sent as it is". With every detail let through: "Nothing hidden", in amber. On the right the white key, 40px tall: "Send".
- While the agent looks, the key is away but keeps its room, so the line never jumps.
- Send: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- Sent: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Sent" in medium and "with 4 hidden" in soft, and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the text as it left, headed "To the translation service" under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. Its covers take no more presses.
- Keyboard: Tab goes through the details in reading order, then Send. Each shows a ring, and its label at once. A screen reader hears a detail by its kind while hidden ("Name, hidden") and by its words once let through ("Anna Keller, sent as it is"), and the count line each time it changes.
- On a card under 340px the key takes the whole row under the line.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- A cover is drawn by a clip from its left edge in 440ms on the same curve, 150ms after the one before it.
- Let through, the cover leaves to the right in 200ms (cubic-bezier(0.4, 0, 1, 1)) and the amber wash fades in under it. Hidden again, it is drawn back in 440ms.
- The count swaps with a 5px rise (320ms).
- Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.

Never show a summary of what will be sent: show the text itself, as it will leave.
