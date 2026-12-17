# Plan that ticks off

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent’s plan, ticking off as it goes. When it needs you, the question opens inside the step it holds up.

**Use when:** An agent works through several steps and sometimes cannot go on without a decision from you.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/plan-that-ticks-off.json`
- The files it adds: `components/agent-parts/plan.tsx` and `plan.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/plan-that-ticks-off/

## What it does

- Lists the steps and ticks them off, with the one in progress lit.
- Puts the question inside the step that waits, in the same card, not in a second one.
- Keeps colour to one small amber ring on that step. The corner says “Waiting for you” in plain white.
- Makes each choice its own key to press. One click answers and brings the next question.
- Names the agent’s own pick in grey words, offers a way to type your own, and a way to skip when it has a pick for all that is left.
- Leaves your answers under the step, and goes on.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "plan that ticks off" card for an AI agent product, with the agent's questions inside it.

The usual way shows a plan in one card, a loud yellow "Needs your input" badge under it, and the question in a second card. That is three things shouting for one decision. Make it one calm card.

- One dark card. Title "Plan", and a quiet grey pill in the corner: "Step 2 of 4" while it works, "Waiting for you" in plain white when it needs the person, "Done" in green at the end. No yellow badge.
- While a step is in progress, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms, also when a step waits for the person. With reduced motion it stands still.
- The steps are a list. Each has a small mark and its words: a hollow ring and faint words for a step still to come, a small spinner and a soft band of light across the words for the one in progress, a drawn check and grey words for a finished one.
- The step that waits for the person has an amber ring and white words. That ring is the only amber on the card.
- The question opens inside that step, hung under the step's words (indented to them), with no panel round it: the question in white, then the choices. Each choice is its own raised key (radius 12, 6px apart), not a small radio circle: its name, one line on what picking it means, and on the agent's own pick "Recommended" in grey words beside the name, with no chip. Under the pointer a key lights and rises 1px.
- One click answers. The key is pressed into the card (a dark sunk fill, the light on top gone) and a 14px check draws itself in its top-right corner, stays for a moment so the click is seen to land, and the next question takes its place. Nothing slides: one fades out, the next fades in, and the room eases to the new height.
- A last quiet key, "Something else", is an outline only with grey words, and turns into a text field of the same size with a round send button that lights once there is text. On a touch screen its text is 16px, or an iPhone zooms the page. The other choices stay clickable above it.
- With more than one question, the step that asks shows which one at its right end, on a small grey chip with white words ("1 of 2"). It is the only chip besides the pill in the corner. Under the choices, in grey words: "Back" at the left once there is a question to go back to, and "Skip, use recommended" always at the right, so a second press on Back never lands on Skip. Their words line up with the choices' edges. Skip fills in only what has no answer yet: an answer given before going back stands. It shows only while this question and every other one still open has a recommended choice, so it never picks one the agent did not recommend.
- After the last answer the question folds away, the answers stay under the step in faint text ("Leave them alone · No message"), the step's ring becomes a spinner and the plan goes on.
- The answers go once: the second click of a double click, a held Enter, a press within 400ms of a new question and any press while the app still takes the answers are ignored. If the step still waits after that, because saving failed, the keys answer again; if it asks a follow-up, its first open question takes the place.

Motion, the part that matters here:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces or runs past its place.
- The question opens and closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320 to 440ms) and its words fade.
- A step's mark changes face in place: the old one fades and shrinks a little, the new one fades in, the check draws.
- The words in the corner swap with a 6px slide and the pill eases to the new width.
- A press answers at once. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
