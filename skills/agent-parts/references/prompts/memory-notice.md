# Memory notice

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

When the agent keeps something about you for later chats, a quiet line under its answer says what, in plain words. Press it to change the words or forget them, right there.

**Use when:** An agent remembers facts about people across chats: what they eat, how they like a report, who their manager is. Nothing should be kept that the person has not seen.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/memory-notice.json`
- The files it adds: `components/agent-parts/memory-notice.tsx` and `memory-notice.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/memory-notice/

## What it does

- Settles in under the answer once it is out: a small bookmark, “Saved to memory” and the fact, as the words that are kept.
- Has no colour: keeping a fact is neither done nor waiting on anyone.
- Opens a small card from the notice on a press, a resting mouse or Enter: the fact, where and when it was kept, and two keys of equal weight, “Edit” and “Forget”. No close button; Escape or a press elsewhere closes it, but a press elsewhere never loses words being changed.
- Edit draws a field round the words where they stand, so nothing moves, and the keys turn into “Cancel” and a white “Save”. Enter saves.
- Forget turns the line into “Forgotten” with Undo for 8 seconds. A thin line drains under it, and waits while the pointer or the keyboard is on the row. Then the line folds away.
- Undo puts the fact back exactly, as “Back in memory”.
- Is said once to a screen reader: “Saved to memory: Dana is vegetarian”, then “Forgotten” and “Restored”.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "memory notice" line for an AI agent chat: the line under an answer that says what the agent kept about the person.

While answering, the agent saved a fact about the person for later chats ("Dana is vegetarian"). The usual way keeps it silently, or says "Memory updated" without saying what. The person must see the words that are kept, once, where it happened, and be able to change them or drop them right there, not in a settings page.

The line:
- It settles in under the answer once the answer is out: its room opens on a fold (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1)), and the line rises 6px into it and fades in (440ms, 90ms later). 14px words on 20px lines, 14px under the answer.
- A quiet button, 28px tall, padding 4px 8px, radius 8, pulled 8px left so its mark lines up with the answer's words. In it: a filled bookmark (16px, soft grey), 8px gap, "Saved to memory · " in faint grey (50% white), the fact in soft grey (rgba(214, 214, 214, 0.62)), and a 14px chevron pointing down, faint. Each part wraps whole onto the next line before it breaks.
- No accent colour: keeping a fact is neither done (green) nor waiting on a person (amber).
- Under the pointer, or while its card is open: 7% white behind it, the label, mark and chevron turn 70% white, the fact turns white. Open, the chevron flips up.
- After an edit it reads "Updated memory · Dana is vegetarian, eats fish"; after an undo, "Back in memory · Dana is vegetarian". New words rise 5px and fade in over 320ms.

The card:
- The line opens it: a press, a mouse resting on it for 400ms, or Enter and Space. A card the mouse opened closes when the pointer has been off both for 300ms; a press pins it. It closes on Escape, on a press anywhere else, and when the keyboard tabs out of it. Once an edit has changed the words, only Cancel, Escape or Save ends it: a press beside the card or a scroll never loses them. No close button.
- It hangs 6px under the line, its left edge on the line's, and grows from that corner: scale 0.95 to 1 and fade in, 150ms, cubic-bezier(0.16, 1, 0.3, 1); it leaves the same way. 264px wide (never wider than the answer plus 16px), padding 6, radius 14, #0c0c0c with a 1px #3a3a3a ring and a soft shadow (0 10px 22px -8px at 90% black).
- In it: the fact, 14px medium white, inset 10px; under it, 4px down, where and when it was kept as the app words it, "From this chat, just now", 12.5px faint; then, 10px down, two keys of equal weight side by side: "Edit" and "Forget" (28px, radius 8, 13px medium, 8% white, lit a little from above).
- Opened from the keyboard, focus lands on Edit. The arrow keys move between the two keys and wrap; Home and End go to either end. Escape puts focus back on the line.

Edit:
- The fact turns into a field where it stands: the same words at the same place, and a box drawn round them (5% white, a 1px edge at 62% white while the caret is in it, radius 10). The words never move. It wraps and grows with the text; Enter saves, and no new line can be typed. An Enter that confirms a Japanese, Chinese or Korean word saves nothing (isComposing, or key code 229 in Safari). Under a finger the fact and its field are 16px, or an iPhone zooms the page.
- The keys turn into "Cancel" and a white "Save" (#ececec, #d2d2d2 under the pointer, words #121212) in the same places: the same two keys, their words rising in. For 400ms after they change a press does nothing, so a double click on "Edit" does not cancel it, and an Enter held on "Forget" does not press "Undo".
- Escape or Cancel leaves the fact as it was and puts focus on Edit. Save with an empty field says "Write something first" in amber in place of the "From this chat" line and puts the caret back in the field; it is never switched off. Save closes the card and the line's words change.

Forget:
- The card closes and the line becomes "Forgotten", soft grey, beside the same bookmark emptied out (its inside cut away, faint), which comes in from a 4px blur. "Undo" (a small raised key with an undo arrow, 28px) stands at the far right end.
- Under the row, 8px down, a 2px line as wide as the row (track 7% white, fill 50% white) drains from the right over 8 seconds, by transform only. It waits while the pointer is on the row or the keyboard is on Undo. Whatever pressed Forget, the focus lands on Undo, but only a focus that shows (:focus-visible) holds the line: after a click or a tap it runs.
- Undo puts the fact back exactly. When the line runs out, the fact is dropped for good and the row folds away (320ms). Forget is not red: it can be undone.
- Every state keeps the room for that line, so nothing under the notice moves when Undo comes.

Screen reader: one status line says each change once: "Saved to memory: Dana is vegetarian" a moment after the line is in the page, "Memory updated: …", "Forgotten. Undo available for 8 seconds", "Restored: Dana is vegetarian". The line is a button with aria-expanded; the card is a dialog named "What is remembered". The time left is never read out.

Reduced motion: everything changes at once, except the 8 seconds of Undo, which keep their length.

The rule never broken: nothing is kept about a person without them seeing the words once, and dropping it is one press, never buried in a settings page.
