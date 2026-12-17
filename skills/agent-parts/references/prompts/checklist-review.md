# Checklist review

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent checks a document against your rules. Every verdict sits in a grid: change the ones you disagree with, then send.

**Use when:** An agent checks something against a list of rules, and a person signs off on the result.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/checklist-review.json`
- The files it adds: `components/agent-parts/checklist-review.tsx` and `checklist-review.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/checklist-review/

## What it does

- Names the four verdicts once, as columns, with how many rules stand under each.
- Puts each rule’s mark in its column, so the fails and the questions stand out at a glance.
- Lights the row and the column under the pointer together, and says in a small label what a place holds.
- Lets the agent’s verdicts stand. A press on another column changes one, and the mark fills to show it is yours.
- Opens a rule to say why, where in the document, and the note the agent drafted, which you can edit.
- Has one button, never greyed out. It says what goes with the review: “Send with 2 notes”.
- Sent, the card folds into one row with a green check, “Review sent with 2 notes”. A press opens the grid again.
- On a phone or a narrow card the columns fold into the rows, and an open row gets four named buttons.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "checklist review" card for an AI agent product.

An agent has checked a document against a list of rules. Every rule gets one of four verdicts: pass, fail, ask, or does not apply. The usual way puts four grey icon buttons on every row, which reads as a wall of buttons and says the same thing many times. Make it a calm grid instead: the agent's verdicts stand, a person changes the ones they disagree with, and one button sends.

- One dark card. A title ("Contract check"), under it in grey what is being checked ("Supply agreement, Halden Freight"), and at the right one quiet pill, level with the middle of those two lines: "2 flagged", or "All clear". No progress bar.
- While the agent still goes through the rules, the grey line under the title says what it is on ("Checking A2.1 Ground floor") with a soft band of light crossing the words, and swaps when that changes. The pill keeps its room but stays away, since there is no count to give yet, and the send button is away too. When the check is done the grey line swaps back, and the pill and the button come in once.
- The grid: a row for each rule and four narrow columns at the right, one for each verdict. The columns are named once, at the top: a number in larger type (how many rules stand under it) over a small faint name ("Pass", "Fail", "Ask", "N/A"). The number for Fail is red and for Ask amber. Those are the only colours until it is sent.
- A row is one line: the name of the rule at the left, and its mark in the column of its verdict. The mark is a small ring with the verdict drawn in it: a check, an exclamation mark, a question mark, a dash. The three other places in the row hold a faint dot.
- The agent's verdict is a hollow ring. A verdict a person changed is a filled disc, so what is yours shows.
- Under the pointer, the row and the column light up together. The row gets a soft tint. A band of light runs down the column, tinted clearly red for Fail and amber for Ask and plain for the other two, and the column's name at the top turns full strength in its own colour. On a row, the lit column is the one of its verdict, so the mark reads without tracing the column up. On another place in the row, that column lights instead, and the band slides over. A row (its tint and its column) and a place (its ring) light only once the pointer slows down on them (it moved under 6px in the last 70ms), so rows and places crossed on the way somewhere else (down the card, or down to the send key) neither blink nor make the band hop from column to column. Only a move of the hand counts: rows that shift under a still pointer (one opens or closes) and focus moving into the note change nothing, a pointer off the grid for under 140ms keeps the light, and a row still waiting is dropped when the pointer leaves the grid. The keyboard lights a place at once. The band passes behind what an open row holds (its reason and its note), never across it.
- A small label rises over the place once it lights, after a short beat. It is near black with a solid grey edge, darker than the card, so it stands clear of the lit column behind it. On the mark it names the verdict ("Ask"). On an empty place it says what a press does ("Change to Fail"), and the dot becomes a ring.
- A press on an empty place moves the mark there. A change to a fail or a question opens the row, on its note. A second press on a mark a person set takes the change back: the agent's verdict returns, hollow again, and the label over that mark says so ("Back to Pass").
- A small chevron beside the name of the row says the row opens: it points down, is always there, and turns over while the row is open.
- A press on the name opens the row. Inside, with one even inset on every side: one grey sentence that says why, with the place in the document in faint monospace at its end ("§9.1"), and for a fail or a question one quiet box that holds the label "Note to the supplier" and the text the agent drafted, which can be edited in place. Nothing is open at the start. A row stays open until its name is pressed again: were it to fold as another opens, the mark just pressed would jump. Two open rows stand 4px apart.
- On a touch screen the note's words are 16px, or an iPhone zooms the page when it is tapped.
- One button at the foot, white, never greyed out. It says what goes with the review: "Send with 2 notes", or "Send review" when there are none. "Send": one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing, or while its request is still open.
- Sent: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Review sent" in medium and "with 2 notes" in soft, and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the grid under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. The verdicts and the notes can be read there and not changed.
- On a card narrower than 420px (a phone, a side panel) there is no room for four columns, and on a touch screen there is no pointer to hover with. On the narrow card the counts become one strip across the top and each row says its own verdict at its end (a check for a pass, the word and the mark for the other three); on both, a press opens the row on four named keys, 40px tall: "Pass", "Fail", "Ask", "N/A", each led by the ring its verdict leaves on the row, in that verdict's colour (red for Fail, amber for Ask). The current key is tinted in its colour with its ring filled. Size it by the width of the card, with a container query, not by the screen.
- Keys 1 to 4 give the open rule its verdict: the one opened last, or the one the keyboard is in. The up and down arrows open the rule above or below it.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A row opens and closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320 to 440ms) and its words fade.
- The band of light slides between columns in 320ms. The label fades in with a 3px rise 40ms after its place lights and leaves at once.
- A mark that moves fades in a touch small and settles. In the counts, only the digit that changed rolls.
- Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- A press answers at once. Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.
