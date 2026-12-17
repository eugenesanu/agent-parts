# Approval inbox

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Everything that waits for you, in one stack. Decide the top one and the next moves up.

**Use when:** Several agents ask for a yes through the day, and the requests would otherwise be scattered.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/approval-inbox.json`
- The files it adds: `components/agent-parts/approval-inbox.tsx` and `approval-inbox.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/approval-inbox/

## What it does

- Piles every request in one place and counts them beside the title.
- Shows one at a time: what it is, and why it waits.
- Gives Approve and Decline the same weight. No swipe: a risky action should take a deliberate click.
- Lifts a decided card off the pile and moves the next one up.
- Spreads into a list to decide in any order. A decided card keeps its place there until you leave the list, so nothing slides under the pointer.
- Keeps the last decision in a line with Undo.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "approval inbox" for an AI agent product: one place for everything that waits for a person.

Requests scattered over chats and emails get approved without being read. One pile, one request at a time, gets read.

- No outer card. A title ("Waiting for you") with the count beside it in a small amber pill, and a quiet "Show all" button with a chevron at the right.
- Under it a stack of dark cards. Only the one in front shows its words: a round icon, the action ("Refund €1,240.00 to Northwind Ltd"), why it waits in grey ("Over your €500 limit"), and two buttons side by side, "Approve" and "Decline", with exactly the same weight and width. With one line each a card is 124px tall. A longer title or reason wraps, never cut, and its card grows by those lines: measure the words, and let the cards behind take the height of the one in front.
- Two more cards show as slivers under the front one, each 10px lower, 5% smaller and a shade darker. Any further ones wait unseen.
- The buttons and the cards have depth: a soft gradient lit from above, a one pixel light edge at the top, and a soft shadow under them. A pressed button gives 3% and its shadow closes up.
- A decision lifts the front card off the pile (up 24px, a little smaller, fading) while every card behind moves up one place and the new front card gets its words. The count drops, the new number falling in from above.
- No swipe to decide. A risky action should take a deliberate click.
- "Show all" spreads the stack into a list, every card with its own buttons, so they can be decided in any order. The same button, now "Stack", gathers them again.
- In the list a decided card keeps its place, as tall as it was: its surface sinks into the page, its title goes grey, and "Approved" or "Declined" stands where the keys were, with Undo at the right on the latest one. So the next card's keys never slide under the pointer. The gaps close together once the pointer and the keyboard have been out of the list for 300ms, or when the list is folded; on a touch screen, once something outside the list is touched.
- However many wait, each card in the list lies over the one after it and inside the list's own layer, so the last one can be pressed too.
- One press decides one request: the second click of a double click, a held Enter, and any press on Approve, Decline or Undo within 400ms of the last one or of a new card coming to the front are ignored.
- After a decision in the stack, or once the list's gaps have closed, a quiet line opens under the pile: "Approved Refund €1,240.00 to Northwind Ltd" with "Undo" at the right as a small raised key (28px, radius 8) with an undo icon. Undo puts the card back the way it left. Offer it only for as long as the action can really be taken back.
- With nothing left, the pile's room shows a green check that draws itself, "All clear" and "Nothing waits for you".
- A card is decided once the app has carried it out. Until then a small spinner stands in place of the pressed button's words, that card takes no second press, and the other cards still answer. A request that fails leaves the card waiting, to be decided again. Undo waits too, with the spinner in place of its icon.
- After a decision the keyboard focus moves to the same button on the next card.

Motion, the part that matters here:
- Every card's place comes from one number, how many cards stand before it, so the stack, the list and a decision are all the same transition and can turn round mid-way.
- What arrives or settles eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), about 440ms). Nothing bounces or runs past its place.
- What leaves is shorter (200 to 320ms).
- The height of the pile follows a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
