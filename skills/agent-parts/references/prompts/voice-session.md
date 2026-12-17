# Voice session

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A live voice call with an agent. One figure shows who is talking, one word says whether it listens, thinks or speaks, and Mute and End never leave their place.

**Use when:** People talk to an agent instead of typing: support lines, booking, a hands-busy helper. With no screen to read, they need to know at a glance whether it hears them, is working, or is talking, and to cut it off at any time.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/voice-session.json`
- The files it adds: `components/agent-parts/voice-session.tsx` and `voice-session.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/voice-session/

## What it does

- Draws whoever is talking as their voice, in a slow drift of soft colour: the person bright, the agent softer, mirrored round a middle line. New bars come in at the right.
- While it thinks, the bars settle into a row of dots and a slow light passes along them. Muted, the dots rest, faint, and nothing moves.
- Says the same thing in one word under the figure: Listening, Thinking, Speaking, You cut in, Muted.
- Shows the line in progress: the person’s words land whole, the agent’s are typed in step with its voice. The line before steps back, smaller and faint.
- Lets the person cut in. The agent stops mid-sentence, its line ends on a dash where it was cut, and the rest is never shown.
- Keeps Mute and End the same size and in the same place for the whole call. Muted, the key stays lit and says Unmute.
- Takes each voice’s loudness from your app once a frame, the person’s microphone and the agent’s own audio, so real sound drives the bars. Without it the bars stay flat, never a made-up wave.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "voice session" card for an AI agent product.

A person talks to an agent out loud. With nothing to read, they must always know whether it is listening, thinking or speaking, be able to cut in while it speaks, and find Mute and End in the same place at every moment. Voice screens often show a glowing blob that says nothing about who is talking: here the figure is the voice itself, and one word names the moment.

- One dark card, 420px wide at most, radius 20, padding 20. Head: who the person talks to in white, 15px semibold ("Billing agent"), and at the right end the call time in faint 13px tabular figures ("1:04"). When a second passes only the digit that changed moves.
- 30px under the head, centred, the figure: a strip 240px wide and 72px tall of rounded bars, 4px wide and 4px apart. Each bar is drawn as two round ends and a stretch between them, so it stays round at any height, and a quiet bar is a 4px dot on the middle line. The strip's left and right fifths fade out.
- The bars are a voice: each one is the loudest moment of 70ms, new bars come in at the right and the row slides left at an even speed, and every bar is mirrored round the middle line. The person's bars are bright (#f2f2f2), the agent's softer (#c2c2c2), and both take one colour: a soft gradient from blue (#6f9bff) through violet (#a58bff) and pink (#ff8fc8) to a warm peach (#ffb47a), one sweep the width of the row, mirrored and drifting left one row width every 32s, so it reads as light, not motion. It is laid over the bars with darken: every hue is lighter than the card, so the card shows through unchanged and only the bars take colour, the person's all of it and the agent's a little less. The drift is a transform and stops when the call is over. The strip is painted the card's colour and stands 1px past the bars and the colour at the top and the bottom, so an edge that falls between pixels never shows a line. A voice the app gives no loudness for is a row of flat bars about 16px tall, never a made-up wave.
- While the agent thinks, the bars settle into a row of dots and a slow light passes along them, left to right, every 1.9 seconds: the dots rest at 28% and brighten as it passes. Muted on the person's turn, or once the call has ended, the dots rest at 32% and nothing moves.
- 18px under the figure one word, 15px medium, centred: "Listening", "Thinking" (with a band of light crossing it), "Speaking", "You cut in", "Muted", "Call ended".
- Under it the caption, centred, 344px wide at most, in a box of a fixed 72px so nothing under it ever moves. The words hang from the top, the spare room under them. The line in progress is 15px: the person's words in soft grey, landing whole one at a time; the agent's in white, typed letter by letter in step with its voice. The line before steps back above it: 13px, faint, at most two lines. Only once they outgrow the box do the older words slide up, and the top 10px fade out. Each line has its own id, so a line that grows as speech is heard keeps its place and only its new words rise in.
- The person may speak while the agent speaks. The agent stops at once: its line ends where it was cut, with a faint dash, and the rest of the sentence is never shown. The word says "You cut in" while the person's words land, then "Thinking".
- Foot, 20px under the caption: two keys of the same width side by side, 40px, radius 12, a raised grey with a fine light edge on top: a microphone icon and "Mute", and a small filled square and "End". They never move or fold while the call is live. Muted, the Mute key stays lit (white at 15%), its icon is a struck-out microphone and its word says "Unmute"; the figure still shows the agent thinking and speaking.
- Ended: Mute folds away sideways and End takes the whole row as "Call again" with a phone icon. With no way to call again, both keys fade out in 140ms while their row closes (320ms, cubic-bezier(0.32, 0.72, 0, 1)), so the card ends under the caption. End turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning never call again.
- Each voice's loudness comes from the app as its own function, read once a frame (0 to 1): the person's microphone, and the agent's own audio. Without one, that voice is drawn as flat bars. A still picture takes its bars from the app as a list of levels, or draws flat bars.
- Keyboard: Tab reaches Mute and End. When the call ends, a keyboard on either key moves to Call again, or, with no way to call again, to the words "Call ended". Mute says what a press does ("Mute", "Unmute") and is never also marked as pressed. A screen reader hears only what the call does not already say ("Muted", "You cut in", "Call ended"), and each line once, as soon as all of it is out and its words can no longer change, or once it is cut ("Billing agent: I see two charges…"): never a speech-recognition guess, never word by word, and never the ticking time.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The bars move from script through transforms, never a re-render per frame, never a filter. A change of speaker or a pause eases the bars to their new heights in about a third of a second; fading takes 320ms. Nothing jumps, nothing bounces.
- The word and the key labels swap in place: the old leaves 5px upward in 140ms (cubic-bezier(0.4, 0, 1, 1)), the new rises 5px in 320ms. A new key icon softens in from a 4px blur in 200ms.
- A person's word rises 4px and fades in over 320ms. The line before steps back from 10px lower in 440ms.
- With prefers-reduced-motion the bars step instead of sliding, the colour does not drift, the dots rest at 50% with no light passing, and everything else changes at once.

Never move or hide Mute and End while the call is live.
