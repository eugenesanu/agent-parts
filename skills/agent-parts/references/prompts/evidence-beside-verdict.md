# Evidence beside verdict

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent’s verdicts on one side, the document on the other. Pick a rule and the page glides to the words it rests on.

**Use when:** An agent checks a long document against rules, and a person signs off on what it found.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/evidence-beside-verdict.json`
- The files it adds: `components/agent-parts/evidence-pane.tsx` and `evidence-pane.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/evidence-beside-verdict/

## What it does

- Lists the rules on the left, each with the agent’s verdict as a ring and the clause it rests on in small type.
- A pick glides the document to that clause and paints the exact words in the colour of the verdict, the way a highlighter goes over a line.
- Opens a note right under those words: why, and the four verdicts to change it to. You disagree where you read.
- When the agent looked for something and did not find it, a dashed edge goes round everything it read, so “not found” has a place too.
- A rule that rests on nothing in the document says so in the bar, and the pages step back.
- Every word a rule rests on keeps a faint dotted line, so the page shows where the agent read. A click on the words picks their rule.
- A bar at the foot of the pages says the page in view and walks the rules. So do the arrow keys; 1 to 4 give the verdict.
- Sent, the card folds into one row, “Review sent 2 flagged”. A press opens the rules and the pages again.
- On a narrow card the document goes, and the row opens on the clause, quoted.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "evidence beside verdict" view for an AI agent that checks a document against rules.

The usual way is a list of verdicts with a section number after each, and the document somewhere else. Nobody opens §9.1 to see if the agent read it right, so the verdicts get approved unread. Put the document beside the list and take the reader to the exact words.

- One dark card with large round corners, wide enough for two panes. On the left the rules, on the right the document on a darker sunk pane.
- The left side: what is checked in white ("Contract check"), what it is under it in grey ("Supply agreement, Halden Freight"), and a quiet grey pill, 22px tall, at the end of the title's line that counts the flags ("2 flagged", "All clear"); 6px of air under that line keeps the pill clear of the grey one. Under them one row per rule: a small ring with the verdict drawn in it (a check, an exclamation mark, a question mark, a dash), the rule's name, and the clause it rests on in faint monospace at the far end ("§9.1"). A fail is red, a question amber, the rest grey and white: the only two colours until it is sent.
- The ring is hollow while the verdict is the agent's and fills once a person has changed it.
- At the foot of the left side one lit white key, "Send review". The second click of a double click, a held Enter and any press while the review is on its way are ignored.
- Sent: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Review sent" in medium and "2 flagged" in soft, and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the rules and the pages under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. There the four verdict keys of the rule in view are one plain label, its ring and word in the verdict's colour, so nothing is left to press.
- The document: real pages, a little lighter than the pane, in a serif, with a faint running head in small capitals and a page number at the foot. Every set of words a rule rests on keeps a faint dotted underline, so the page shows where the agent read.
- A press on a rule (or on its words in the document) glides the document so those words sit near the top, and paints them in the colour of the verdict, left to right, like a highlighter: white for a pass, red for a fail, amber for a question. The document glides once, when the rule in view changes. After that a person may be reading another page, and it stays where they left it.
- Right under the clause a note opens over the text that follows: the rule's name, why in one or two grey lines ("The cap is 3 months of fees. The policy asks for 12."), and the four verdicts as keys in a row (32px, radius 10: Pass, Fail, Ask, N/A), each led by the ring its verdict leaves on the row, in that verdict's colour. The current key is tinted in its colour (white for Pass and N/A, red for Fail, amber for Ask) with its ring filled. A press changes it; the name then says "Agent said Fail" in faint type at the far end. The note is lighter than the page, with a solid edge, so it never melts into it.
- When the agent looked for something and did not find it (a notice period), the words it did find are painted, and a dashed amber edge goes round the whole section it read. The note stands under that section.
- A rule that rests on nothing in the document (Insurance: not mentioned, so it does not apply): the pages step back to 42% strength and the note stands over them, above the bar.
- A small floating bar at the foot of the pages: an up arrow, where the rule in view is ("Page 2 of 2", or "Not in the document"), a down arrow. The arrows are bare 28px buttons with their names over them under the pointer ("Previous rule", "Next rule"). They walk the rules. Up and Down on the list do the same; 1 to 4 give the rule in view its verdict.
- On a card narrower than 620px there is no room for the pages. Size it by the width of the card, with a container query, not by the screen. The pane goes, and a rule opens under its own row: the clause quoted in the serif on a dark box with its words painted, why, and the four verdicts as taller keys. A rule stays open until its row is pressed again, with 4px between two open ones: were it to fold as another opens, the row just pressed would jump.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px, then the rows fade in with a 6px rise, 36ms apart.
- The paint sweeps across the words in 560ms, a beat after the document starts to glide. The note fades in with a 4px drop.
- A row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms.
- Sent, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 1500px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the document jumps instead of gliding.
