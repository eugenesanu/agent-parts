# Reply to a line

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Ask about one line of a long answer, not all of it. Select the words, press Reply, and they ride along with your question, so both of you know exactly what you mean.

**Use when:** Answers run long: a plan, a review, a summary. People want to question one step of it without retyping the step or leaving the agent to guess which one they mean.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/reply-to-a-line.json`
- The files it adds: `components/agent-parts/reply-line.tsx` and `reply-line.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/reply-to-a-line/

## What it does

- Hangs a small Reply key just over the end of words selected in an answer, growing from the corner nearest them. A selection anywhere else gets no key.
- Turns the picked words into a quiet grey wash that stays in the answer while the quote waits in the box.
- Puts the words in the box as a quote, whole, with a fine rule and an × to take it out, and the caret under it.
- Carries the quote into the sent message, two lines at most, above the question.
- Scrolls the answer back to the quoted words when the quote in a sent message is pressed, and lights them for a moment.
- Picks a sentence at a time from the keyboard: Tab to an answer, arrows to step, Enter to reply.
- Hangs Reply below the words under a finger, where the phone’s own menu is not.
- Says “Replying to: …” once to a screen reader when the quote is put in the box.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "reply to a line" chat for an AI agent product: the person quotes a few words of a long answer and asks about just those.

The agent gave a long answer, a plan of several steps, and the person wants to question one line of it. The usual way makes them retype the line or say "the third point", and the agent guesses. Here they select the words, press Reply, and the exact words travel with the question.

- A chat column, 456px wide at most, at the height the page gives it. The thread scrolls inside it, with no scrollbar; an edge fades over 28px only while there is more past it. The box sits under the thread, 16px down.
- The person's message on the right: a bubble at most 82% of the column, padding 9px 14px, radius 18 18 6 18, 9% white, 15px on a 22px line. The answer on the left under it, 16px down, plain text, 15px on a 24px line, paragraphs 12px apart. A long link breaks where it must, so it never runs out of the column. Turns stand 28px apart.
- Selecting words inside an answer paints them a neutral grey (20% white), never an accent. Once the selection rests (at once on a mouse release, 180ms after it stops changing otherwise), a small floating key "Reply" with a quote icon hangs 6px above the end of the selection, reaching 14px back over it: 32px tall, radius 10, near black (#0c0c0c) with a 1px #3a3a3a ring and a soft shadow, 13px medium words, the icon in grey. It grows from the corner nearest the words (scale 0.95 to 1 with a fade, 150ms, cubic-bezier(0.16, 1, 0.3, 1)), and near the column's right side it hangs from its own right edge. With no room above in the thread, when the words run over more than one line, or under a finger (the phone's own menu is above), it hangs 6px below. Pressing it never clears the selection. A selection outside an answer, across two answers, or in an answer still arriving gets no key. A press elsewhere or Escape lets it go.
- Reply: the key leaves (150ms), the browser's selection goes, and the same words take a quieter wash (10% white, radius 6, reaching 3px past the words on each side, each line rounded) that settles from the selection's grey in 440ms and stays while the quote is in the box. At the top inside the box, a quote line opens its room (440ms, cubic-bezier(0.32, 0.72, 0, 1)) and rises in: a 2px rule (36% white, as tall as the words), the words in grey 13px on an 18px line, wrapped and never cut (past three lines they scroll), and a round 32px × at the right named "Remove the quote". The caret goes into the box; its placeholder says "Ask about these words". A screen reader hears "Replying to: <words>" once.
- An Enter that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari), nor does one held down.
- Send: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. It still sends while an answer arrives.
- Send (Enter, or the round key that turns white once there is text): the quote line closes (320ms), the wash in the answer fades (320ms), and the message arrives with the quoted words at its top: the same 2px rule, the words in grey 13px on an 18px line, two lines at most, 6px above the question. A new answer is typed under it. Sending takes the thread to its foot; from there it follows the new words, unless the person scrolls up.
- Pressing the quote in a sent message ("Show these words in the answer: <words>") scrolls the thread so the words stand in view (smoothly, and only if they are out of sight), then lights them: the wash comes up to 20% white in 200ms, holds 600ms, and goes in 360ms.
- Keyboard: every whole answer is a Tab stop. Reached from the keyboard it picks its first sentence at once and shows Reply over it with an Enter sign; the arrow keys step a sentence at a time (Reply glides after it, 320ms), Home and End go to the ends, Enter or Space replies, Escape lets go. A screen reader hears "Sentence 4 of 5: <words>" on each step, and the answer is described as "Arrow keys pick a sentence. Enter replies to it." Tab then reaches each quote in the messages, the box and Send.
- On a touch screen the selection is the phone's own, and Reply hangs below it. The box's text is 16px there, or an iPhone zooms the page.

Motion:
- New turns rise 6px and fade in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The answer's words still to come hold their room unseen, so no line jumps.
- With prefers-reduced-motion everything changes at once, the thread jumps instead of gliding, and lit words still hold 900ms before they go.

The person always sees exactly which words they are replying to, before and after sending.
