# Read back before acting

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Before an agent on a call does something that cannot be taken back, it says the action aloud in full while the facts fill in. A spoken yes lights the key, and only a tap sends.

**Use when:** A voice agent is about to move money, delete something or send a message for someone. Speech is easy to mishear and a spoken “yes” is easy to say by accident, so the action must be heard in full and confirmed by hand.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/read-back-before-acting.json`
- The files it adds: `components/agent-parts/read-back.tsx` and `read-back.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/read-back-before-acting/

## What it does

- Says the whole action aloud first, typed in step with the voice, before there is anything to press.
- Fills the facts as it names them: each value lands in its row the moment the agent says it.
- Shows who has the floor in one row: the agent’s voice in grey while it reads, yours in white while it listens, and your words as they are heard.
- Keeps the two answers at the same weight until you speak, so the layout never pushes toward yes.
- A spoken yes lights Send and says why nothing happened yet: voice never sends money on its own.
- A spoken no or wait holds it, and the keys stay as they were.
- “Say it again” reads the action once more, as often as you like.
- Tapped, the keys give way to what is being done, then the card folds into one row that says what was done. A press opens the facts and the time.
- If it fails, the keys come back with the reason, and a tap tries again.
- Takes from your app how far the agent’s voice has read, and each voice’s loudness once a frame, so the facts land and the bars move with the real voices.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "read back before acting" card for an AI agent product that works on a voice call.

The agent is about to do something that cannot be taken back: send €2,400.00 to Halden Freight from the operating account. On a call a quick "yeah" can answer the wrong question, and a misheard yes can move money. So the agent says the whole action aloud before anything happens, the facts fill in as it says them, and a spoken yes only lights the key: the money goes on a tap.

- One dark card, 420px wide at most, radius 20, padding 20 (#1b1b1b, text #f2f2f2).
- Once a spoken yes leaves only the tap, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- At the top, the agent's line, 15px on a 22px line, typed letter by letter in step with its voice, as far as the speech engine says it has spoken, with no caret: "I’m about to send €2,400.00 to Halden Freight from the operating account. Shall I?" The rest of the sentence already holds its place unseen, so nothing under it moves while it types.
- 14px under it, the facts in a box (white at 5%, radius 12, padding 2px 12px): rows 36px tall with hairlines between, the label at the left in soft grey 13px ("Amount", "To", "From"), the value at the right in white, 500, tabular figures; a long one wraps, never cut, and its row is that tall from the start. The labels show from the start; each value lands (a fade and a 4px rise, 320ms) the moment the voice reaches it. Never an empty box waiting. When the agent reads a corrected line, its values hide at once and land again as they are said.
- 14px under the box, the live row, 28px tall: the voice as a wave, 14 bars 3px wide and 3px apart, radius 1.5, 16px tall at most, a 3px dot when quiet. The agent's voice is soft grey, the person's white. Beside it, 13.5px soft grey, one caption: "Reading it back" while it speaks, "Listening" once it has finished, and when the person answers, their words in quotes in white, each word landing on its own ("“Yes, send it”"). A long answer is cut at its start with an ellipsis, so the newest words stay in view. Once a tap has decided, only the person's words stay, never "Listening". At the right end, a 28px speaker key, "Say it again" as its tip, that reads the whole line again from the first word; the facts stay.
- Once the line is out, a row opens under it, 16px down: two raised keys of the same width and weight, 40px tall, radius 12, 8px apart: "Don’t send" and "Send €2,400.00". The key names the amount. Neither is ever switched off.
- A spoken yes turns the Send key white (#ececec, hover #d2d2d2, dark words) over 320ms, and a faint line opens under the keys, 12.5px, centred: "Voice never sends money on its own. Tap to send." A spoken no leaves both keys grey: "Holding it. Nothing goes until you tap Send."
- A tap decides. The keys fade and their room closes round one 40px line in their place. After Send: "Sending €2,400.00" in soft grey with a band of light passing along it, held back 400ms so a quick answer never flashes it, and once shown kept at least a second. After Don’t send: "Nothing was sent." in soft grey, with the facts and the person's quoted words over it. The faint line folds away and the speaker key fades.
- All three keys: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- Sent: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Sent €2,400.00 to Halden Freight" in medium, and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the line, the facts and "Sent at 14:32" in soft under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row.
- If the send fails, the keys come back, both grey, and under them, in soft grey after a red "!" mark in a red-tinted disc: "The bank turned it down. Nothing was sent." The mark sits in the text, so it stays with the first word when the line wraps. A tap on Send tries again.
- On a card under 340px the keys stack, Send under Don’t send.
- The app hands in how many characters of the line the voice has said, from 0 each time it starts reading a line, and the loudness of either voice as a function read once a frame (0 to 1). Without the loudness, the bars stand in a steady row, never a made-up wave.
- Keyboard: Tab reaches Say it again, Don’t send, then Send. When the keys give way, the keyboard moves to the status line, which says what happened; if the send fails, it goes back to Send. A screen reader hears the line once as a whole sentence, never letter by letter, and again after each "Say it again", then "Heard yes. Press Send €2,400.00 to go ahead." or "Heard no. Nothing was sent.", then "Sending €2,400.00" and the outcome or the reason it failed, each once.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The key row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) with its content rising 6px.
- After a tap the keys fade in 140ms (cubic-bezier(0.4, 0, 1, 1)) while their room closes on the drawer curve in 320ms; the line in their place rises 5px and fades in over 320ms after a 140ms wait. When the next line takes its place, the old one first fades out in 140ms on the same exit curve. No key widens or slides.
- Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- The bars move by transform from script, never a re-render per frame. They never glow or bounce.
- Hover tints only on devices that hover. With prefers-reduced-motion the line appears whole, the voice bars stand still and everything changes at once.

Never act on a voice yes alone: say the action aloud in full first, and send only on a tap.
