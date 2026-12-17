# Streamed answer

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The answer as it arrives: at an even pace, never half-formatted, and the page follows only while you are at the end.

**Use when:** An answer takes more than a second or two to arrive, and people start to read before it is done.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/streamed-answer.json`
- The files it adds: `components/agent-parts/streamed-answer.tsx` and `streamed-answer.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/streamed-answer/

## What it does

- Evens out the pace. The network delivers in bursts and gaps. The words come at a steady rate, each one fading in.
- Shows whole words only, with bold, lists and code already formatted. No stray asterisks, no half-built list.
- Follows the text only while you are at the end. Scroll up to read, and the page stays where you put it.
- Offers “Jump to latest” once you are away from the end.
- Stopped or cut off, it keeps what arrived and offers one way on: “Continue” or “Try again”.
- Is read out by a screen reader once, when the answer is complete, not word by word.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "streamed answer" for an AI chat: the text of the agent's answer as it arrives, and the scrolling area that follows it.

The usual way prints each piece the moment the network delivers it. The text comes in jerks, markdown shows half-built ("**bol"), and the page drags the reader down while they try to read. Fix those three things.

Pace:
- The network delivers in bursts and gaps. Do not print pieces as they come. Hold what arrived and let it out as whole words at a steady rate: spread whatever is waiting over about 0.6 seconds, never slower than 9 words a second, never faster than 90. A burst is smoothed out and a short gap is not seen.
- A word that is still growing waits until the space after it has arrived. Never show half a word.
- Each word fades in over about 440ms. It does not move: moving words make a paragraph shake.
- While the page is hidden (another tab), put out everything that arrived at once.

Formatting:
- The text is markdown: paragraphs, **bold**, `code`, bullet lists and numbered lists. The marks themselves are never drawn.
- A mark that is not closed yet counts from where it opens, so bold is bold from its first word and never shows its asterisks.
- A list row is a row from its mark on: the bullet shows first, then the words. Nothing changes its shape after it is on screen.
- No caret and no dot at the end of the text. The Stop button in the prompt box says the agent is still working.

Following:
- The answer sits in a scrolling area. While the reader is at the end, the area follows the text down, with a smooth scroll.
- The moment the reader scrolls up, it stops following and leaves the view where they put it. Tell the two apart simply: following only ever moves the view down, so any move up is the reader's.
- Once they are away from the end, a small pill rises at the foot of the area: an arrow down and "Jump to latest". It is solid and a shade lighter than the page, so it stands clear of the text behind it. A press goes back to the end and follows again. So does scrolling back to the end by hand.
- Text out of sight above or below fades out at that edge over 32px, so the cut never falls through a line.

Endings:
- Stopped by the person: the text stays where it stood. Under it, one grey sentence, "Stopped here.", and a small raised key: "Continue".
- Connection lost: everything that arrived is still let out at the usual pace. Then one grey sentence, "The connection dropped.", and the key: "Try again".
- Stop itself lives in the prompt box, not in the answer.
- "Continue" and "Try again": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- A screen reader reads the answer once, when it is complete (aria-live with aria-busy while it arrives), not word by word.

Motion:
- What arrives eases out (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The line under an unfinished answer opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its words fade in after the room.
- The pill rises 8px in 440ms and fades in over 200ms, and leaves in 140ms.
- A press answers at once. Hover effects only on devices that hover.
- With prefers-reduced-motion the words appear without a fade and the area follows without the smooth scroll.
