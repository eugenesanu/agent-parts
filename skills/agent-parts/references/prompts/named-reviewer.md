# Named reviewer

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

A sign-off that belongs to one person by name, not to “a reviewer”. Their name is on the card and on the key, and passing it on moves it to one other person.

**Use when:** An agent has prepared something a person must answer for: a payment run, a contract, a release. A review that belongs to a team belongs to nobody, and gets approved without being read.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/named-reviewer.json`
- The files it adds: `components/agent-parts/named-reviewer.tsx` and `named-reviewer.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/named-reviewer/

## What it does

- Names one person as the reviewer, with what they are and since when it is theirs.
- Puts their name on the white key: “Sign off as Ingrid Solheim”. A signature is a name, not a click.
- Says in one line what the signature sets off.
- Pass on opens the people it can go to, under keys that stay put. One press moves it: there is never a second reviewer.
- Someone who is away is listed with the reason and cannot be picked.
- Once passed on, the keys are gone, the card names the new reviewer, and it can be taken back.
- Signed, the reviewer’s row is the record: who, what they are, and when.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "named reviewer" sign-off card for an AI agent product.

An agent has prepared a payment run and a person must answer for it. A review that belongs to "the finance team" belongs to nobody. So the card names one person, puts their name on the key, and lets them pass it to one other person, never to a group.

- One dark card, 420px wide at most, radius 20, padding 20. Head: what is being signed in white, 15px semibold ("Q4 supplier payments"), one grey line under it ("28 invoices · €64,210.00"), and a 24px grey pill in the corner with white words: "Yours to sign" for the reviewer, "Waiting" for anyone else, then green "Done".
- 16px under the head one row in a box a shade lighter than the card (white at 5%, radius 12, padding 12): a 36px round disc with the person's two initials, their name in white, medium weight, and under it what they are, in grey, 13px ("Finance lead"). At the row's right end, in grey, 13px: "Reviewer since 14:02".
- Then two keys, 40px: "Pass on", a quiet raised key as wide as its words, and the white key over the rest of the row with the reviewer's name on it: "Sign off as Ingrid Solheim". A long name takes a second line and the key grows with it, never cut: it is the signature.
- Under the keys one grey line, 13px, centred: what the signature sets off ("Payments go out at 18:00 once you sign."). When the keys go, the line that replaces it sits under the reviewer's row, left-aligned.
- "Pass on" does not open a menu. The two keys and the line under them stay where they are, the key turns into "Keep it" at the same width, and at the foot of the card opens: a grey label "Pass to", then a box like the reviewer's with one row per person, 44px, divided by hairlines inset 12px: a 26px disc with initials, the name, and at the right end what they are, in grey. "Keep it" closes it again.
- Someone who is away is listed in a fainter grey with the reason where the role would be ("Away until Monday") and cannot be picked.
- A press on a person moves the sign-off to them: the row at the top now shows that person and "Reviewer since 14:09", the pill says "Waiting", and the list and the keys fold away. The line says "You passed this on at 14:09." with one small raised key at its right end, 28px: "Take it back".
- Signed: the keys fold away, the pill turns green and says "Done", and the right end of the reviewer's row becomes a green check that draws itself and "Signed 14:16" in white. The row is now the record: who, what they are, when. The line under it says what came of it, in white: "Payments go out at 18:00."
- Only the reviewer sees keys. Anyone else sees the name, since when, and the line.
- Keyboard: Tab goes through Pass on and the white key. Opening the list puts the keyboard on the first person who can be picked; Escape or "Keep it" closes it and puts the keyboard back on Pass on. When the keys go for good, the keyboard goes to the pill; after "Take it back" it goes to the white key. The second click of a double click, a held Enter, a press within 400ms of the keys or the list changing, and any press while the app still works on the last one are ignored: what comes next opens under the same pointer, and nobody signs or hands it over by a second click. A screen reader hears "Sam Okafor is the reviewer now." and "Signed off by Ingrid Solheim at 14:16."
- On a card under 380px the two keys stand one over the other and a person's role goes under their name.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The list, and the keys once they are done with, close on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) while their content fades in 140ms, and open in 440ms.
- A new reviewer, new words in the pill, the line and the row's right end rise 5px and fade in (320ms). The check draws in 320ms.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never show more than one reviewer, and never offer a group to pass it to.
