# Side panel

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A long result opens beside the chat, so you can read it while you keep talking. Every rewrite is a new version, and the chat and the panel always point at the same one.

**Use when:** An agent writes something too long for a chat bubble, such as a document, a plan or a report, and people ask for changes to it in the chat.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/side-panel.json`
- The files it adds: `components/agent-parts/side-panel.tsx` and `side-panel.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/side-panel/

## What it does

- Puts a card in the chat where the agent made each version: the document’s name, and “Writing…” with a band of light while it is written.
- Opens the panel from the right while the chat moves aside. The chat keeps its width, so no line in it wraps anew.
- Writes the text into the panel as it comes, and follows it down until you scroll up to read.
- Makes each change a new version. A switch over the text steps through them, and only the digit that changes rolls.
- Marks the section a version rewrote with a quiet rule in the margin, and takes it away 2 seconds after the words are in.
- Picks the card of the version the panel shows. Another card shows its version; the picked one shuts the panel.
- Shows a fine line under the head only once the text has scrolled under it.
- Covers the chat on a phone, with a back arrow instead of the close button.
- Moves the keyboard into the panel when a card opens it, and back to the card when it shuts. Escape shuts it.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "side panel" for an AI agent chat: a long result opens beside the chat, and every rewrite of it is kept as a version.

The agent wrote something long, a document, that is too big for a chat bubble. The usual way pastes it into the thread, where the next question scrolls it away, or opens it full screen, where the chat is gone. Here a small card stands in the chat and the document opens beside it, so the person reads it while they keep talking. Each change they ask for writes a new version; the earlier ones stay one press away, and the chat and the panel always show the same one.

- A scene 560px tall. The chat is a column 340px wide that never changes width: centred while the panel is shut, at the left while it is open. The panel takes the rest, 16px to its right.
- The agent's line is typed with a thin caret, 15px on a 24px line. Under it, 10px down, the card: at most 280px wide, padding 8px 14px 8px 8px, radius 14, 5% white with a 1px ring at 6%. In it a 38px tile (radius 10, 7% white) holding a filled document icon (20px, soft grey), then the title in 14px medium white and, under it, a 13px soft grey line: "Document · 5 sections", or "Version 2 · 5 sections" once there are several. The whole card is one button, read as "Open"; while its version is open it reads "Close", lights up (10% white, a 22% ring, the icon white) and a resting mouse shows "Close" over its right end.
- While the agent writes, the card's line says "Writing…" with a band of light crossing it every 2.2s; then the section count rises in.
- The panel: #1b1b1b, radius 20, a 1px ring at 6% white and a soft shadow. A head 56px tall: the title (15px semibold) at the left, lined up with the text below; at the right a version switch ("‹ 2 of 2 ›", 13px soft grey tabular figures, shown once there are two versions), Copy and ×. Each is a 28px icon button with a 16px line icon; its name hangs under it after a 400ms rest, at once from the keyboard, never under a finger. A chevron with nowhere to go stays, dimmed to 22% white, named "No earlier version" or "No later version".
- The body scrolls inside the panel: headings 14px semibold on 22px, paragraphs and lists 14px on 22px at 84% white, 22px between sections, padding 4px 24px 32px. A table in 13px tabular figures, figures right aligned, hairlines between rows. Once scrolled, a 12px shade with a hairline shows under the head; at the top it is gone.
- Writing: the text arrives into the panel with the caret after the last character; untyped words hold their room. A first draft is followed down as it grows, unless the person scrolled up. The panel opens by itself when the agent starts writing, without taking focus.
- A change ("Make the costs section shorter"): a new card stands under the new line, the switch says "3 of 3", the panel scrolls to the section that changes and types only that section. A 2px rule (42% white) stands 13px left of it while it is written and fades 2s after it settles.
- Switching versions: the body swaps and the matching card in the chat lights up. Pressing another card shows its version; pressing the lit card shuts the panel. A version is never changed in place.
- Copy puts the shown version's text on the clipboard; its icon gives way to a green check (#6ee7a0) for 1.5s and its name says "Copied".
- Closing: × or Escape (with focus in the panel). Focus goes back to the card of the version that was open.
- The cards and ×: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. The version arrows take every press.
- Under 720px wide the panel is a sheet over the chat, full height, with a back arrow ("Back to the chat") at the left of the head instead of ×; the chat behind it is inert.
- Keyboard: a card is a button with aria-expanded. Opening it with a press puts focus on the panel's title; Tab then reaches the switch, Copy, close and the body, a focusable region named "Q3 board update, version 3 of 3". Left and Right step the versions while the switch has focus. A screen reader hears "Q3 board update opened" and "Version 3 of 3", each once.

Motion:
- The panel comes in from the right on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms while the chat slides left in the same time; shutting, both go back in 320ms. Both move by transform only, so no line of text rewraps.
- A version swap: the body rises 5px and fades in, 320ms, cubic-bezier(0.23, 1, 0.32, 1). In the count only the digit that changes rolls: in from 60% below in 320ms, out upward in 140ms; going back, the other way.
- A new card rises in over 440ms. A press dips a button at once.
- With prefers-reduced-motion everything moves at once; the text still arrives as it is written.

A rewrite never replaces what the person read: every version stays one press away, and the chat and the panel always show the same one.
