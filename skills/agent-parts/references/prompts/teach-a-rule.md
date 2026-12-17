# Teach it a rule

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

You corrected the agent once. The card shows the change, the rule it takes from it and how far that rule would reach, so one fix becomes a rule only when you say so.

**Use when:** A person edits or overrules what an agent made: a greeting, an amount, a category. The agent could learn from it, but one fix is not yet a rule, and a wrong rule repeats itself on everyone.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/teach-a-rule.json`
- The files it adds: `components/agent-parts/teach-rule.tsx` and `teach-rule.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/teach-a-rule/

## What it does

- Shows the change in one line: what the agent wrote, struck out, and what you made of it.
- Puts the rule in plain words in a field, so you can rewrite it before it counts.
- Starts at the narrowest reach, this one customer. A wider one is a deliberate press.
- Says how far each reach goes, beside the switch: “About 140 replies a week”.
- Save is never switched off. Pressed with no rule written, it says what is missing and goes to the field.
- Saved, the card folds to one line with the rule, its reach and Undo.
- “Not now” keeps the change for this once and leaves a way back to the question.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "teach it a rule" card for an AI agent product.

A person has just corrected the agent's work: they changed "Dear Ms Keller," to "Hi Anna," in a draft and sent it. The agent could learn from that. The usual ways are both wrong: it learns nothing and the person fixes the same thing every day, or it learns silently and one fix becomes a rule for everyone. Show the change, the rule the agent takes from it and how far it would reach, and let the person decide.

- One dark card, 420px wide at most, radius 20, padding 20.
- Head: a round grey disc (36px) with a filled pencil icon, then "You changed its draft" in white, 15px semibold, and under it in grey, 13px, "Should it do this from now on?".
- Under the head, 16px down, one box a shade lighter than the card (white at 5%, radius 12, padding 10px 12px) with the change in one line: the agent's wording in grey with a line through it, a small arrow icon, the person's wording in white, medium weight. On a narrow card it wraps.
- Then a small grey label, "The rule", over a sunk text field (36px tall, radius 10, a fine edge that brightens under the pointer and turns almost white while typing). The field holds the rule in the agent's words ("Greet customers by their first name"), and the person can rewrite it. A long rule wraps and the field grows with it: what a person agrees to is never cut. On a touch screen it is 16px, or an iPhone zooms the page.
- Then a label line, "Applies to", with how far the picked reach goes at its right end in faint type ("Her replies only", "About 140 replies a week"). Under it a segmented switch: a sunk track with one raised thumb, one option per reach ("Anna Keller", "All customers"). It starts on the narrowest reach, so a wider one is a deliberate press.
- At the foot two keys side by side, 40px tall: "Not now", a quiet raised key, and "Save rule", the white key.
- Save is never switched off. Pressed with an empty field it puts the keyboard in the field, gives the field an amber edge and writes "Say the rule in a few words" in amber at the end of the label line.
- Saved: everything under the head folds away. The disc turns soft green and a check draws itself in it, the title becomes "Rule saved", the line under it, in grey, one sentence of what the agent now does with its reach folded in ("Greets all customers by first name"), and a small raised key, "Undo", rises in at the right end of the head. If the person rewrote the rule, the line is their own words with the reach under it in faint type. Undo opens the question again.
- Not now: the same fold. The title becomes "Nothing saved", the line "Only this draft was changed.", and the small key says "Make it a rule".
- "Save rule", "Not now" and the small key: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- Keyboard: Tab goes field, reaches, Not now, Save rule. Enter in the field saves, but not a held one and not the Enter that picks a word (Japanese, Chinese). When the form folds away, the keyboard goes to the title; when Undo or "Make it a rule" opens it again, to the rule. A screen reader hears the outcome once: "Rule saved. Greets all customers by first name".
- On a card under 380px the small key drops under the head as a full-width key; under 340px the two keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The line through the old wording is drawn left to right (440ms, after 320ms), and the new wording rises in after it.
- The switch's thumb slides under the picked reach in 320ms; the reach line swaps with a 5px rise.
- The form closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) while its content fades in 140ms. Opening takes 440ms.
- The check draws in 320ms. New words in the head rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never save a rule the person has not read in words, and never start on the widest reach.
