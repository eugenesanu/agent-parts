# Draft to send

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent wrote an email for you to send. It shows who gets it, lets you change any word where it stands, and nothing leaves until you press Send.

**Use when:** The agent writes something that goes out under the person’s name: an email, a reply, a message to a customer.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/draft-to-send.json`
- The files it adds: `components/agent-parts/draft-send.tsx` and `draft-send.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/draft-to-send/

## What it does

- Shows who gets it, name and address, on the first row. The address is never hidden behind a hover.
- Lets the person type into the subject and the words where they stand: they sink into a box under the pointer and while the caret is in them.
- Offers three quick rewrites under the words: Shorter, Warmer and More formal. The new words are typed in, and a switch steps between the versions, with Send in one place the whole time.
- Keeps the email from going while a rewrite is still arriving: Send then says so in amber and moves focus to Stop. An empty email says “Write something first”.
- Stretches Send over Copy’s place while it says “Sending…”, never greyed, then folds the whole email into one small row: a green check, “Sent to Dana Whitlock” and the same key as a small Undo, which brings it back. Undo stays for five seconds: a thin line under the words shows the time left and stops while the pointer or the keyboard is on the card.
- Confirms it in colour: the moment the email has gone, one wide wave of blue, violet, pink and peach rises across the row and sinks.
- Lets a press pass while the key turns, so a double-click never undoes the send or sends again.
- Says when it went once the time to undo is up, and View opens the email that was sent.
- Sends with Cmd+Enter or Ctrl+Enter from the words. Copy puts the shown version on the clipboard.
- Keeps focus on the key as it turns, moves it to the next thing on the card when another control goes, and says each change once to a screen reader.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "draft to send" card for an AI agent product: an email the agent wrote for the person to send.

The person asked the agent to write to someone. The agent wrote the email, but it goes out under the person's name, so it waits for them: they see who gets it, change any word, and press Send themselves. The usual way either sends at once or hands over a block of text to copy into a mail app. Here the email is ready to go where it stands, and nothing leaves until Send.

- A card in the chat, 440px wide at most, padding 20px, radius 20, #1b1b1b with a 1px edge at 6% white. 14px text, #f2f2f2.
- While the email waits for Send, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Row "To": a label 52px wide (13px, grey rgba(214, 214, 214, 0.62)), then the name (500 weight) and the address beside it in grey 13px ("Dana Whitlock  dana@haldenfreight.example"). The address is always on screen, never behind a hover; on a narrow card it wraps under the name, whole. Rows are 36px at least, with a hairline (7% white) between.
- Row "Subject": the subject in 500 weight, typed into where it stands. Under the pointer and while the caret is in it, it sinks into a box 32px tall, radius 10, that grows when a long subject wraps: 24% black with a 1px edge at 10% white, at 62% white while typing. The box's padding is pulled back with a negative margin, so no letter moves.
- A hairline, then the words: 14px on a 22px line, kept as written (line breaks stay). They sink the same way, radius 12, and the box grows with the text. It is as tall as the tallest version, never less, so the chips, the switch and Send stay where they are when a rewrite ends or a version is stepped to. The caret lands where the person pressed. Cmd+Enter or Ctrl+Enter sends from there.
- Under the words, three quiet chips: "Shorter", "Warmer", "More formal" (28px, radius 8, 6% white, #c4c4c4 13px medium; 10% white and full text colour on hover).
- A chip rewrites the email as a new version: the old words fade in 140ms but keep their room, and the new words are typed in with a caret. In the chips' place: "Making it shorter" in grey with a band of light passing through it, and a small raised "Stop" key (a filled 7px square). Stop keeps what has arrived.
- Once there are two versions, counting one still arriving, a switch stands at the right end of the chips' row: a left chevron, "2 of 2" in grey 13px tabular figures, a right chevron. Each step swaps the words. A chevron with nowhere to go stays, dimmed to 22% white, and its name says why: "No earlier version", "No later version". It is never disabled. Left and Right step the versions while the switch has focus.
- The keys, 16px under the chips, side by side at the same width, 40px tall, radius 12: "Copy" (raised, 8% white) and "Send" in white (#ececec, #d2d2d2 on hover, #121212 text), lit from above by a layer of white that fades from 55% at its top to nothing.
- Send with empty words: "Write something first" in amber (#f5b544, 13px) opens under the keys, so Send never moves, and the caret goes back in the words. Send while a rewrite is still arriving: "Still writing: wait, or stop it", and focus moves to Stop. Send is never greyed out.
- Send, "Sending…", "Undo" and "View" are one button that turns in place, at the right end of its row.
- Send hands the app the subject, the words and the version as they stand on the card, with every change the person made.
- Sending: Copy fades and the key stretches over its place to the full row. It says "Sending…" and stays white. The chips fold away and the rest stops taking changes.
- Sent: the whole email folds away at once, the key row closes to 28px and the card is 68px tall, or taller where a long name wraps: it is never cut. The same key draws back into a small raised "Undo" at its right end (28px tall, radius 8, 8% white, 13px, an undo icon), and in the room it leaves a green check (#6ee7a0) draws in with "Sent to Dana Whitlock". Under those words, from their first letter to 12px before Undo, a 2px line (55% white on a track of 8%) runs down from full to empty for 5 seconds, on transform only. Words, 6px of room and line stand 28px tall, like Undo. It stops while the pointer or the keyboard is on the card, right after the press too. Undo opens the draft again as it was, and the key stretches back into the white Send.
- Done: the line under the words goes and they settle at mid-height, with "14:02" beside them in faint grey tabular figures. The key now says "View" with a chevron. View opens the sent email under the line, read only; the key then says "Hide" and its chevron turns up.
- For 400ms after each turn the key ignores a press, so a double click never undoes the send, and Enter held down counts once. The same holds for a chip and the Stop that takes its place.
- Copy puts the shown version on the clipboard; its icon and word give way to a green check and "Copied" in the same place for 1.5s.
- Focus never falls to the page: it stays on the key as it turns from Send to Undo to View, and goes from a chip to Stop, Stop back to the chips. A screen reader hears each change once: "Making it shorter", "Version 2 of 2", "Sent to Dana Whitlock. Undo available for 5 seconds", "Not sent. The draft is back".
- Names of the icon buttons show in a small near black label (#0c0c0c, a 1px #3a3a3a ring, 12px) after 400ms under a resting mouse, at once from the keyboard, never under a finger. On a touch screen the chevrons are 36px, and the subject and the words are 16px, or an iPhone zooms the page when they are tapped. When the card's inside is narrower than 240px the keys stand one over the other.

Motion:
- The card rises 6px and fades in, and from 80ms on it fills top-down: each row rises 6px and fades in, 440ms, cubic-bezier(0.23, 1, 0.32, 1), 72ms apart, the keys last.
- A version step: the words rise 5px and fade in, 320ms. In the count only the digit that changes rolls: in from 60% below in 320ms, out upward in 140ms.
- A fold opens its room from 0fr to 1fr in 440ms and closes it in 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)); its words fade in after 80ms, and out in 140ms before the room is gone.
- The key turns in 440ms on the drawer curve, from the size it has on screen to the new one. Its colours change in 150ms. In its middle the old words fade out in 140ms with a 2px blur while the new ones rise 5px in 320ms. Copy and the sent line fade out in 140ms, and come in after 140ms, once the key has drawn back. The check draws in 320ms. A press dips a key at once.
- Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave. Undone, it fades where it is.
- With prefers-reduced-motion everything changes at once, with no band of light; the rewrite is still typed in as it arrives.

Nothing is sent until the person presses Send, and they always see exactly who gets it.
