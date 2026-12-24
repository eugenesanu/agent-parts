import { readFileSync } from 'node:fs';
import path from 'node:path';

import { colour } from './highlight';

interface Source {
  folder: string;
  files: { label: string; file: string }[];
  prompt: string;
}

const MOTION =
  'Motion: text, rows and pills fade in with a 6px slide. Nothing bounces, blurs or glows. Honour prefers-reduced-motion.';

/** The guard on the keys that act (usePress and holdOnce in the kit). It names them: every other key takes each press. */
const oncePerPress = (keys: string, waits = false) =>
  `${keys}: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing${waits ? ', or while its request is still open' : ''}.`;

/** How a card ends: folded into one row that says what was done. The same words in every prompt whose card does it. */
const foldsInto = (row: string, opens: string, end = '') =>
  `the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, ${row}, and a faint chevron ${end ? `6px after the words, with ${end} at the right end` : 'at the right end'}. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens ${opens} under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row.`;

/**
 * The colour that confirms it (`.kit-light`). `deep` is how far under the card the wave's middle lies, `climb` how far up
 * it gets, and `from` the place it lifts off.
 */
const lightOf = (when: string, { deep = 380, climb = 120, from = "the card's foot" } = {}) =>
  `${when}, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred ${deep}px under ${from}, soft for ${climb / 2}px ahead of its crest and ${climb}px behind. In 1.8s, on CSS ease-out, the crest climbs from ${climb / 2}px under that foot to ${climb}px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.`;

/**
 * The glow round one corner (`CornerGlow`), for a card an agent works in by itself, or one that waits for a single press.
 * `when` starts the sentence; `off` says what puts it out, where that is not plain.
 */
const glowOf = (when: string, off = '') =>
  `${when}, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms${off}. With reduced motion it stands still.`;

const SOURCES: Record<string, Source> = {
  'agents-in-parallel': {
    folder: 'parallel-agents',
    files: [
      { label: 'React', file: 'parallel-agents.tsx' },
      { label: 'CSS', file: 'parallel-agents.css' },
    ],
    prompt: `Build an "agents in parallel" card for an AI agent product.

A lead agent splits one job, a supplier shortlist, across four agents that run at the same time: prices, delivery times, certificates, reviews. One of them gets stuck and needs a person. The others must not wait for it, and nothing is merged until all four are back.

- One dark card, 420px wide at most, radius 20, padding 20 (14 at the foot). Head: the job in white, 15px semibold ("Supplier shortlist"), and a 24px grey pill in the corner with white words. The pill says what needs you first, then what still runs: "1 needs you", else "4 running", then "Merging", then green "Done".
- ${glowOf('While any agent runs, and while the results are merged')}
- Under the head the fork, as a drawing: a small grey point, 7px, and beside it in grey, 13px, what the lead did ("Lead agent split the brief in 4"). From under the point a trunk runs down, 1.5px, a solid dark grey. Each agent is a branch off it: the line leaves the trunk and turns a round corner (radius 8) into that agent's row.
- An agent's row is 40px: one mark, 18px, then its share of the job in white, medium weight ("Prices"), then at the right end, in grey, 13px, the step in hand ("Reading 3 price lists"). While it runs, a band of light crosses those words and the mark is a small turning arc. Back, the mark is a grey check that draws itself and the words say what it brought ("Lowest quote €18,400").
- A stuck agent: its mark becomes an amber ring with a point in it, the only amber on the card, and the row keeps no words of its own: the question under it says it. Under its row, still inside its branch, a box opens (white at 5%, radius 12, padding 12): the question in white, 13.5px ("Halden Freight's safety certificate ran out in March. Count them anyway?"), and under it two keys side by side, 36px: a quiet raised key ("Leave them out") and a white key for the agent's own pick ("Count them").
- The other agents keep running and come back while the question stands open. The trunk goes on past the open box.
- One box is open at a time. An agent that asks or fails while another box is open keeps its own closed, so nothing a person is about to press moves: at the right end of its row stands a grey key, "1 question" (a failed one keeps its reason there), with a small chevron. The pill counts it all the same. A press opens it, and it opens by itself once the one before it is answered.
- Answered: the box folds away, the mark turns into the arc again and the agent goes on ("Checking all 3"), then comes back like the others.
- An agent that fails: its mark becomes a bare red "!" (#ff8a7e), never a ×, and its words say why ("Route data timed out"). Under its row a box like the question's opens with two keys: a quiet "Skip" and a white "Retry". The pill counts it with the questions ("1 needs you") only while Skip or Retry is there to press; with no keys and nothing running it says "1 failed" in a red pill (red at 13%, words red mixed 60% with white). The join says "3 of 4 back, 1 failed". Retried, it runs again and comes back like the others. Skipped, its mark becomes a grey ring with a dash, its words say "Skipped", and the job merges without it.
- Long words: while agents run, a long name gives way first and ends in "…", down to 5em, then the step does; both keep the whole text as a hover label. Once all are back, and beside an open box, the step wraps instead: it is read to decide. An answer key never cuts its words: the keys share the row equally, a key whose words do not fit takes the room they need, and when two no longer fit side by side each takes a line of its own; words longer than the row wrap inside the key.
- What an answer leaves out is not lost. After "Leave them out", a strip opens under the card and joined to it (440ms): a shade darker than the card (#161616) and sharing its outer shape, with one grey line, 13px, "1 left out", and a small chevron at its right end. Build it as a shell with the card's corners that holds the card and, under it, the strip. Pressed, the strip opens to who is out and why ("Halden Freight" in white, "Safety certificate ran out in March" in grey under it) with a small raised key at the right, 28px: "Bring back". Brought back, the strip folds away, the job is open again and that agent checks the one it had left out ("Checking all 3").
- At the foot of the trunk the join: a hollow grey point and, in grey, how many are still out ("Waiting for 2 of 4"). With all four back the point becomes a turning arc and the words "Merging 4 results" with the band of light. Then a green check that draws itself and one white line: "Shortlist of 3 suppliers ready".
- With all four back the fork and its branches fold away (320ms, half a second after the last check, so it is seen): the card is its head and that one line. The line is now a key, as wide as the card: at its right end a faint "Summary", 12.5px, with a small chevron. A press opens the branches again, with what each agent brought, and turns the chevron over; a second press folds them away. Under the pointer "Summary" turns white and the chevron moves 1.5px the way it points.
- Keyboard: while agents are out, Tab reaches the keys of an open question or of a failed agent and, once something was left out, the strip and its key. When the key that holds the keyboard folds away or goes, the keyboard goes to the pill, unless the person has moved out of the card; a Space on the pill right after does not scroll the page. Skip and Retry are described by their agent's row ("Delivery times, Route data timed out"). The second click of a double-click, a held Enter or Space, and any press within 400ms of the last one are ignored, so a key that has just changed what it does is never pressed twice. Once merged, Tab reaches the result line, and the strip and its key when something was left out; what is folded away is never reached. Each mark also has its word for a screen reader ("Running", "Done", "Has a question", "Failed", "Skipped"). A screen reader hears the question when it is asked ("Certificates asks: ..."), a failure when it happens ("Delivery times failed: Route data timed out") and the last line when it is done, each once: another question or failure coming or going does not repeat it.
- On a card under 340px the step goes on a line under the agent's name, the two keys stand one over the other, and the result line keeps only its chevron ("Summary" stays for a screen reader). A line that wraps keeps the same 8px of air over and under it as a line that does not.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The rows follow 36ms apart.
- New words in a row, the pill and the join rise 5px and fade in (320ms). A check draws in 320ms.
- The question's box opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never stop the other agents for one question, and never merge before every agent is back.`,
  },
  'named-reviewer': {
    folder: 'named-reviewer',
    files: [
      { label: 'React', file: 'named-reviewer.tsx' },
      { label: 'CSS', file: 'named-reviewer.css' },
    ],
    prompt: `Build a "named reviewer" sign-off card for an AI agent product.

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

Never show more than one reviewer, and never offer a group to pass it to.`,
  },
  'sample-before-scale': {
    folder: 'sample-first',
    files: [
      { label: 'React', file: 'sample-first.tsx' },
      { label: 'CSS', file: 'sample-first.css' },
    ],
    prompt: `Build a "sample before scale" card for an AI agent product.

An agent is about to do one thing to many records: send 1,200 renewal reminders. A rehearsal cannot show everything, and an approval of "1,200 emails" is a blind yes. So it does five for real, stops, and shows them. A person checks the five and only then lets the rest run. If one is wrong, the rest does not run: a new sample is taken.

- One dark card, 440px wide at most, radius 20, padding 20. Head: the job in white, 15px semibold ("Renewal reminders"), one grey line under it ("To customers who renew in the next 60 days"), and a 24px grey pill in the corner with white words: "Sampling", "Waiting for you", "Running", "Stopped", then green "Done".
- ${glowOf('While it sends, the first 5 or the rest')}
- 18px under the head one figure: how many are done, large (34px, semibold, tabular digits), and beside it on the same baseline, in grey, 13px, "of 1,200 sent".
- Under it the meter, which is the picture of the idea: one small cell per sample item (12 by 8px, radius 2.5, 3px apart), then, after a slightly wider gap, one long bar for everything else (8px tall, radius 4, white at 8%). A cell turns white as its item is done, and amber if its item is marked wrong. The long bar stays empty until the rest runs.
- Under the meter a box a shade lighter than the card (white at 5%, radius 12) with one row per sample item, 38px tall, divided by hairlines inset 12px: the name in white, medium weight, then what exactly was done in grey, right-aligned ("Renews 12 Jan · €49.00"), then one mark, 18px. Where the two do not fit on one line each wraps in its share of the row: what the person checks is never cut. While an item is being done its mark is a small turning arc; done, a grey check that draws itself.
- Each row is a button while the card waits. A press marks it wrong: the check becomes an amber ring with a point in it. Another press takes that back. A small dark label over the row's end says what a press does: "Mark as wrong", then "Back to right".
- Under the list one line, 13px, in a row 36px tall. Sampling: "Sending the first 5", grey with a band of light crossing it. Waiting: "Press any that looks wrong", grey. Once one is marked: an amber strip (amber at 9%, amber words, radius 12), "1 of 5 marked wrong".
- Then two keys side by side, 40px: "Stop here", a quiet raised key, and the white key. With nothing marked it says "Run the other 1,195". With something marked, the same key says "Sample 5 more" and takes a new sample instead: the rest never runs over a sample that was marked wrong. On both, and on each row by itself, the second click of a double click, a held Enter, a press within 400ms of the key changing and any press while the app still works on the answer are ignored.
- Running: the list and the keys fold away, the line says "Sending the other 1,195" with the band of light, the figure climbs and the long bar fills at an even speed.
- Done: the meter folds away too (a bar is for a run still going), and the line becomes a green check that draws itself and "All 1,200 sent".
- Stopped: the same fold, and the line says "Stopped after the sample. 1,195 were not sent."
- Keyboard: Tab goes through the rows, then Stop here and the white key. Each row is a toggle (pressed means marked wrong) and shows its label at once. When the list and keys fold away, the keyboard goes to the pill. A screen reader hears the line each time it changes, never the climbing figure.
- On a card under 380px what was done goes on a line under the name; under 340px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). Rows follow 36ms apart.
- A check draws in 320ms. A cell changes colour over 320ms.
- The list, the keys and the meter each close on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) while their content fades in 140ms.
- New words in the pill, the line and the white key rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never let the rest run while something in the sample is marked wrong.`,
  },
  'masked-before-sending': {
    folder: 'masked-data',
    files: [
      { label: 'React', file: 'masked-data.tsx' },
      { label: 'CSS', file: 'masked-data.css' },
    ],
    prompt: `Build a "masked before sending" card for an AI agent product.

An agent is about to hand a customer's message to something outside the product: a translation service, another model. The message has a name, a card number, an email and a phone number in it. The usual way strips them silently, or not at all, and nobody sees what left. Show the exact text that will leave with each personal detail covered, and let a person let one through on purpose.

- One dark card, 440px wide at most, radius 20, padding 20. Head: where the text is going in white, 15px semibold ("Going to the translation service"), and under it in grey, 13px, "Personal details stay here".
- ${glowOf('Until it is sent')}
- Under the head a sunk box (a little darker than the card, a fine edge, radius 12, padding 12px 14px) with the text, 14px on a 26px line, in paragraphs.
- Each detail the agent found is one button inside the text, 22px tall. It holds two layers in the same cell: the real words, and a cover over them. The cover is a painted bar (#474747, a fine light edge, radius 6) with the kind of detail on it in white, 12.5px medium: "Name", "Card number", "Email", "Phone". Because both layers share one cell, the cover is exactly as wide as the words under it, and nothing in the text moves when it opens or closes. A detail wider than the box, such as a whole address, wraps onto more lines and its cover grows with it.
- First the agent looks: the text stands uncovered for a moment and the line under the box says "Looking for personal details", in grey with a band of light crossing it. Then the covers are drawn over their words from left to right, one after the other, in reading order.
- Point at a cover and a small dark label rises over it, after a short rest: "Send as it is". Press it and the cover leaves to the right: the real words show on an amber wash (amber mixed into the dark at 30%, with a fine amber edge), so what will leave is plain to see. Its label now says "Hide again", and another press draws the cover back.
- Foot: on the left one line, 13px grey, that counts: "4 details hidden". Once a detail is let through it reads "3 details hidden" and, in amber beside it, "1 sent as it is". With every detail let through: "Nothing hidden", in amber. On the right the white key, 40px tall: "Send".
- While the agent looks, the key is away but keeps its room, so the line never jumps.
- ${oncePerPress('Send', true)}
- Sent: ${foldsInto('"Sent" in medium and "with 4 hidden" in soft', 'the text as it left, headed "To the translation service"')} Its covers take no more presses.
- Keyboard: Tab goes through the details in reading order, then Send. Each shows a ring, and its label at once. A screen reader hears a detail by its kind while hidden ("Name, hidden") and by its words once let through ("Anna Keller, sent as it is"), and the count line each time it changes.
- On a card under 340px the key takes the whole row under the line.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- A cover is drawn by a clip from its left edge in 440ms on the same curve, 150ms after the one before it.
- Let through, the cover leaves to the right in 200ms (cubic-bezier(0.4, 0, 1, 1)) and the amber wash fades in under it. Hidden again, it is drawn back in 440ms.
- The count swaps with a 5px rise (320ms).
- ${lightOf('Sent')}
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.

Never show a summary of what will be sent: show the text itself, as it will leave.`,
  },
  'spend-limit': {
    folder: 'spend-limit',
    files: [
      { label: 'React', file: 'spend-limit.tsx' },
      { label: 'CSS', file: 'spend-limit.css' },
    ],
    prompt: `Build a "spend limit" card for an AI agent product.

An agent's work costs money as it goes: model calls, searches, paid data. Someone set a limit. The usual way shows a bar that fills up and a red error once the limit is passed, when the money is already gone. Stop before the step that would go over, show how far over it would land, and let the person stop, allow that one step or raise the limit.

- One dark card, 420px wide at most, radius 20, padding 20. Head: whose budget it is in white, 15px semibold ("Research agent"), the job under it in grey, 13px ("Comparing 42 suppliers"), and a 24px grey pill in the corner with white words: "Running", "Waiting for you", "Stopped", then green "Done".
- 18px under the head one figure: what was spent, large (34px, semibold, tabular digits, "€4.20"), and beside it on the same baseline, in grey, 13px, "of €5.00". Say it once: no second count anywhere.
- Under it a meter, 8px tall, radius 4, the track white at 8%. What was spent is a white fill from the left. The limit is a white mark 2px wide that stands 4px taller than the bar at both ends, with a thin gap of card colour round it.
- While nothing waits, the limit's mark stands at the bar's right end: the bar is the limit.
- When the next step would go over, the agent stops before it. The meter makes room: its scale grows to what was spent plus the step, so the mark moves left and the step is drawn past the fill as a hatched stretch (fine diagonal lines, because it is not spent yet). When it reaches past the mark, the hatching is amber.
- Under the meter one line, 13px, in a row 36px tall. Running: the step in hand in grey with a band of light crossing it ("Checking delivery terms"). Asking and over: an amber strip (amber at 9%, amber words, radius 12): "The next step costs about €1.40, €0.60 over the limit." Asking with a picked limit that covers the step: the same strip in quiet grey: "The next step costs about €1.40. It fits under €10.00." Stopped: grey, "Stopped at €4.20. Nothing more was spent." Done: a green check that draws itself and the result in white.
- While it asks, a block opens under the line. First a row with "Limit" in grey at the left and a segmented switch at the right: a sunk track with a raised thumb, one option for the limit in force and one for each higher limit on offer ("€5.00", "€10.00", "€20.00"). Picking one moves the mark on the meter and rewrites the strip at once. 12px under it two keys side by side, 40px: "Stop here", a quiet raised key, and the white key, whose words say what it will do: "Allow this step" while the limit in force is picked, "Raise to €10.00" otherwise.
- One press spends once: the second click of a double click, a held Enter and any press on either key while the app still works on the answer are ignored.
- Allowed: the block folds away, the hatched stretch goes, the run carries on and the figure climbs. If the limit was raised, "of €5.00" becomes "of €10.00" and the mark is the bar's end again. If only the step was allowed, the figure may read "€5.60 of €5.00" and the fill runs past the mark: that is the truth, show it.
- Money comes in as numbers, since the part draws the meter from them, and is written through one function the app can replace, so the app sets currency and format.
- Keyboard: Tab goes through the limits, Stop here and the white key. When the block folds away, the keyboard goes to the pill. A screen reader hears the request once, with the amounts, and never the climbing figure.
- On a card under 380px the switch takes the whole row under its label; under 340px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The fill and the limit's mark move by transform in 440ms on the same curve. The hatched stretch is cut by a clip, not scaled, so its lines keep their pitch; it fades in over 320ms and out in 140ms.
- The switch's thumb slides in 320ms. New words in the pill, the line and the white key rise 5px and fade in (320ms).
- The block opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never ask after the money is spent: the stop comes before the step that would go over.`,
  },
  'teach-a-rule': {
    folder: 'teach-rule',
    files: [
      { label: 'React', file: 'teach-rule.tsx' },
      { label: 'CSS', file: 'teach-rule.css' },
    ],
    prompt: `Build a "teach it a rule" card for an AI agent product.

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
- ${oncePerPress('"Save rule", "Not now" and the small key', true)}
- Keyboard: Tab goes field, reaches, Not now, Save rule. Enter in the field saves, but not a held one and not the Enter that picks a word (Japanese, Chinese). When the form folds away, the keyboard goes to the title; when Undo or "Make it a rule" opens it again, to the rule. A screen reader hears the outcome once: "Rule saved. Greets all customers by first name".
- On a card under 380px the small key drops under the head as a full-width key; under 340px the two keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The line through the old wording is drawn left to right (440ms, after 320ms), and the new wording rises in after it.
- The switch's thumb slides under the picked reach in 320ms; the reach line swaps with a 5px rise.
- The form closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) while its content fades in 140ms. Opening takes 440ms.
- The check draws in 320ms. New words in the head rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never save a rule the person has not read in words, and never start on the widest reach.`,
  },
  'take-the-wheel': {
    folder: 'take-wheel',
    files: [
      { label: 'React', file: 'take-wheel.tsx' },
      { label: 'CSS', file: 'take-wheel.css' },
    ],
    prompt: `Build a "take the wheel" card for an AI agent product.

An agent uses a browser for someone: it books a courier, fills in a form, clicks through a site. The person can watch, and some steps are not the agent's to take: a password, a payment, a choice only they can make. The usual way shows a live screen and a small pause icon, and a click on the screen fights the agent's pointer. Give the screen one owner at a time, and one key that passes it over and back.

- One dark card, 440px wide at most, radius 20, padding 20. Head: what the agent is doing in white, 15px semibold ("Booking a courier"), and a 24px pill in the corner: "Agent driving", "Needs you", "You’re driving", then green "Done". The pill is grey with white words in every state but the last.
- ${glowOf('While the agent drives', ', also when it needs the person')}
- Under the head a sunk box (radius 12, a little darker than the card, a fine edge). On top a 30px line with a small globe icon and the page's address in grey monospace, 12px ("parcelhop.example/book"); a long address wraps, never cut, so a person sees whose page it is before they type a password. Under it the screen, inset 4px, radius 8, 16 to 10. The screen is a slot: a picture, a video or the live page goes in it.
- The agent's pointer lies over the screen: a dark arrow with a white rim, its tip on the spot, and a small dark tag tucked under it with the word "Agent" (20px tall, radius 8 but 3 at the corner nearest the tip, 12px white words). Its place comes in as shares of the screen's width and height, so it holds at any size. Near the right edge the tag stands at the pointer's other side. Each click draws one small ring at the tip that grows and fades.
- While the agent drives, the screen takes no clicks and no keys (inert): a stray press never fights the pointer.
- Under the screen one line, 13px, in a row 36px tall, or as tall as the longest thing it may say (two lines on a phone): that room is held from the start, so the key under it stays put when the agent stops and asks. Agent driving: the step in hand in grey with a band of light crossing it ("Typing the delivery address"). Needs you: the row becomes an amber strip (amber at 9%, amber words, radius 12) that says why it stopped: "Stopped at the sign-in. It never types your password." You drive: grey, "The agent waits. Nothing moves until you hand back." Done: a green check that draws itself and the result in white ("Pickup booked for Friday 6 Dec").
- Under the line one full-width key, 40px, radius 12, always in the same place. While the agent drives it is a quiet raised key, "Take over". When the agent stops and needs the person it turns white, still "Take over". Once taken it stays white and says "Hand back". It is one key whose words and colour change, never two keys swapping. The second click of a double click, a held Enter and a press within 400ms of the key turning are ignored, so one press never takes the wheel and hands it straight back.
- Take over: the agent's pointer fades out, a ring (2px, white at 50%, 4px outside the sunk box) fades in round the screen, and the page takes clicks and typing.
- Hand back: the ring goes, the pointer comes back where it left, the line says "Picking up where you left it", and the agent reads the page as it now stands. If the step it stopped at is still open, it stops there again.
- Done: the key folds away and the card ends on the result line.
- Keyboard: the key is reached with Tab and keeps the keyboard when its words change. While the person drives, Tab goes into the page. When the key folds away, the keyboard goes to the pill. A screen reader hears each change once: "The agent stopped and needs you. Stopped at the sign-in…", "You are driving. The agent waits until you hand back."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The pointer glides to each spot in 720ms on the same curve, by transform only. A click ring grows from 0.4 to 1.7 and fades in 440ms.
- The pointer leaves in 140ms and returns in 320ms. The ring round the screen is a layer that only fades.
- New words in the pill, the line and the key rise 5px and fade in (320ms). The key's colour changes over 320ms.
- The key's room closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320ms) after its words have faded.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never let the agent's pointer and the person's work the same screen at the same time.`,
  },
  'critical-alert': {
    folder: 'critical-alert',
    files: [
      { label: 'React', file: 'critical-alert.tsx' },
      { label: 'CSS', file: 'critical-alert.css' },
    ],
    prompt: `Build a "critical alert" card for an AI agent product.

An agent finds something that cannot wait for the next review: a payment about to leave for an account that changed this morning. It holds the payment and needs a person now. The card says what was held and why, pages the next person if nobody answers, and makes the way out that cannot be taken back a key you hold down.

- One dark card, 420px wide at most, every line of words starting at the same left edge. Keep it bare: an alert is read in seconds.
- Head: the title in white ("Payment held") and under it, in grey, the size of it ("€18,460.00 to Okapi Print"); in the top right corner, 12px clear of the words and level with their middle, a round red mark (#ff8a7e, 36px) with a dark "!" on it. The title says what the agent already did, so nobody decides in a rush.
- Under the head, two or three short facts in white, the strongest first ("Bank details changed today", "New account name: OK Print Trading", "First payment to this account"). They start at the title's left edge. No bullets, no box round them and nothing else: no status pill, no paragraph.
- Then one row that says who is next: in grey "I page Dana Whitlock in 0:24", the time in white with tabular digits, and 10px under it a fine line, 2px with round ends, white at 12%, whose white fill drains toward the left as the time runs. The clock never stops for a pointer resting on the card: reading an alert is not answering it. When it runs out the line fades out but keeps its room, so the key under it never moves, and the row reads "Paged Dana Whitlock at 15:13", led by a 16px amber bell that sits in the line of words.
- At the foot one full-width white key: "I’m on it".
- Until someone has it the card has a fine red edge, a little red light behind the mark in its corner, and a ring that leaves the mark and fades every two seconds. When someone takes it all three go, and only the mark stays red.
- "I’m on it": the clock row stays and reads, in grey, "You have it. Paging stopped.", its line faded out, so nothing moves, and the key gives its place to the two ways out, side by side. The one that can be taken back is a white key, one press ("Cancel the payment"). The one that cannot is a dark key with red words ("Hold to release"): it is held down for 1.2 seconds while a red fill with a bright front line crosses it from the left. Let go early and the fill drains back, and the key says "Press and hold" for a moment. A slip of the finger never fires it. If the release fails, the fill drains and the key can be held again.
- ${oncePerPress('The white keys')} "Cancel the payment" lands where "I’m on it" was, so the end of a double click must never reach it.
- When someone else takes it there are no keys: one line says "Dana Whitlock took it at 15:14".
- Decided: the mark turns into a green check on a soft green disc, the title changes ("Payment cancelled" or "Payment released"), the facts, the clock row and the keys fold away, and one grey line says who decided and when ("Decided by you at 15:14"). The card is three lines tall and quiet.
- Keyboard: Space or Enter holds the key the same way, and letting go early drains it. A screen reader cannot hold a key, so there the first press arms it ("Press again to confirm") and the second confirms. The alert is read out once when it is raised and once each time it changes hands; the ticking clock is never read out.
- On a narrow card each key is as wide as its words need. Narrower still, the two stand one over the other.

Motion, the part that matters here:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The facts, the clock row and the key follow 36 to 78ms apart, all in place within three quarters of a second: an alert is not slow.
- The ring round the mark only scales and fades (2s, from 1 to 1.9, gone by 70%). The red edge and the light are one layer that only fades (600ms). Nothing with a shadow or a filter moves.
- The line's fill is a transform that moves at an even speed. The held key's fill is a transform, linear over the hold; draining takes 320ms.
- Each block that comes or goes first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms. The two sets of keys swap in the same place: the old one leaves upward as the new one rises.
- The check draws itself in 440ms. A press answers at once: a key gives 3%. Nothing bounces or runs past its place.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once, but the key is still held for its full time.`,
  },
  'read-a-receipt': {
    folder: 'receipt-read',
    files: [
      { label: 'React', file: 'receipt-read.tsx' },
      { label: 'CSS', file: 'receipt-read.css' },
    ],
    prompt: `Build "read a receipt" for an AI agent product: a person drops a photo of a receipt on an expense form, the agent squares the photo, reads it and fills the form, and the person checks it before the expense is added.

The usual way is a form that fills itself from a photo and gives the photo back as a thumbnail. Nobody can tell which value came from which line, the print on a receipt is small and often faded, and what the receipt never says (who the lunch was with) gets guessed or left out without a word. Keep the photo beside the form, light the words each value was read from, give a lens to read them, and leave what the print left unclear, or the receipt does not have, for the person.

- One dark card with large round corners, up to 820px wide. At the top what the form is in white ("New expense"), what it is for under it in grey ("To claim it back"), and in the corner a quiet grey pill once there is a photo: "Reading" with a soft band of light crossing it while the agent reads, then the photo's name with a small receipt icon ("IMG_2184.jpg").
- ${glowOf('While the agent reads, and again once no field waits for the person and only the last key is left')}
- Under the head two panes side by side: the photo on the left, a little narrower, in a darker sunk pane with a faint light from above, like a desk under a lamp, its left edge in line with the title above it and the line under it; the form on the right, on the card itself. Under both, a foot with one line on the left and the main key on the right.
- Before there is a photo, the left pane is the place to drop one: a dashed edge with round corners inset from the pane, a receipt icon, "Drop a photo of the receipt" in white, one grey line under it ("Or take one with your phone. The agent fills the expense from it."), and a small raised key, "Choose a photo". A photo dropped anywhere on the card counts, not only on that box. While a photo is held over the card, the edge turns solid and brighter, the icon lifts 3px, and the words swap to "Drop it to fill the expense". The form can still be filled by hand.
- Once dropped, the photo stands in the pane as large as the pane lets it, at its own shape, with a soft shadow under the paper. It arrives as it was taken: turned a few degrees and a little smaller. Four white corners close in on the paper's edges, then the photo turns straight and grows to its place, the corners riding with it, and the corners go.
- A value says where it was read as a box on the photo, in fractions of the photo's width and height (x, y, width, height), the way OCR services return them, so it holds at any size. A value the agent worked out from several lines (the category, from what was bought) points at the block they stand in.
- The form: a label in grey over each field, a mark at the right of the label, and a 36px box a little darker than the card with a fine edge. Short fields share a row two by two (Merchant and Category, Total and VAT), long ones take the whole row (Date, What it was for).
- First the agent scans. A fine dark line sweeps down the paper from the top to the foot, smoothly, with a soft wash trailing above it, and starts again from the top for as long as the agent has no values yet. Meanwhile every empty field holds a short grey bar with a light crossing it: a value is on its way. A person can still type in any field.
- Then the values come, usually all at once. The part lands them one after the other, 130ms apart, in the order their words stand on the receipt, not the order of the form: each is typed in, one letter after another, with a thin caret, and at that moment its words on the photo get four small corners and a light wash, the way a camera locks onto what it sees. A field's bar stays until its own turn. When the agent is done the corners settle, and a field the receipt does not have says so.
- Keep it light to draw, because the photo moves: no filter on the photo (a plain shadow under it, paper grain as a small picture laid edge to edge, never a noise filter), and move things with transforms. The scan line is a sheet the size of the photo that slides down; the lens draws the photo once at its largest and scales it; the dark round lit words is a sheet over the photo with an opening cut in it (clip-path), on a layer of its own.
- After the read every value keeps a dotted line under its words, dark, or amber for a value to check, so the photo shows where the agent read. Point at a field and the photo goes dark round its words, with a fine edge round them, white, or amber for a value to check. Over the photo, above the words or under them when there is no room, a lens shows the same words larger (up to 2.4 times, as wide as the pane allows), with a little of what stands at either side, on a light paper ground with a soft ring. Point at words on the photo and their field lights up; a press on them puts the keyboard in their field. The opening and the lens glide from one field to the next.
- Each field has one of four marks beside its label, so its state is not told by colour alone: a ring for a value read from the receipt, an amber ring with a point in it for a value to check, a dashed ring for one the receipt does not have (drawn with six even dashes, never a dashed border, which breaks up at this size), a filled dot for one a person typed or checked. But for the glow, amber is the only colour on the card until it is added.
- A value to check has an amber edge, and under it, in grey, why, which opens once the value is all typed. A reading the print left unclear says so and offers each reading as a small raised key: "The print is faded here. It could be the 28th or the 23rd." with "28 Nov 2026" and "23 Nov 2026". A press puts that reading in the field and checks it. A guess says what it is based on, with one key, a check and "Looks right": "Not printed on it. Guessed from what was bought." Once checked, the reason and its keys give way to one faint line in the same room, "Checked by you", and the mark becomes a filled dot. The room closes only once the expense is added, so no field under it moves. That dot is a key: its name, "Back to check", shows over it, and a press puts the check back.
- A field the receipt does not have stays empty, with a dashed edge and one faint line under it that says what to add: "Not on the receipt. Who was it with, and why?" Typing in any field makes it the person's: a filled dot, and the line under it, if it had one, says "Filled by you" in its place.
- The foot: on the left, once the photo is read, one faint line: "Point at a field to see it on the receipt". On the right a lit white key that counts what still needs the person: "See the 3 left". Each press puts the keyboard in the next field that needs them, in the order of the form. When nothing is left it says what the form does ("Add expense") and sends. It is never disabled. It sends once: it takes no second click, no held Enter, and no press in the 400ms after its words change. While the agent reads it is away and takes no press, but keeps its room.
- Added: ${foldsInto('"Expense added" in medium and the total in soft ("€37.80")', 'the photo and the fields')} The fields take no more typing.
- Quiet text is still text: the faintest type on the card stands at 4.5 to 1 against what it is on. Every key shows a ring when the keyboard is on it.
- On a card narrower than 620px, size it by the width of the card with a container query, not by the screen: the photo stands over the form in a pane 340px tall, and under 460px every field takes a whole row. Fields use 16px type there and on any touch screen, so a phone does not zoom in.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px. The photo lands with a 14px rise in 560ms. The four corners fly in from 12px outside, 50ms apart, in 440ms. The photo turns straight and grows on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 820ms), and the corners fade 600ms after.
- The scan line takes 1.7s from the top to the foot on an ease-in-out curve, fades, and starts again 2s after it began. The light crosses a waiting bar every 1.5s. Each value is typed in a little over half a second at most. The four corners on its words close in from 1.3 times their size in 440ms.
- The dark round lit words fades in 200ms; the opening and the lens glide to the next field in 440ms, and the lens comes in with a 5px rise.
- A reason opens on the drawer curve (440ms). Answered, its words fade in 140ms, then the line in their place comes in over 320ms.
- ${lightOf('Added', { deep: 1500 })}
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once: the photo turns straight in one step and nothing glides.`,
  },
  'fill-from-a-file': {
    folder: 'form-fill',
    files: [
      { label: 'React', file: 'form-fill.tsx' },
      { label: 'CSS', file: 'form-fill.css' },
    ],
    prompt: `Build "fill from a file" for an AI agent product: a person drops a document on a form (an invoice on a new supplier form), the agent fills the form from it, and the person checks it before it is sent.

The usual way is a button that fills every field at once and leaves a form that looks finished. Nobody can tell which values the agent read, which it guessed and which it never found, so the person either trusts all of it or checks all of it against the file by hand. Keep the file beside the form, tie every value to its words, and leave what the agent was unsure of, or could not find, for the person.

- One dark card with large round corners, up to 820px wide. At the top what the form is in white ("New supplier"), what it is for under it in grey ("Bank and tax details, to pay them"), and in the corner a quiet grey pill once there is a file: "Reading" with a soft band of light crossing it while the agent reads, then the file's name with a small file icon ("Invoice OK-1182.pdf").
- ${glowOf('While the agent reads, and again once no field waits for the person and only the last key is left')}
- Under the head two panes side by side: the file on the left, a little wider, in a darker sunk pane, its left edge in line with the title above it and the line under it; the form on the right, on the card itself. Under both, a foot with one line on the left and the main key on the right.
- Before there is a file, the left pane is the place to drop one: a dashed edge with round corners inset from the pane, a filled file icon, "Drop their invoice here" in white, one grey line under it ("PDF, PNG or JPG. The agent fills the form from it."), and a small raised key, "Choose a file". A file dropped anywhere on the card counts, not only on that box. While a file is held over the card, the edge turns solid and brighter, the icon lifts 3px, and the words swap to "Drop it to fill the form". The form can still be filled by hand.
- Once dropped, the file stands in the pane as real pages, a little lighter than the pane, with real text that can be selected: your own markup, or the text layer of a PDF renderer. A value says where it came from by quoting its words ("page 1, 'Okapi Print Ltd'"), and the part finds them. Never store pixel positions.
- The form: a label in grey over each field, a mark at the right of the label, and a 36px box a little darker than the card with a fine edge. Short fields share a row two by two (VAT number and Payment terms), long ones take the whole row (Address, IBAN).
- While the agent reads, a fine white line goes down the page, under the last words it took a value from, with a faint wash of light above it. Each value lands in its field as the line passes its words: it is typed in, one letter after another, with a thin caret, and its words on the page are painted at the same moment, left to right like a highlighter. Fields fill in the order their words stand on the page, not the order of the form. When the agent is done the line runs to the foot of the page and fades.
- After the read every value keeps a dotted line under its words on the page, so the page shows where the agent read. Point at a field and its words are painted: a solid dark grey, the words on it white, at 7 to 1 or more, with a fine edge at 3 to 1 against the page. Point at words on the page and their field lights up. A press on the words puts the keyboard in their field. If the words are out of view, the page glides to them.
- Each field has one of four marks beside its label, so its state is not told by colour alone: a ring for a value read from the file, an amber ring with a point in it for a value to check, a dashed ring for one the file does not have, a filled dot for one a person typed or checked. But for the glow, amber is the only colour on the card until it is added.
- A value to check has an amber edge, and under it, in grey, why ("Not the company's full name. Confirm it with them before the first payment."), with a small raised key at its right: a check and "Looks right". Its words on the page get amber paint. A press swaps the reason and its key for one faint line in the same room, "Checked by you", and the mark becomes a filled dot. The room closes only once the form is sent, so no field under it moves. That dot is a key: its name, "Back to check", shows over it, and a press puts the check back.
- A field the file does not have stays empty, with a dashed edge and one faint line under it: "Not in the file. Add it yourself." Typing in any field makes it the person's: a filled dot, and the line under it, if it had one, says "Filled by you" in its place.
- The foot: on the left, once the file is read, one faint line: "Point at a field to see where it came from". On the right a lit white key that counts what still needs the person: "See the 2 left". Each press puts the keyboard in the next field that needs them, in the order of the form. When nothing is left it says what the form does ("Add supplier") and sends. It is never disabled. It sends once: it takes no second click, no held Enter, and no press in the 400ms after its words change. While the app answers, a small spinner stands in place of its words and nothing on the form changes. If that fails the form is as it was, to be sent again. While the agent reads it is away and takes no press, but keeps its room.
- Added, once the app has answered: ${foldsInto('"Supplier added" in medium and its name in soft ("Okapi Print Studio Ltd")', 'the file and the form')} The fields take no more typing.
- Quiet text is still text: the faintest type on the card stands at 4.5 to 1 against what it is on. Every key shows a ring when the keyboard is on it.
- On a card narrower than 620px, size it by the width of the card with a container query, not by the screen: the file stands over the form as a strip 232px tall that scrolls, and under 460px every field takes a whole row. Fields use 16px type there and on any touch screen, so a phone does not zoom in.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px. The page fades in with a 6px rise as the file lands.
- The line glides to the next words in 620ms. Each value is typed in a little over half a second at most. The paint sweeps across its words in 480ms, the next line of the same words 110ms after.
- A reason opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms). Answered, its words fade in 140ms, then the line in their place comes in over 320ms.
- ${lightOf('Added', { deep: 1500 })}
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the page jumps instead of gliding.`,
  },
  'show-the-math': {
    folder: 'show-the-math',
    files: [
      { label: 'React', file: 'show-the-math.tsx' },
      { label: 'CSS', file: 'show-the-math.css' },
    ],
    prompt: `Build a "show the math" card for an AI agent product: a figure the agent worked out (what we owe a supplier for November), with the working under it.

The usual way is one number in the chat, or a number with a long paragraph of reasons. Nobody can check it, and the mistake is often a rule the agent left out, which no answer mentions. Show every line that adds up to the figure, and keep what was ruled out one press away.

- One dark card with large round corners. At the top what the figure is in white ("Owed to Halden Freight") and one grey line under it ("November · invoice HF-1182").
- Under them the figure, big (32px, semibold, tabular numbers): "€11,336.40". It is the only big thing on the card. When it changes, only the digits that change roll.
- Then the working: one line per thing counted. A line is two lines of text: what it is in white with what it adds at the far end ("Fuel surcharge" … "€806.40"), and under them in grey how it was worked out ("8% of €10,080.00") with the rule it comes from in faint monospace after it ("§4.3"). No table borders, no sum line: the figure above is the sum.
- A line is a button. A small chevron after its name points down, is always there, and turns over while it is open. It opens to a darker box with no border: the rule, quoted word for word in the card's own type, with its number in small monospace before it. Under the quote one small raised grey key at the right: "Leave it out".
- At the foot, "Ruled out 3" in grey with a chevron that points down, is always there, and turns over when open. It opens the lines the agent left out, the same lines stepped back to grey, each with why in place of the working ("For a delivery over 2 hours late. The tracking shows none.") and what it would add, in faint type ("−€240.00"). One opens to its rule, what it would be ("1 delivery × −€240.00") and "Count it".
- A line that moves folds out of one list and into the other, in the same order, and the figure rolls to the new sum. The count of ruled-out lines rolls too.
- ${oncePerPress('"Leave it out", "Count it" and "Reset"')}
- Once a person has changed the working, one faint line under the figure says what the agent's figure was ("Agent said €11,336.40") with "Reset" after it as a small raised key (28px, radius 8) with an undo icon. Moved lines say so after their rule: "Added by you", "Left out by you".
- On a card narrower than 380px the figure gives up a little size. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px, then the figure and the lines fade in with a 6px rise, 36ms apart.
- Lines open, fold away and fold in on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms; 320ms when closing).
- A rolling digit comes in from below when it rises and from above when it falls, in 320ms, and the old one leaves in 140ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'review-coverage': {
    folder: 'review-coverage',
    files: [
      { label: 'React', file: 'review-coverage.tsx' },
      { label: 'CSS', file: 'review-coverage.css' },
    ],
    prompt: `Build a "review coverage" card for an AI agent product: a batch of small actions the agent prepared (28 supplier invoices matched to orders), approved by a person in one press.

The usual way is a long list and an "Approve all" button. Nobody opens 28 invoices, so the approval says nothing about what was looked at. Show what the person actually opened, make them look at the risky ones, and give them a cheap spot check instead of a full read.

- One dark card with large round corners. At the top what the batch is in white ("Supplier invoices") and one grey line under it ("November · €43,935.70, matched to orders by the agent").
- Under them one slim bar, 8px tall, cut into one cell per item with a 3px gap. The bar is a reading, not a control: nothing in it is raised. A cell nobody opened is a faint track. Opened, it fills from the left in flat soft white. Flagged by the agent and still waiting for a call, it is amber; held back, red. Under the pointer a cell grows 3px up and down and lights while the others dim, and names its item in a small near-black label with a solid edge. A flagged item adds why in a few words under its name, in amber ("€40.00 over the order"). Near either end of the bar the label grows inward, so it stays on the card. A press opens that row.
- One grey line under the bar: "You opened 4 of 28". Only the digit that changes rolls.
- Then the list, about seven rows tall, scrolling inside the card with no scrollbar and a soft fade at its foot. The fade is there only while more rows wait below: at the end of the list it goes in 200ms, so the last row is never dimmed. A row is a small dot in the same state as its cell, the supplier's name, and the amount in grey at the far end. A small chevron after the name points down, is always there, and turns over while the row is open.
- A row opens to a darker box with no border: what the agent was unsure of in amber, if anything ("The invoice is €40.00 over the order."), then labels and values in two columns (Order, Received, Match), and at the right a small switch on a sunk track, "Pay" and "Hold", with a raised piece under the call in force. A flagged item has no call yet, so no piece is raised. Held, the piece is tinted red, the row's dot and cell turn red and its amount is struck through. Opening a row is what counts as seen. A row that opens near the foot brings the list down with it as it grows, so its whole box ends up in view, clear of the fade, without a scroll by hand.
- Two keys at the foot. A raised grey one, "Check 3 at random", opens three rows nobody has opened yet and marks each "At random" in faint type after the name. A lit white one says what it will do: "See the 2 flagged" while a flagged item has no call (a press opens them and glides the list to the first), then "Pay 27" once each has one. Never disabled: the words change instead. When nothing is left to spot check, the grey key gives its room to the white one. On both, the second click of a double click and a held Enter are ignored. While the payment is on its way, a spinner stands in the white key's place and the Pay and Hold switches wait.
- Paid: the list fades, the card eases to a shorter height and shows a green check in an 80px circle, "27 invoices paid", and one grey line that keeps the coverage with the decision: "1 held back. You opened 9 of 28, 3 of them at random."
- On a card narrower than 380px the keys stand one over the other; under 440px the switch goes under the facts. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px, then the bar, the line and the rows fade in with a 6px rise, the rows 36ms apart.
- A cell fills from the left in 440ms. Rows open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and close in 320ms; the list glides to the first row a key opened.
- The words of the white key swap: the old ones leave upward as the new ones rise in.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'evidence-beside-verdict': {
    folder: 'evidence-pane',
    files: [
      { label: 'React', file: 'evidence-pane.tsx' },
      { label: 'CSS', file: 'evidence-pane.css' },
    ],
    prompt: `Build an "evidence beside verdict" view for an AI agent that checks a document against rules.

The usual way is a list of verdicts with a section number after each, and the document somewhere else. Nobody opens §9.1 to see if the agent read it right, so the verdicts get approved unread. Put the document beside the list and take the reader to the exact words.

- One dark card with large round corners, wide enough for two panes. On the left the rules, on the right the document on a darker sunk pane.
- The left side: what is checked in white ("Contract check"), what it is under it in grey ("Supply agreement, Halden Freight"), and a quiet grey pill, 22px tall, at the end of the title's line that counts the flags ("2 flagged", "All clear"); 6px of air under that line keeps the pill clear of the grey one. Under them one row per rule: a small ring with the verdict drawn in it (a check, an exclamation mark, a question mark, a dash), the rule's name, and the clause it rests on in faint monospace at the far end ("§9.1"). A fail is red, a question amber, the rest grey and white: the only two colours until it is sent.
- The ring is hollow while the verdict is the agent's and fills once a person has changed it.
- At the foot of the left side one lit white key, "Send review". The second click of a double click, a held Enter and any press while the review is on its way are ignored.
- Sent: ${foldsInto('"Review sent" in medium and "2 flagged" in soft', 'the rules and the pages')} There the four verdict keys of the rule in view are one plain label, its ring and word in the verdict's colour, so nothing is left to press.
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
- ${lightOf('Sent', { deep: 1500 })}
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the document jumps instead of gliding.`,
  },
  'document-annotations': {
    folder: 'doc-notes',
    files: [
      { label: 'React', file: 'doc-notes.tsx' },
      { label: 'CSS', file: 'doc-notes.css' },
    ],
    prompt: `Build "document annotations" for an AI agent product: the agent reads a document and leaves its notes on the page, and a person adds notes and questions the same way.

The usual way is a chat beside the document: the agent writes "clause 4.1 is unusual" and the person scrolls to find it, then types "what about the bit on subletting?" and the agent guesses which bit. Put both sides on the page instead. A note stands next to the words it is about, and a question is asked by selecting the words.

- One dark card with large round corners, up to 820px wide. At the top what this is in white ("Lease check"), what it is about under it in grey ("Unit 3, 14 Calder Street"), and a quiet grey pill in the corner: "Reading" with a soft band of light crossing it while the agent reads, then the count ("4 notes").
- Under the head a darker sunk pane, 480px tall, that scrolls. On its left the document: real pages, a little lighter than the pane, in a serif, with a faint running head and, at the foot, a page number, both in tiny monospace capitals. On its right a margin, a bit more than a third of the width. Pages and margin scroll as one sheet.
- The pages hold real text that can be selected: your own markup, or the text layer of a PDF renderer. A note says where it is by quoting its words ("page 2, 'including the roof, the structure and the outside walls'"), and the part finds them. Never store pixel positions.
- While the agent reads, a thin line grows down the left edge of the pane, with a small white tick at its end, level with the line it is on. Never dim what it has not reached: those words stay at full strength, so they can still be read.
- A note lands as the agent passes its words. The words are painted like a highlighter goes over a line, left to right, one line after the other: a solid dark grey for a plain note, a solid dark amber for one to read first, and the words on the paint turn white. Keep the paint dark: white words on it stand at 7 to 1 or more, never on a mid grey. Each mark has a fine edge at 3 to 1 against the page, so it is not told by its tint alone. Amber is the only colour on the card.
- In the margin the note stands level with its words. At rest it is one quiet line: a small mark and a title ("You pay for the roof"). The mark is a ring for the agent, a filled dot for a person, and an amber ring with a point in the middle for the note to read first, so it is not told by colour alone.
- A press on a note, or on its words in the document, opens it: a card lighter than the pane, with a solid edge, that holds the title, why in one or two grey lines ("Tenants usually repair the inside only. Ask to take the roof, the structure and the outside walls out."), who wrote it in small faint type ("Agent"), and right after it a bare bin button to remove it: never at the far end, where the send key of a note just saved stood a moment ago. One note is open at a time. The open note stays level with its words, the ones above it give way upward and the rest downward. The document glides so the words and the note are both in view.
- Under the pointer a note and its words light each other up: the row gets a faint tint, the paint gets a little lighter and its edge brighter.
- Select any words in the document and a small floating bar opens over them with two keys: a pencil and "Add note", a question mark in a bubble and "Ask". The selection stays painted. If there is no room above the words, the bar opens under them.
- The same without a pointer: the pages take the keyboard, with a ring round them. Up and Down pick one paragraph after the other, Enter goes to the two keys, and the line under the pane says so while the keyboard is there. The keyboard is never left nowhere: after a save it is on the new note, after a cancel back on the pages, after a remove on Undo.
- A press on either key opens a small composer in the margin, level with the words, not in a box over the page: a faint label ("New note", or "Ask about these words"), a bare x to cancel, a field that grows with the text, and a round send key that turns white once there is something to send. Return sends, Shift and Return makes a new line. A Return that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari), nor does one held down. Words picked while a note is half written take the composer over to them with its text, so nothing typed is lost. The send key is never disabled: pressed empty, the press goes to the field.
- A saved note is a person's: a filled dot, their words as the title, "You" under it. Its words get the plain paint.
- A question stays where it was asked. While the agent works, "Reading it again" stands under it with the band of light. Then the answer is typed out there, one letter after another, in grey ("No. It bans sharing any part of the unit. Ask for subletting with the landlord's consent."). Under it: "You asked".
- Under the pane, outside it, so it covers no line of the document: on the left one faint line until a person has added a note ("Select words to add a note or ask"), on the right an up arrow, the page in view ("Page 2 of 2"), a down arrow. The arrows are bare 28px buttons with their names over them under the pointer ("Previous note", "Next note"). They walk the notes in the order they stand on the pages. Up and Down in the margin do the same.
- Removing a note takes it away at once, paint and all. For six seconds the arrows give way to "Note removed" and a small raised key, "Undo", which puts it back where it was, open. The six seconds wait while the pointer is on it.
- ${oncePerPress('Save, Ask, remove and "Undo"')}
- Escape steps back one thing at a time: the picked words, then the composer, then the open note. It also puts away the name shown over a small key.
- Quiet text is still text: the faintest type on the card stands at 4.5 to 1 against what it is on. Every key shows a ring when the keyboard is on it, and the composer gets a brighter edge while its field has the keyboard.
- On a card narrower than 620px there is no room for a margin. Size it by the width of the card, with a container query, not by the screen. The page takes the whole width, and the open note, or the composer, stands over the foot of the pages as a sheet.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px. A note fades in with a 6px rise as its paint starts.
- The paint sweeps across each line in 520ms, the next line 130ms after the one before.
- A note opens, and the notes round it move, on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms).
- The bar over picked words opens from the words, from 95% of its size, in 150ms.
- The reading line glides from one place to the next at a steady pace, never back up the page.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the document jumps instead of gliding.`,
  },
  'run-timeline': {
    folder: 'run-timeline',
    files: [
      { label: 'React', file: 'run-timeline.tsx' },
      { label: 'CSS', file: 'run-timeline.css' },
    ],
    prompt: `Build a "run timeline" for an AI agent product: one run laid out along time.

The usual way is a log: four hundred lines with timestamps, where nobody can see that half the run was spent waiting for a person. Draw the run instead, so "what took so long?" is answered at a glance.

- One dark card with large round corners. At the top what the run was for in white ("Refunds for 14 late orders") and a quiet grey pill in the corner (24px tall, radius 8): "Running" and "Waiting for approval" in white on grey. A run ends one of three ways: "Done" in green on a green tint, "Failed" in light red on a red tint, or "Stopped" (a person stopped it) in white on grey. The pill keeps the room of its longest word, so the title never rewraps when the word changes; a word longer than 60% of the card ends in "…" with the whole word as its hover label.
- Under the title one grey line that says where the time went: all of it ("4 min 12 s", and "1 min 32 s so far" while it runs), then a small striped amber swatch, the same pattern as the waiting bar, with "Waiting for a person": the key to the chart. When the run waited more than once the key carries the total ("3 min 40 s waiting for a person"); with one wait the row already says how long. The key holds its place, unseen, before any waiting.
- Then an axis: small faint marks at round moments ("0", "1 min", "2 min" … "5 min"), five gaps at most. Pick the step from 5 s, 10 s, 15 s, 30 s, 1 min, 2 min, 5 min and up, and end the axis on a round mark. Give it a length the run is expected to take, so it does not stretch every few seconds. Every time on the card, marks included, is written one way ("30 s", "1 min 30 s", "1 h"), through one function the app can replace. Where two marks would come within 8px of each other, show every other one, counted back from the end, or fewer.
- Under the axis one row per step. A row is two lines: the step's name in white with how long it took at the far end in grey ("18 s", "2 min 10 s"), and under them a slim lane, 6px tall, as long as the whole run, in a faint grey. The part of the lane where the step ran is lit.
- The agent at work is a near white bar. Waiting for a person is striped amber with a fine amber outline: the one accent on the card. A try that failed is a short red bar, and the retry stands right after it on the same lane, 2px apart: its start gives way, its end stays on its moment.
- A step that has not started has a faint name, an empty lane and no time. When a run fails or is stopped, what it never reached keeps that look.
- A name too long for its row ends in "…", with the whole name as its hover label; the time keeps its room.
- While it runs: the step in hand grows with the clock. A working bar is a little dimmer, a waiting bar lets its stripes drift. A fine tick on every lane marks now, so the ticks line up into a column without running through the names. It leaves once the run is over.
- Under the pointer the same kind of tick follows on every lane, and a small chip on the axis reads the moment it stands on ("2 min 30 s"), leaning so it stays inside the card at both ends. The marks dim while it reads.
- A row with something to show is a button; a row with nothing to show is plain text, with no Tab stop. Once its step is over a button row shows a small chevron after the time that points down and turns over when open, and it opens to a quiet grey box with no border under the lane: what happened, in a sentence or two ("The payment provider timed out on the first try. The second try sent all 14."), and the tool's name and number of tries in small faint type ("refunds.create · 2 tries"). Opening one never shuts another, so the row just pressed never jumps.
- Keyboard: the button rows are in reading order, each with a 2px ring at 50% white, inset 2px. Enter or Space opens and closes. A second click of a double-click, a held key and any press within 400ms of the last one that opened or closed a row, on whichever row, are ignored, so a row never flickers shut.
- Screen reader: the pill is the status line and says each change once ("Waiting for approval", "Failed"). Each row also says in hidden words what its lane shows in colour: "Done", "In progress", "Waiting for a person", "Waited for a person", "Failed once, then done", "Failed 2 times", "Stopped", "Not started". The axis and the lanes are hidden from it.
- Width: the card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.
- Narrow: the card is measured by its own width. Under 360px of room inside it the key under the title takes its own line from the start, so the rows never move while the run goes on.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 8px, then the rows fade in with a 5px rise, 36ms apart.
- When the axis gets a new end, the bars and the marks glide to their new places in 500ms.
- A row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and nothing drifts.

Never let the rows move while the run goes on: a changing pill, a growing time or the arrival of the waiting key must not rewrap anything above them.`,
  },
  'chart-answer': {
    folder: 'chart-answer',
    files: [
      { label: 'React', file: 'chart-answer.tsx' },
      { label: 'CSS', file: 'chart-answer.css' },
    ],
    prompt: `Build a "chart answer" for an AI chat: what the agent shows when the question is about numbers.

The usual way is a chart dropped into the chat with a legend and a rainbow of colours. It does not say what it shows, every bar shouts the same, and nobody can tell how the numbers were counted. Make the words the answer and the chart the proof under them.

- The answer comes in words first, as plain chat text: "Yes. Refunds fell by about a third once the sizing guide went live: 41 a week over the four weeks since, down from 61 before." Under it, one dark card with large round corners holds the chart.
- The card's head: what is counted in white ("Refunds per week"), and at the far end a small switch, "Chart" and "Table": a sunk track (4px inside, radius 12) with a raised pill (radius 8, lit from above) that slides under the one in force. The other word turns white on a soft tint under the pointer.
- Under the head one figure with a few grey words after it, on one baseline: "601 refunds in 12 weeks". It is the only readout on the card. While a bar is picked the same place shows that bar: "38 Week of 16 Nov". The line that leaves fades quickly, the one that comes rises in. No floating tooltip.
- The chart is bars, one colour only. The bars the answer is about are near white, the rest a dim grey, so the eye lands where the words point. While a bar is picked it turns full white, the other lit bars step back to half, and a soft band stands behind its column. The whole column takes the pointer, not just the bar. A bar is at most 20px wide with 3px of air at each side; with many points the air gives way first and a bar keeps 70% of its column, so three months of days still draw bars and nothing runs past the card.
- The scale starts at zero. Three faint lines cross the plot with their numbers in small faint type in a gutter at the left, at round values (25, 50, 75). A slightly stronger line is the floor. Under the bars only a few labels: the months, each centred under the bar of its first week. A label wider than its column starts at the column's left.
- One mark: a fine dashed line in the gap between two bars, with a few grey words at its top that run away from it: "Sizing guide live". It says what happened, where the bars change.
- A point that is not complete yet (the week still running) is drawn striped with a fine outline, and its name says so: "Week of 30 Nov, so far". Say it in the words above too.
- The table shows the same numbers in two columns that fill downward, each row a name in grey and its value in white with a hairline under it, 32px tall. A long name takes a second line (16px) inside its row instead of being cut. It takes exactly the room of the chart, so the card does not move.
- The foot is about the numbers. At its left the period they cover, in quiet grey ("14 Sep to 2 Dec"). At its right "How this was counted" in grey with a small chevron that points down and turns over when open. It opens a quiet grey box with no border under the foot: labels in grey in one column, values in white in the next ("Counted: Refunds issued", "Grouped by: Week, from Monday", "Left out: Test orders and 14 chargebacks", "Read: 601 rows in Refunds").
- The chart is one stop for the Tab key. Left and Right walk the bars, Home and End go to the ends, Escape lets go. A tap picks a bar on a touch screen, a second tap lets it go. The readout is announced as it changes.
- On a card narrower than 380px the gutter and the gaps shrink. Size it by the width of the card, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 8px. The bars grow from the floor, one after the other, 36ms apart, 640ms each; more than 24 of them share the time of 24. The mark fades in after 620ms, while the last bars still rise.
- Chart and table swap in place: the one that leaves fades in 140ms, the one that comes rises 6px in 440ms. The pill of the switch slides in 320ms.
- "How this was counted" opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'suggestion-chips': {
    folder: 'suggestion-chips',
    files: [
      { label: 'React', file: 'suggestion-chips.tsx' },
      { label: 'CSS', file: 'suggestion-chips.css' },
    ],
    prompt: `Build "suggestion chips" for an AI chat: a few things to ask, shown over the prompt box.

The usual way is a grid of big cards with an emoji and two lines each, and a press sends at once, before the person has seen what goes out. Make it a quiet row of chips that write into the box and leave the sending to the person.

- A row of chips right over the prompt box, left aligned. Each chip is a small raised key, 32px tall with 10px corners, in 13px type: a soft grey fill, lit a little from above, a fine edge. On it a small icon in grey and a few words in white ("Summarise this week", "Draft a reply", "Find late orders"). Three chips, never a wall.
- An optional line of faint small text over them: "Try asking".
- A chip says little and writes a full prompt. A press puts the prompt into the box ("Summarise this week in support: what came in, what is still open, and what needs me."), with the caret at its end, so Enter sends it and typing adds to it. It never sends for the person.
- The chips are for an empty box. While there is text in the box, and while the agent works, they fold away and give their room back. With the box empty again they come back.
- After an answer the same row offers follow-ups, with no icons and no title: "Make it shorter", "Compare with last week", "Send it to the team".
- The row is one stop for the Tab key. The arrow keys move between the chips, Home and End go to the first and the last.
- On a row narrower than 430px (a phone, a side panel) the chips do not wrap. They stay one row that scrolls sideways, 38px tall, with a soft edge of 28px at the end where there are more. Size it by the width of the row, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The row makes its room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms). The chips fade in with a 6px rise, one after the other, 36ms apart. Folding away takes 320ms and the chips go at once.
- A press answers at once: the chip dips to 97% of its size for as long as it is held.
- The pressed chip drops onto the box's border and melts into it like a drop, the way Stop flows out of Send in a prompt box. It never goes inside the box. It all takes 240ms. A copy of it falls straight down, gathering speed (cubic-bezier(0.5, 0, 0.75, 0)), and a neck joins it to the box's top edge just before it gets there. At 55% its bottom hits the border; then, on cubic-bezier(0.23, 1, 0.32, 1), it flattens into a line 2px thick and a quarter wider than the chip, lying right on the border's own line, and thins away into the border from 70%. The chip's grey is the border's grey, so the line becomes part of the border. Its words fade out in the first 30%.
- It lands only on the straight part of the border, between the rounded corners (2px clear of each). A chip over a corner, the first or the last in the row, narrows as it falls so it never hangs past the curve, and its line stays on the straight part too. It moves sideways only when its own middle is over a corner.
- The drop is an SVG filter over the copy and a stand-in for the top of the box in the box's own grey, 2px inside its edge so the box's fine edge stays in sight: a 3.2px blur, then an alpha matrix of 18 and -7 to sharpen the edge again, then the crisp shapes drawn back on top. Drops only join cleanly as solid shapes, so both are opaque, with no shadow: the chip's see-through fill mixed with what is behind it, and the box's own gradient on the stand-in, so no patch shows.
- The others and the "Try asking" line fade out with the press (140ms), and the box's empty line with them. The prompt goes into the box the moment the chip has gone in and fades in over 110ms, with the caret at its end. The chip's place in the row stays empty meanwhile, so the others do not jump.
- The falling copy lives in a layer of its own over the whole page (fixed, above everything, no pointer events), so the folding row it leaves cannot cut it off. The filter runs only over the room round the chip and the top of the box, and only while it falls.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and nothing travels.`,
  },
  'wait-with-a-limit': {
    folder: 'wait-limit',
    files: [
      { label: 'React', file: 'wait-limit.tsx' },
      { label: 'CSS', file: 'wait-limit.css' },
    ],
    prompt: `Build a "wait with a limit" card for an AI agent product: what the agent is doing, its steps, and an honest wait when one of them is held up by something slow.

The usual way is a list of steps with a spinner, and somewhere under it "Waiting up to nine minutes, 6m 13s". Nobody can tell a wait from a stall, whether the time is gone or left, what happens at the end of it, or how to get past it. Say it inside the step that waits, and give the wait an end.

- One dark card, 420px wide at most, radius 20, padding 20. At the top one sentence in white, 15px medium, in the agent's own words: "I'm getting the shop ready for Friday." No title, no pill, no count of steps. Once every step is done it says what there is now: "The shop is ready for Friday." It keeps the room of the longer sentence, so the keys under it do not move up.
- ${glowOf('While any step is in hand')}
- Under it the steps, one under the other, 16px apart. Each has a square tile, 26px, radius 8, with a 14px icon for the kind of work, and 12px beside it its words, 14px, on one line level with the tile. Still to come: a faint tile and icon, soft grey words ("Schedule the sale"). In hand: the tile a step lighter, its icon white, and a light in the glow's four colours (blue, violet, pink, peach) that runs round the tile's edge, from a fine tail to a round, wider end, once round every 1.5s; its words are medium weight with a soft band of light crossing them ("Fixing 3 issues"). Done: a grey check draws itself where the icon was, and the words say what was done ("Fixed 3 issues").
- A step that waits says so in its words ("Waiting on 1 check"). Under them one grey line, 13px: how many are back, and how long it will still wait, "8 of 9 back, 3 min left". Round the minutes up, since it is the most it can take. In the last minute: "last minute". With no limit, say how long it has waited instead, rounded down: "6 min so far", and nothing in the first minute.
- A line, 2px wide, runs from the tile of the step that waits down to the next tile, and it is the clock: a faint track that fills with white from the top as the time runs. When it is full the agent goes on, and the line goes grey. No other step has a line, and there is no other bar and no ticking number.
- At the right end of that step one small raised key, 28px: "Skip". It goes on at once without what is still out. If the last one comes back first, the key goes.
- Time up, or skipped: the step gets its check and says what is true, "8 of 9 checks done", and under it, a step brighter than the other grey lines, "1 left out, 3 issues". Never leave this out: the result has a hole in it. Whatever is not back when the step ends counts as left out, all of it. The key in the same place now reads "Try again". It sends the missing one again with a new clock, and the steps after it go on meanwhile, so two tiles can have a light.
- All back in time: "9 checks done", and under it what came of them, "3 issues".
- The grey line under the step that waits is a key with a small chevron after its words. A press opens what it waits for, right under it, on a drawer curve (440ms, 320ms to close). One row each, 28px (32px on a touch screen), 13px words: the name at the left, where it stands at the right. What is still out comes first ("Page speed", "42 pages" with the band of light), then what found something, in white ("Prices", "2 issues"), then what is fine, in grey. The rows keep their places while the list is open: one that comes back changes where it stands. The one that was left out says "Left out".
- A row that found something has its own chevron, just left of where it stands, and a press opens what it found under it, one sentence each. So the right ends of all the rows line up, on the right edge of the key above.
- More than six steps: show five, then a grey line "4 more steps" with a chevron. A press opens the rest under it. It opens by itself when the work gets there, even if it was closed by hand before. A step that has begun in plain view never goes behind that line, also when the plan grows.
- ${oncePerPress('Skip and Try again', true)}
- On a small phone each line says one thing, so nothing wraps beside the key: the grey line drops the count and says "3 min left", and "1 left out" drops what follows it. On the smallest, under 290px, the key is its icon in a 28px square, and a screen reader still hears its word.
- Keyboard: Skip and Try again are one key in one place, so the focus stays on it. When it goes because the last one came back, the focus goes to the grey line under the step. A screen reader hears each step as it starts, and what was left out, once each. It does not hear the minutes.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- New words rise 6px and fade in (320ms). The icon fades and shrinks a little while the check draws itself (440ms).
- The clock's fill moves on the same curve in 440ms, so a jump in the time is a glide.
- Nothing a person is about to press moves by itself: the lists open under their keys, and the keys stay where they are.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once, and the light stands still.`,
  },
  'long-run-progress': {
    folder: 'long-run',
    files: [
      { label: 'React', file: 'long-run.tsx' },
      { label: 'CSS', file: 'long-run.css' },
    ],
    prompt: `Build a "long-run progress" card for an AI agent product: the card for a job that takes minutes or hours, not seconds.

The usual way is a spinner and "Working…" for twenty minutes, or a percent bar that makes its numbers up. Nobody knows what is done, how long is left, whether it is stuck, or whether closing the tab kills it. Answer those four things on one calm card.

- One dark card with large round corners. At the top the name of the job in white ("Translating the help centre into German") and a quiet grey pill in the corner: "Running", and "Done" in green at the end.
- ${glowOf('Until the job is done')}
- Under the title one line that names the phase in hand ("Translating the articles"), in grey, with a soft band of light crossing the words while the agent works. When the phase changes, the old words go at once and the new ones type in. The line is a button: a small chevron after the words points down, is always there, and turns over while the phases are open. A press opens the phases, right under that line and above the bar.
- Then one slim bar, 6px tall, cut into the phases of the run with 4px between them, each piece as wide as its share of the time. A finished piece is full white. The piece in hand fills from the left in a dimmer white and lights up when it is whole. The rest is a faint track. It is a reading, not a button: flat, no gradient, no shadow.
- Under the bar, in grey: at the left where the phase in hand stands, in real numbers ("31 of 86 articles"), at the right how long still ("About 4 min left", and "Under a minute left" at the end). Round the estimate to minutes. Leave it out when it cannot be told.
- Open, a quiet grey box with no border sits between the line and the bar and lists every phase in order, each with a small mark and its words in the tense of its state: a drawn check, grey words and the time it took for a finished one ("Read 86 articles", "1 min"), a pulsing dot and white words for the one in hand, a hollow ring and faint words for one still to come ("Check the links").
- At the foot of the card, while it runs: one raised key as wide as the card with a bell: "Tell me when it is done". Pressed, the key stays down and reads "I will tell you". A second press lets it up again.
- ${oncePerPress('This key')}
- Under the card, and joined to it: a strip a shade darker than the card that shares its outer shape, with one grey sentence, centred: "It keeps going if you close this.". Build it as a shell with the card's corners that holds the card and, under it, the strip. The strip folds away once the run is done.
- Slowed down, with no progress for a while: the piece in hand stops and breathes slowly, and the estimate gives way to "Slower than usual" in amber. That is the only amber on the card. No alarm, no red.
- Done: the pill turns green, the line under the title says what there is now, a step brighter than before and still a step under the title ("86 articles translated and saved as drafts"), how long it took stands under the pill at the far end of that line as just "7 min", the bar and the readings under it fold away (a finished run needs no progress bar), and the key at the foot turns into the way to the result: "Open the drafts". It is the same key in the same place. Its words swap, the bell gives its room back, and it lights up to white over half a second. Do not fold one key away and fold another in: that makes the card jump twice.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The bar never jumps and never runs ahead of itself. Draw it from one number for the whole run that eases toward the real one (a fifth of the gap every 40ms), and give each piece its share of that number. So a piece is always whole before the next one starts, however far apart the readings come. Do not put a width transition on each piece: two pieces would then move at once.
- The phases and the foot open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and their words fade in after the room. Closing takes 320ms.
- When the line under the title says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- A check draws itself in 440ms. A press answers at once: a key gives 3%.
- Hover effects only on devices that hover. With prefers-reduced-motion there is no band of light and everything else changes at once.`,
  },
  'answer-actions': {
    folder: 'answer-actions',
    files: [
      { label: 'React', file: 'answer-actions.tsx' },
      { label: 'CSS', file: 'answer-actions.css' },
    ],
    prompt: `Build the "answer actions" row for an AI chat: the few buttons under an agent's answer.

The usual way is six or seven small grey icons of the same weight, a tick that flashes for "copied", a pop-up with tick boxes after a thumbs down, and a retry that throws the old answer away. Make it a calm row where every press is answered in place.

- One row of icon buttons under the answer, left aligned, the first icon on the edge of the text above. Four buttons, in this order: copy, try again, thumbs up, thumbs down. Each is 28px with a 16px icon, faint grey, and turns white on a soft tint under the pointer. The row shows once the answer is whole, with a fade and a 6px rise.
- Each button has a name, shown in one small label over it: "Copy", "Try again", "Good answer", "Bad answer". The label is near black with a solid grey edge, so it stands clear of the text behind it.
- The label has two ways to appear. Cold: the pointer must rest on a button for 400ms, then the label rises in over it. Warm: once a label is showing, moving to another button shows its name at once, and the same label glides over to it (200ms) instead of fading out and in. The row stays warm for 300ms after the pointer leaves it, then the wait is back. With the keyboard the name shows at once. A finger gets no label.
- A press is answered in the button itself. Copy: the copy icon swaps to a green check in the same place, and back after 1.5 seconds. The old icon shrinks to half and blurs out (200ms) while the new one grows from half and sharpens in (200ms), both on cubic-bezier(0.32, 0.72, 0, 1). No word is added and nothing in the row moves. The label over the button reads "Copied" meanwhile, and a screen reader hears it once. Nothing changes if the copy fails.
- Thumbs up: the thumb fills, and the label over it says "Thanks" for 1.7 seconds, under a finger too. It takes no room, so no button moves and the next press lands where it was meant. A second press takes the verdict back.
- Thumbs down: the thumb fills and one quiet grey box with no border opens right under the row. It asks "What went wrong?" and offers the reasons as raised chips of the same weight (32px, radius 10), each a whole press: "Not correct", "Not what I asked", "Too long", "Something else". One press sends the reason, the box folds away, and the label over the thumb says "Noted, thanks". No pop-up, no tick boxes, no second Send.
- "Something else" turns the reasons into one line to type in, with a round send button that lights once there is text. Enter sends.
- A small cross closes the box and leaves it at the thumb. A reason is never required.
- Try again asks for a new answer and keeps the old one. From the second try on, a pager stands at the far end of the row: an arrow, "2 of 2", an arrow. The arrows step through the tries and wrap round.
- ${oncePerPress('Copy, Try again, the thumbs and the reasons, each on its own', true)} The pager's arrows take every press.
- On a touch screen the buttons are 36px with more air between them, and no names show on hover. The field's text is 16px there, or an iPhone zooms the page.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A thumb's thanks rises in like a name does, in 200ms, and fades out in 140ms.
- The box under the row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms and closes in 320ms.
- A press answers at once: the button dips to 95% of its size for as long as it is held.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'streamed-answer': {
    folder: 'streamed-answer',
    files: [
      { label: 'React', file: 'streamed-answer.tsx' },
      { label: 'CSS', file: 'streamed-answer.css' },
    ],
    prompt: `Build a "streamed answer" for an AI chat: the text of the agent's answer as it arrives, and the scrolling area that follows it.

The usual way prints each piece the moment the network delivers it. The text comes in jerks, markdown shows half-built ("**bol"), and the page drags the reader down while they try to read. Fix those three things.

Pace:
- The network delivers in bursts and gaps. Do not print pieces as they come. Hold what arrived and let it out as whole words at a steady rate: spread whatever is waiting over about 0.6 seconds, never slower than 9 words a second, never faster than 90. A burst is smoothed out and a short gap is not seen.
- A word that is still growing waits until the space after it has arrived. Never show half a word.
- Each word fades in over about 440ms. It does not move: moving words make a paragraph shake.
- While the page is hidden (another tab), put out everything that arrived at once.

Formatting:
- The text is markdown: paragraphs, **bold**, \`code\`, bullet lists and numbered lists. The marks themselves are never drawn.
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
- ${oncePerPress('"Continue" and "Try again"', true)}
- A screen reader reads the answer once, when it is complete (aria-live with aria-busy while it arrives), not word by word.

Motion:
- What arrives eases out (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The line under an unfinished answer opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its words fade in after the room.
- The pill rises 8px in 440ms and fades in over 200ms, and leaves in 140ms.
- A press answers at once. Hover effects only on devices that hover.
- With prefers-reduced-motion the words appear without a fade and the area follows without the smooth scroll.`,
  },
  'tool-call': {
    folder: 'tool-call',
    files: [
      { label: 'React', file: 'tool-call.tsx' },
      { label: 'CSS', file: 'tool-call.css' },
    ],
    prompt: `Build a "tool call" line for an AI chat: the line that shows the tools the agent uses.

The usual way is a grey box with a function name ("inventory_check") and a block of raw JSON. That reads as a debug log. Make it a calm line a person can read, with the detail one click away.

- One line for all the calls of one piece of work, in the agent's place in the chat. Not a card, no border. Each call takes its turn on the line, so nothing under it moves while the agent works. A sentence stays 700ms at least, so a quick tool can still be read; one that came and went in that time is skipped.
- When the agent is done the line sums up: "Used 3 tools", with a wrench in the tile.
- The whole line is one button. A press opens a row for each call under it, all of them at once, 10px apart, on the column of the line's words. While it is open the line says only "Using tools", then "Used 3 tools", and the rows do the rest.
- The line and the rows are drawn the same. At the left a small tile, 26px with rounded corners, a touch raised and lit from above, with the tool's own icon in it (a parcel for orders, a warehouse for stock, a truck for couriers).
- Then a sentence in the tense of its state: "Checking stock in Rotterdam" while it runs, "Checked stock in Rotterdam" once it is back, "Could not check stock in Rotterdam" when it fails. Never the function name.
- While it runs, one soft light travels round the edge of the tile and a band of light crosses the words. No spinner.
- Once it is back, the one thing that came back stands at the far end in small grey text: "All in stock", "3 rates". It keeps its room while the tool runs, so nothing shifts when it lands.
- A small chevron right after the words says a line or a row opens: it points down, is always there on one that opens, and turns over while it is open.
- Each row is one button too. Open, one quiet grey box with no border sits under the words, in two halves. "Sent": what the agent gave the tool, as labels and values in two columns, with the tool's real name in small monospace at the far end of that line ("inventory.check"). "Got back": what the tool returned, the same way, with the time it took at the far end ("0.6s"). Plain labels and values, not JSON. While the tool still runs only "Sent" is there, and "Got back" folds in when it lands.
- Failed: the tile and its icon turn a quiet red, the sentence turns white, and one grey sentence under it says why ("The courier service did not answer within 10 seconds."). At the far end a small raised key: "Try again". A press sets the call running again. A failed call keeps the shared line until it has worked.
- ${oncePerPress('The line, each row and "Try again", each on its own', true)} The line and the rows still open while a tool runs.
- On a row narrower than 400px (a phone, a side panel) the result drops under the words of its row and is left out of the shared line, which keeps its one height. The rows start at the left edge, "Try again" goes under the reason as a taller key, and the open box takes the full width. Size it by the width of the row, with a container query, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces.
- The line fades in with a 6px rise. When the sentence changes, the new tool's icon fades in on the same tile, the old words go at once and the new ones type in, one letter after the other, in half a second at most, while the line eases to the new width so the chevron glides.
- The light takes 1.5s for one turn round the tile and fades out in 320ms when the tool is back. The result rises in 5px, 80ms later.
- The row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its words fade in after the room. Closing takes 320ms and the words go first.
- A press answers at once: the row dips a little for as long as it is held. Hover effects only on devices that hover.
- With prefers-reduced-motion the light stands still, there is no band, and everything else changes at once.`,
  },
  'checklist-review': {
    folder: 'checklist-review',
    files: [
      { label: 'React', file: 'checklist-review.tsx' },
      { label: 'CSS', file: 'checklist-review.css' },
    ],
    prompt: `Build a "checklist review" card for an AI agent product.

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
- One button at the foot, white, never greyed out. It says what goes with the review: "Send with 2 notes", or "Send review" when there are none. ${oncePerPress('"Send"', true)}
- Sent: ${foldsInto('"Review sent" in medium and "with 2 notes" in soft', 'the grid')} The verdicts and the notes can be read there and not changed.
- On a card narrower than 420px (a phone, a side panel) there is no room for four columns, and on a touch screen there is no pointer to hover with. On the narrow card the counts become one strip across the top and each row says its own verdict at its end (a check for a pass, the word and the mark for the other three); on both, a press opens the row on four named keys, 40px tall: "Pass", "Fail", "Ask", "N/A", each led by the ring its verdict leaves on the row, in that verdict's colour (red for Fail, amber for Ask). The current key is tinted in its colour with its ring filled. Size it by the width of the card, with a container query, not by the screen.
- Keys 1 to 4 give the open rule its verdict: the one opened last, or the one the keyboard is in. The up and down arrows open the rule above or below it.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A row opens and closes on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 320 to 440ms) and its words fade.
- The band of light slides between columns in 320ms. The label fades in with a 3px rise 40ms after its place lights and leaves at once.
- A mark that moves fades in a touch small and settles. In the counts, only the digit that changed rolls.
- ${lightOf('Sent')}
- A press answers at once. Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'plan-that-ticks-off': {
    folder: 'plan',
    files: [
      { label: 'React', file: 'plan.tsx' },
      { label: 'CSS', file: 'plan.css' },
    ],
    prompt: `Build a "plan that ticks off" card for an AI agent product, with the agent's questions inside it.

The usual way shows a plan in one card, a loud yellow "Needs your input" badge under it, and the question in a second card. That is three things shouting for one decision. Make it one calm card.

- One dark card. Title "Plan", and a quiet grey pill in the corner: "Step 2 of 4" while it works, "Waiting for you" in plain white when it needs the person, "Done" in green at the end. No yellow badge.
- ${glowOf('While a step is in progress', ', also when a step waits for the person')}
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
- A press answers at once. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'low-confidence-highlight': {
    folder: 'low-confidence',
    files: [
      { label: 'React', file: 'low-confidence.tsx' },
      { label: 'CSS', file: 'low-confidence.css' },
    ],
    prompt: `Build a "low-confidence highlight" card for an AI agent product.

An agent has read a document into fields. Most are right. Checking all of them teaches people to check none, so mark only what the agent is not sure of and ask for one click there.

- One dark card. A title ("Invoice"), where it was read from in grey under it ("Read from invoice-0412.pdf"), and a corner pill that counts what is left in amber ("2 to check"), then turns green ("All checked").
- The fields are rows: a grey label at the left, the value at the right. A field the agent is sure of is plain text and nothing else. No confidence numbers.
- A field it is not sure of shows, in place of the value, both readings as two raised keys of exactly the same weight and width ("14 Mar 2026", "14 May 2026"), and a small pencil key to type a third, named "Type it" over it under the pointer. The row has no tinted box round it: the rows keep one even rhythm.
- When either reading is too long for half the row, each key takes a row of its own and its words wrap. Two long readings often differ only at the end, so no reading, value or label is ever cut with dots.
- The highlight is on the part in doubt only. Work out where the two readings differ and mark just that part in each key, as with a highlighter: pale amber letters (a quarter amber, the rest white, so they stand at 7 to 1 on it) on a soft amber mark with 2px corners that spreads 2px past the letters without taking room. Among digits it is the digits that differ ("€1,24" then a marked "0" then ".60", against a marked "8"). Inside a word it is the whole word ("Mar" against "May", not "r" against "y"). The rest of the reading is plain white. With only one reading, the whole value is marked.
- Under the keys, in the same amber as the marks, why it is not sure, in a few words ("The month is smudged in the scan."), so the note reads as belonging to the marked part.
- A click on a reading settles the field: the keys fade into the plain value in place, a small green check draws itself beside it and the count drops. The reason goes from amber to faint grey and keeps its line until the card is saved, so the next field and Save stay where they were. The value that comes in under the pointer takes no press for 400ms, so a double click does not open the field again.
- The pencil swaps the keys for a text field with the agent's guess selected, a confirm button and a way back, small 24px icons named "Use this" and "Back to the choices" under the pointer. Enter confirms, Escape goes back. The field is 16px on a touch screen, so a phone does not zoom in.
- A settled value is a quiet button. Until it is saved, a click opens the choices again, so a slip is not final.
- "Save" is one wide key under the fields: quiet grey while something waits, a lit white key once nothing does. Pressed too early it does not save: the fields that still wait light up once and the keyboard goes to the first of them. Nothing shakes.
- After a choice the keyboard focus stays on the row, on whatever took the pressed key's place.
- Saved: ${foldsInto('"Invoice saved" in medium', 'the fields, now plain text')}
- On a card narrower than 380px (a phone, a side panel) the label goes over its value, so both readings and a long value keep the whole width and nothing is cut short. Size it by the width of the card, with a container query, not by the screen.

Motion, the part that matters here:
- The value, the keys and the text field share one cell and fade into each other in place (out in 140ms, in over 320ms), so a row never jumps sideways.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces or runs past its place.
- The reason changes colour in place, over 320ms.
- The count in the pill swaps with a 6px slide and the pill eases to the new width.
- ${lightOf('Saved')}
- A press answers at once: a key gives 3% and its shadow closes up.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'prompt-box': {
    folder: 'prompt-box',
    files: [
      { label: 'React', file: 'prompt-box.tsx' },
      { label: 'CSS', file: 'prompt-box.css' },
    ],
    prompt: `Build a "prompt box" for an AI agent chat: the box where a person tells the agent what to do.

An agent takes a while. People think of the next thing before it is done, so the box keeps taking messages while the agent works.

- One dark box with large round corners, lit a little from above, with a fine edge and a soft shadow. Under the pointer the box lifts a shade and its edge brightens a little. While the caret is in it the edge goes to 20% white and a 2px ring at 50% white stands 2px outside it. No glow.
- The text grows the box as it is typed, up to six lines, then scrolls inside. Placeholder: "Ask, or say what to do". Enter sends, Shift and Enter makes a new line, and Enter that picks a word (Japanese, Chinese) does neither. On a touch screen the text is 16px, or an iPhone zooms the page.
- Once there is something to send, the shortcut shows left of the send button: the word "Enter" in small faint text and a small return arrow after it, as an icon with no box round it, 10px from the button. It comes out from behind the button (half its size at first, 440ms on the ease-out curve) and goes back in when the box is empty again. It is a reading, not a button: no fill, no edge, no pointer. Hidden on touch screens.
- Under the text, a row of round buttons: a plus at the left to attach a file, and Send at the right with an arrow up.
- A button that is only an icon names itself in a small near-black label with a grey edge, after the pointer rests on it for 400ms, at once from the keyboard, never on a touch screen. At the box's edges the label lines up with the button's outer edge, so it never hangs out past the box.
- Send is quiet grey while there is nothing to send, and a lit white key once there is text or a file. Pressed with nothing to send, it puts the caret in the box.
- Attached files show as chips at the top of the box: a file icon, the name, the size in light grey, and a small remove button. A removed chip closes up sideways, so the chips after it slide over instead of jumping.
- While the agent works, a stop button with a small square splits off from Send like a drop and settles at its left. It comes out from behind Send, the two shapes stay joined by a neck for a moment, then part. When the agent is done, Stop flows back into Send. Send stays where it is, because a message can still be sent, and Stop keeps one place for as long as it is there.
- How the drop is made: both buttons have solid fills and sit in one wrapper. Stop travels 38px on cubic-bezier(0.45, 0.1, 0.1, 1) in 640ms, growing from 70% of its size: a slow swell, a quick parting, a soft landing. While they move, and only then, the wrapper gets an SVG filter: a blur of 3.2, then a colour matrix that sharpens the alpha again (multiply by 18, subtract 7), then the crisp buttons drawn back on top of the result. At rest there is no filter.
- A second version of the same box, picked by one prop: Stop takes Send's place. While the agent works and there is nothing to send, the one button is Stop and its arrow turns into the square. Once there is text it is Send again, and what it sends waits its turn.
- A message sent while the agent works is not lost and does not interrupt: it waits above the box in small grey words, "Next" in faint text, then the whole message, wrapped and never cut, then a small button to take it out. When the agent is done, the line leaves and the message goes.
- ${oncePerPress('Send, Stop and the small remove buttons', true)} Enter in the text still sends right after the first letter, and while the agent works. If a send fails, its words come back to the box, unless new ones were typed.

Motion, the part that matters here:
- Typing is never animated: the box takes the height of its text at once.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320ms). Nothing bounces or runs past its place.
- A block that comes or goes (the files, the queue) first makes or gives back its room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- A press answers at once: a round button dips to 95% of its size for as long as it is held.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'agent-picker': {
    folder: 'agent-picker',
    files: [
      { label: 'React', file: 'agent-picker.tsx' },
      { label: 'CSS', file: 'agent-picker.css' },
    ],
    prompt: `Build an "agent picker" key for the prompt box of an AI agent product.

A person picks the model the agent runs on and how hard it works, without leaving the box. For big tasks they can also turn on sub-agents: the agent becomes a head that plans the task and checks the work, and hands parts of it to sub-agents, which can run on a different model from the head (for example one that reads more at once). Turning them on and picking their model is one choice, in one row. All of it sits behind one quiet key in the box's bottom row.

- The key sits in the prompt box's bottom row, after the attach button: a ghost pill 32px tall, radius 14, padding 0 8px 0 11px, no fill at rest. It says the head's model (13.5px, weight 500, the main text colour), its effort after it in faint grey ("Kestrel 5.2 Medium"), and a small chevron (14px, soft grey). With sub-agents on it goes on: their mark (14px, soft grey) and their model ("Kestrel 5.2 Medium [mark] Heron 5.5 1M"). Where the key is narrow the effort gives way first, then the sub-agents' model down to its mark, and the head's model is the last to be cut. Under the pointer the key gets a white 7% fill and the chevron dips 1.5px. While the list is open the fill stays and the chevron turns over.
- The list opens over the key, 10px above it, left edges lined up: 284px wide, padding 6px, radius 14, a raised grey (#212121) with a fine light edge and a deep soft shadow. At the top a faint 12px label, "Model".
- One row per model, 36px and up, radius 8, padding-left 10px: its name (13.5px, 500) over what it is good at (12.5px, soft grey, wrapped, never cut). At the far end its number in faint grey, 1 to 9. The head's model carries a check in place of its number (15px, stroke 2.5, main text colour). One mark per row: never a number and a check together.
- Under a hairline (inset 10px), two rows of the same shape, each opening a list beside: a bare 18px mark with no tile behind it, lined up with the model names, then the setting's name, its value in soft grey at the right and a chevron pointing right.
- "Effort": a level mark, one bar per level rising in height (3px wide, rounded, from 6 to 18 of 24), lit white up to the picked level and dim (white 20%) above it, so "High" shows three of four bars. When the level changes, the bars light or dim one after another from the lowest, 36ms apart.
- "Sub-agents": a filled mark of work flowing out to several places (never a face or a sparkle), soft grey while off and white while on. Its value is "Off" or the sub-agents' model.
- The lists beside open 6px from the models, their foot level with the row that opened them: 236px wide, the same panel. At the top one soft line: "More effort is more thorough, but slower and uses more of your limit." or "The head plans and checks. Sub-agents do the parts." Then one row per choice: "Low", "Medium", "High", "Max" (a level can carry a small tag after its name, "Recommended": 12px, 500, white on white 8%, radius 6, 20px tall), or "Off" followed by every model. The picked choice has the check at the far end.
- A list beside takes the side with room inside the window or the nearest box that crops (a side panel, a card): right, else left, else over the models, inside the box. A closed list takes no room at all (display: none), or a phone page could be dragged sideways.
- Picking a model, a level or the sub-agents' model closes the lists. The new words rise 5px into the key and fade in; the key's width follows at once, and the send button at the far end never moves.
- ${oncePerPress('The key and the two rows that open a list')} A pick is taken at once.
- An answer written with sub-agents carries a faint 12.5px line over its words, "Kestrel 5.2 with 3 sub-agents", and while it works the line reads "3 sub-agents on Heron 5.5 1M are reading sources", a band of light crossing it.

Keyboard and screen reader:
- The key is a menu button: Enter or Space opens the list with the head's model focused, Up and Down open it on the last or first row. A click with a pointer opens it with the list itself focused, so no row looks lit.
- In the list, Up, Down, Home and End move; a number key picks that model; Right, Enter or Space on the Effort or Sub-agents row opens its list with the picked choice focused; Left or Escape there goes back to the row that opened it; Escape in the models closes the list and gives the focus back to the key; Tab closes it and moves on. A press outside closes it.
- Every choice is a radio menu item with its checked state; the two rows that open lists say they open a menu. The key is named by what it shows ("Model: Kestrel 5.2, effort Medium, sub-agents on Heron 5.5 1M"). One status line says each pick once: "Wren 5.5 picked", "Effort set to High", "Sub-agents run on Heron 5.5 1M", "Sub-agents off".
- Under a mouse a list beside opens once the pointer rests on its row for 50ms, and closes once it rests on another row for 120ms, so a pointer crossing a row on its way into the open list, or back to the row that opened it, keeps it. A mouse press on that row does not shut the list; a tap on a touch screen does.

Motion, the part that matters here:
- Each list grows from the corner nearest what opened it: scale 0.95 to 1 with a fade, 150ms on cubic-bezier(0.16, 1, 0.3, 1). It leaves the same way in 140ms on cubic-bezier(0.4, 0, 1, 1).
- A row under the pointer gets a white 7% fill and its mark grows to 112%; a chevron pointing right moves 2px right.
- A picked check draws itself, as a tick being made: 440ms on cubic-bezier(0.23, 1, 0.32, 1).
- A pressed row gives 1%, at once. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never put a second mark on a row: its number or its check, not both.`,
  },
  'what-changed': {
    folder: 'what-changed',
    files: [
      { label: 'React', file: 'what-changed.tsx' },
      { label: 'CSS', file: 'what-changed.css' },
    ],
    prompt: `Build a "what changed" side panel for an AI agent product.

An agent has changed several things, or is about to. The panel shows each change as a few lines of before and after, so a person can read them, step through them and take one back.

- A panel that slides in from the right and floats: 12px from the top, right and bottom of the window, 90% wide up to 512px, corners of 12px, a deep soft shadow. Under 640px it fills the screen with square corners. Behind it the page is dimmed with black at 70%.
- Escape, a cross in the top right corner (16px in, level with the title: a bare 28px button with a 16px icon, named "Close" beside it under the pointer) or a press on the dimmed page closes it. The keyboard focus goes into the panel when it opens, stays inside while it is open, and goes back to the button that opened it. The second click of a double click on that button lands on the dimmed page, and does not close it again.
- Head: a semibold 18px title ("What changed") and under it in grey how many changes and the total in small monospace ("5 changes  +8 −4"). A hairline under the head.
- Body, scrolling, its scrollbar thin and quiet (white at 16% on nothing), as on a code box that scrolls sideways: one block for each change. In the block: what was wrong in one line, the file under it in small faint monospace, and at the right what this change added and took out ("+1 −1").
- Under that, the lines in a grey box with no edge, in 12px monospace: only the lines that changed, with a line of what is around them. A sign column at the left shows "−" and "+". The old line has a faint red wash and light grey text, the new one a faint green wash and white text. Inside each, the exact words that differ have a stronger wash of the same colour, with white words on it. Every word and sign on a wash stands at 7 to 1 or more.
- A long change shows its first lines and, under the box, "Show 3 more lines" as a small text button (26px, grey words that turn white on a soft tint under the pointer), which opens the rest.
- Each block has one small raised key, "Undo". Pressed, the block's lines fold away, its title goes grey, the arrow on the key turns round and it reads "Redo", which opens them again. There is no Keep button: keeping is what happens if it is left alone.
- Foot, above a hairline: at the left an up arrow, "2 of 5" and a down arrow, the arrows bare 28px buttons with a soft tint under the pointer and their names over them ("Previous change", "Next change"; once one has shown, the other shows at once). They move to the previous or next change, bring it into view, and past the last one start again at the first. The change being read has a slightly lit background. At the right one key, "Done".
- The same panel serves before the fixes: title "What it would change", each block has a quiet box to tick instead of Undo (soft grey with a white check, hollow when unticked), and the key at the foot is a lit white key that counts, "Fix 4". With nothing ticked it reads "Pick what to fix" and a press lights the boxes once.
- ${oncePerPress('"Fix", "Done" and "Undo", each on its own', true)} The arrows and the tick boxes take every press.

Motion, the part that matters here:
- The panel comes in over 440ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) from fully off to the right, fading in. It leaves in 200ms, ease-in, moving 40% of its width and shrinking to 98% as it fades.
- The dim fades in over 150ms and out over 150ms.
- The blocks rise in one after the other from 160ms into the panel's slide, 50ms apart.
- When a count changes ("Fix 5" to "Fix 4", "2 of 5" to "3 of 5", the totals in the head) only the digit rolls, like a counter. The words stay put.
- A press answers at once: a key gives 3%, an arrow key dips to 95%. Hover tints only on devices that hover, and a white key dims under the pointer.
- With prefers-reduced-motion everything changes at once.`,
  },
  'review-findings': {
    folder: 'review-findings',
    files: [
      { label: 'React', file: 'review-findings.tsx' },
      { label: 'CSS', file: 'review-findings.css' },
    ],
    prompt: `Build a "review findings" card for an AI agent chat.

An agent has reviewed some work and found several things it can fix itself. The card lists them like tasks, lets the person choose, and then shows the fixes going in one by one. It sits in the chat, under a line from the agent.

- One dark card. Title "Code review" with a small number beside it: a 22px badge (radius 8, white at 10%, 12px semibold) that counts the findings still open. It follows the list, rolls down one digit at a time as the fixes land, and leaves at none.
- ${glowOf('While the fixes go on', ', also when Stop is pressed')}
- The corner is empty until the fixes start. Then a quiet pill says how far they are: "Fixing 2 of 5", then "5 fixed" in green.
- One row for each finding, worst first: a mark at the left, what is wrong in one line of white text, and under it the file in small faint monospace. No group headings, and no cut-off finding: a long line wraps.
- At the end of the row, level with the finding and just before the chevron, one word says how bad it is, colour coded and nothing else: "Critical" in red (#ff8a7e), "Bug" in amber (#f5b544), "Nit" in the text colour. 12.5px semibold. No icon, no pill, no dot.
- A small chevron pointing down at the right of a row opens one or two grey sentences under it: what is wrong and what the fix does. Open, it points up. It is a bare 24px button named "Details" beside it under the pointer.
- Before the fixes start, the mark is a box to tick. Every finding starts ticked: a small soft grey box with a white check that draws itself, quiet enough that the findings stay the loudest thing in the row. A press on the row unticks it: the box goes hollow and the line goes grey.
- At the foot, two keys side by side. The main one is a lit white key that counts what is ticked: "Fix all 5", or "Fix 4". The second is a plain raised key, "Walk through", for the person's own diff view.
- The main key is never greyed out. With nothing ticked it reads "Pick what to fix", goes plain, and a press lights the empty boxes once.
- Fix pressed: the second key folds away and the main key takes the row. It turns from white to a plain key, a small square grows in at its left, and it reads "Stop". Rows that were not ticked fold away, and one faint line with a small chevron says "1 left as it is". A press on that line opens it and lists what was left out, in grey.
- The main key turns from Fix to Stop under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored.
- The boxes turn round: each becomes a small ring. Then the fixes go one at a time, top to bottom. The row in hand is lit a little, its ring is a spinner, and a band of light crosses its file name. When it is done the spinner becomes a drawn check, the line goes grey and is struck through, and the word for how bad it was gives way, in the same place, to what changed in faint monospace ("+6 −2").
- Stop pressed: the key keeps its look and reads "Stopping" until the fix in hand is done. Then the pill reads "3 of 5 fixed", the key is lit again and reads "Fix the other 2", and the second key comes back as "Review changes".
- All fixed: the main key folds away and "Review changes" takes the row.
- Once the fixes have started, a press on a row opens its detail, because there is nothing left to tick.

Motion, the part that matters here:
- The box turns into the ring by its corner radius (320ms, cubic-bezier(0.23, 1, 0.32, 1)) while it shrinks to 87.5%. Checks draw themselves along their path. The strike through a fixed line is 1px and draws from left to right in 480ms, a beat after the check.
- Keys change width by flex-grow on the same curve (440ms); the one that leaves also fades in 140ms. When a key or the pill changes to another text, the old one leaves with a 6px slide and the box eases to the new width. When only a number in it changes ("Fix all 5" to "Fix 4", "Fixing 2 of 5" to "Fixing 3 of 5", the number beside the title), the words stay put: the digit alone rolls like a counter, in from above when the number falls, and a word that goes ("all") closes its own width.
- A row that folds away, a detail that opens and the line about what was left out all move on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- Rows come in one after the other when the card arrives, 36ms apart, and the keys come in after the last row. The agent's line above the card is typed out first, with a caret.
- A press answers at once: the key gives 3%, the box dips to 90%. Nothing bounces or runs past its place.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'step-states': {
    folder: 'step-states',
    files: [
      { label: 'React', file: 'step-states.tsx' },
      { label: 'CSS', file: 'step-states.css' },
    ],
    prompt: `Build a "step states" list for an AI agent product.

An agent runs the same few steps over many items, and a person keeps an eye on several runs at once. Each run is one row, and each step one small mark, so the whole list reads at a glance: what is done, what is running, what failed, what waits for a person.

- One dark card, up to 420px wide, radius 20, padding 20px 20px 8px. Title "Invoice runs" (15px, 600), a grey line under it ("Paying this week's suppliers"), and a pill in the corner (24px tall, radius 8, 12px words). The pill says one thing, in this order: the runs that need a person ("1 needs you", "2 need you"); with none, the runs that failed for good ("1 failed", in red); then the runs still going ("3 running"); then the runs not started yet ("4 not started"); once every run is through, "All done" in green, or "1 stopped" when a person stopped one. With no runs it reads "No runs". Every pill but the red and the green one is the plain grey pill with white words.
- Four rows, split by fine lines. Each row: the run's name at the left ("Halden Freight", 14px, 500), and under it one grey line on where it stands ("Matching 9 payments", "Done in 2 min"). A name too long for its room wraps, so what Approve answers for is read in full; only on a run that never asks does it end in "…", whole on hover. A line may take two lines and then ends in "…" too, except on a run that waits for a person: that one is never cut, so its amount is always read.
- At the right of each row, its steps as a chain of five 18px marks joined by short 8px lines: Fetch invoices, Match payments, Approve, Pay, Send receipts. The chains line up in one column down the card, so the eye reads down the list, not across each row.
- One mark for each state: not started is a faint ring; running, a white arc that turns; waits for you, an amber disc with a pause sign; done, a soft white disc with a tick; failed, a soft red disc with a warning mark (!); skipped, a ring with a short dash. The line that joins two marks lights up once the run has passed the first. A run whose failed step is being tried again counts as running, not failed.
- Amber is kept for the one step a person must do: only the pause mark is amber. The run's line stays grey ("Waits for your approval · €4,200"). Under its marks, at the right, two small raised keys side by side at the same weight (28px tall, radius 8, 13px words, 8px apart, 10px under the marks): "Approve" and "Decline". A screen reader hears each with its run: "Approve: Halden Freight".
- The room for the keys is there from the start: every row that may ask is at least 86px tall at all times, with its words and its marks in the middle. When a run asks, its marks rise 19px and the keys open under them; answered, they go back. No other run moves, so nobody presses the wrong run's key.
- Approved, the keys fold away and the run goes on: the Approve mark becomes a tick, Pay starts to turn. Declined, the Approve mark becomes the skipped ring labelled "Declined by you", Pay and Send receipts stay not started, and the line says "Declined, nothing paid".
- A double click, Enter pressed twice or a held key answers once: any press within 400ms of the last one is ignored, on whichever run's key it lands, so a second Enter can never answer the next run too. The pill then says to a screen reader what was done, as a sentence before its count, once the app has carried it out: "Halden Freight declined."
- Pointing at a mark shows its step and state in a small dark label over it ("Approve · Waits for you", "Approve · Not needed, under €1,000"). The label is centred on its mark unless that would carry it past the card's edge; then it lines up 16px inside the edge. A label wider than the card less 32px wraps.
- Keyboard: each run's chain is one Tab stop, on the step where the run stands. Left and Right, Home and End walk its marks, and the focused mark shows its label at once, with a ring. Then come the run's keys. When a key that holds focus folds away, for any reason, or its row goes, focus moves to the corner pill (no ring, it is not a control; Space there does not scroll the page), never to the page and never to another run's key. Screen readers hear each step and its state in words, and the pill says each change once.
- Narrow card: under 340px of room the marks keep to the name's row and the line runs under both. The keys then share a row of their own under the line, in halves, and a row holds 104px. Under 300px the name takes the whole row, the marks go under it (still one column down the list), and a row holds 130px.

Motion:
- A mark that changes draws itself in: it grows from 60% in 320ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)), and its tick or warning mark draws on as a stroke in 320ms, 120ms later. A failed mark gives one small shake (2px, 440ms). A mark that waits for you starts a brighter amber (45%) and settles to its 17% fill in 900ms, once, then holds still; no halo. Marks already there when the card appears just sit.
- When a run's line says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- The rows rise 6px into place one after the other, 36ms apart, when the card appears. When the corner's words change, the new ones rise 6px in 320ms after a 60ms wait.
- The keys open on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) inside the room their row holds, and rise 6px into it: a 320ms fade and a 440ms rise, both after an 80ms wait. Leaving, they fade in 140ms and the marks settle back in 320ms.
- A press answers at once: the key shrinks to 97%. Labels over the marks wait 400ms under a mouse, then the next one shows at once until the pointer has been away for 300ms, and never show under a finger.
- With prefers-reduced-motion everything changes at once.

The rule: never count a run that failed for good as running, and never say "All done" while a run is still to start.`,
  },
  'agent-handoff': {
    folder: 'agent-handoff',
    files: [
      { label: 'React', file: 'agent-handoff.tsx' },
      { label: 'CSS', file: 'agent-handoff.css' },
    ],
    prompt: `Build an "agent handoff" card for an AI agent product.

An agent reaches something it may not do alone and hands the job to a person. It says why it stopped, hands over a short packet so the person can decide without digging, and waits. The person picks it up and decides; the agent takes the job back and finishes it.

- One dark card. Title "Refund over the limit", and under it in grey why the agent stopped, in one line: "The refund is €840. The agent may refund up to €500."
- ${glowOf('Once the agent has the job back, until it is done')}
- A plain grey pill in the corner (24px tall, radius 8, white words) says who has the job: "Waiting for Dana", "Dana has it", then "Back with the agent". A name too long for it ends in "…" and shows whole on hover.
- Under the reason, one row: the agent at the left (a round badge with a small robot icon, "Support agent"), the person at the right (a round badge with initials "DK", "Dana Kim", and "Billing" in small grey under the name), and one thin line between them. The side that holds the job is at full strength, the other steps back to half. A 6px dot on the line sits at the end of whoever has it: amber while the job waits for the person (but for the glow, amber is the card's one accent), white in hand, green once done, red if it failed, white if declined. A long name ends in "…" with the whole name on hover; the agent's name gives way first, down to one letter and its "…", and the person's keeps up to 60% of the row.
- The packet: a grey box with no border, one fact a row, a short grey label at the left. Customer: "Anna Keller, Pro annual since 2023". Order: "#4471, arrived damaged". Tried: "Sent a replacement. Anna refused it." Suggests: "Approve. Her first claim in 3 years." No packet, no box.
- At the foot, one light key across the row: "Pick it up". It is a raised key (at least 40px tall, radius 12), lit from above, with a fine edge and a soft shadow.
- Picked up: the same key's words change to the agent's pick, "Approve €840", and it gives half the row to a dark key, "Decline", which grows in from the left. The light key always carries the agent's pick. A label too long for its key takes a second line, never "…": it may carry the amount.
- Either key: both fold away and one grey line takes their place, shimmering while the agent works ("Refunding €840 to Anna's card"). With no such words, no line.
- Done: the whole card folds into one line. At the left a 40px soft green disc with a tick, then the title "Refund sent" with a chevron right after it, 10px from the words, and under it in grey "Anna was notified by email." The chevron, a quiet 28px icon button, opens the details under the line (who had the job and the packet) and turns over to close them. At the right end one more quiet icon button, a cross that dismisses the card. Declined, the disc is grey with a cross: "Refund declined", "Anna was told why by email." Failed, when the agent could not finish, the disc is soft red (#ff8a7e at 13%) with a red "!": "Refund failed", "Her card was closed. Nothing was sent."
- Keyboard: the keys are in reading order, each with a 2px ring at 50% white, 2px out. When the keys fold away, focus moves to the pill, then to the one-line summary; neither draws a ring, and a Space pressed there does not scroll the page.
- Screen reader: the pill is the status line and says each change once; while the agent works it says the whole sentence, "Back with the agent. Refunding €840 to Anna's card." The summary line is said once when it opens.
- Narrow: under 260px of room inside the card the two keys stand one over another, full width, and Decline grows in from above.
- The card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.

Motion:
- Handed over, the dot sets off from the agent and travels to the person's end in 900ms on an ease that starts and lands gently (cubic-bezier(0.65, 0, 0.35, 1)), then waits there in amber. Handed back, it travels home the same way.
- The side that holds the job brightens and the other dims in 320ms.
- Keys change width by flex-grow on one curve (cubic-bezier(0.23, 1, 0.32, 1), 440ms); the one that leaves also fades in 140ms. A key's new words rise 6px into place in 320ms; the old ones go at once. A key whose words need a second line opens to it at an even pace over 440ms, never in one frame.
- Each block that comes or goes (the keys, the line) first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- The line under the packet types its words in, one letter after the other, in half a second at most, and a soft band of light crosses it while the agent works.
- Done, the title, the packet and the line fold away while the one-line summary opens in their place, so the card shrinks into it. Its disc grows in from 60% and the tick draws itself in as a stroke. The details open and close on the same drawer curve, and the chevron turns over in 320ms.
- Dismissed, the card fades and lifts 4px in 200ms (cubic-bezier(0.4, 0, 1, 1)), then leaves the page.
- The icon buttons name themselves beside them after a rest of 400ms under a mouse, at once from the keyboard, never under a finger.
- A press answers at once: the key gives 3%. With prefers-reduced-motion everything changes at once.

The rule that must not be broken: one press decides once. The same key turns from "Pick it up" into "Approve €840" and Decline grows in under the pointer, so the end of a double-click, a second Enter or Space within 400ms of the last press the card took, or a held key's repeat does nothing, on any key of the card, nor does a press while the request is still on its way.`,
  },
  'tool-permissions': {
    folder: 'tool-permissions',
    files: [
      { label: 'React', file: 'tool-permissions.tsx' },
      { label: 'CSS', file: 'tool-permissions.css' },
    ],
    prompt: `Build a "tool permissions" panel for an AI agent product.

A person sets what an agent may do on its own, tool by tool. Each tool is Allow, Ask or Off. When the agent wants to use a tool set to Ask, the request opens right in the panel, and "Always allow" changes that tool's row where the person can see it.

- One dark card. Title "What the agent may do", and a quiet pill in the corner that counts what the agent may do alone ("2 of 6 allowed"). While the agent waits for an answer the pill turns amber and reads "Asking you". Amber is the one accent, kept for that.
- The tools in three groups, each under a small grey name: Look things up (Search the web, Read orders), Change things (Edit an order, Issue a refund), Talk to people (Email a customer, Post in team chat).
- Each row: a small icon on a soft rounded square, the tool's name, a grey line on its reach under it ("Up to €500", "#support channel"), and at the right a three-way switch: Allow, Ask, Off. The switch is a sunk track with one raised piece that slides under the level in force. A tool that is off has its icon go grey.
- The request opens at the foot of the card, under the list and behind a hairline, so no switch moves when it comes or when it is answered. It starts like the tool's own row: the tool's icon, bare with no square behind it, and what the agent wants in a few words ("Email Anna Keller"). Under that, the thing itself in grey (the email's first lines) in a sunk, slightly darker field. Both wrap and are never cut, and a long web address breaks where it must: the person reads all of what they allow. No label or dot over it: the amber pill already says the agent is asking.
- Three answers in one row: "Deny" as a quiet text button at the left, and at the right two small raised keys, "Always allow" (dark) and "Allow once" (light, the safe pick). Where the three do not fit, the two keys share the row and Deny stands centred under them.
- Each request is answered once. The second click of a double click, a held Enter, any press within 400ms of the last one or of a new request coming up, and any press while the app still works on the answer are ignored, so nobody allows a request they have not read.
- Always allow: the request folds away, the email row's switch slides from Ask to Allow, the row lights up softly for a moment, and the pill counts one more ("3 of 6 allowed"). Allow once and Deny only fold the request away; nothing in the panel changes.
- ${lightOf('Allowed once', { climb: 170, from: "the card's foot, where Allow once was" })} Always allow has its lit row instead, and Deny has none.

Motion:
- The request makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- The switch's raised piece slides in 320ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)). It moves its own width plus the gap, so it lands exactly under the next word.
- A row changed by Always allow lights up in 200ms and fades back over 900ms.
- The corner's words rise 6px when they change.
- A press answers at once: a key gives 3%, the switch's words and the text button give 3%. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'confidence-threshold': {
    folder: 'confidence-fader',
    files: [
      { label: 'React', file: 'confidence-fader.tsx' },
      { label: 'CSS', file: 'confidence-fader.css' },
    ],
    prompt: `Build a "confidence threshold" control for an AI agent product.

A person sets how sure an agent must be before it acts alone. Below that line the agent sends the job to a person. The control shows the cost of each setting on the agent's own past decisions, live, as the person drags.

- One dark card. Title "When it refunds alone", and at the right in grey "Last 200 refunds".
- The centre is a chart of dots: one column for each percent from 50 to 100, one small dot (5px) for each past decision, stacked from the floor, 7px apart. Most stand high on the right (it is usually sure), with a long thin tail to the left.
- A dashed vertical line crosses the dots at the threshold, with a small tag on top ("85%"). Dots right of it are white: the agent would act alone. Dots left of it are amber: they would come to you. Amber is the one accent, kept for what waits for a person.
- Some decisions turned out wrong. Left of the line such a dot is an amber ring (you would have caught it). Right of the line it turns solid red with a soft glow: a mistake that would have slipped through.
- Under the chart, on the same scale, a hardware fader. A thin slot cut into the card, dark and sunk, with the light catching its lower lip; the slot is lit soft white right of the cap and faint amber left of it. Under the slot a ruler: a small tick every 2%, a taller one every 10% with "50%" to "100%" under it; the ticks right of the cap are lit.
- The cap is a raised block (26 by 38px), lit from above, with fine ridges across both faces and one white index line down its middle that glows a little. Held, it sinks 1px and a white edge lights round it.
- Under the fader, three counts in a row, each with a small dot of its colour and a grey label: "On its own" (white), "To you" (amber), "Would be wrong" (red; green when it is 0).
- The fader is a slider for the keys too: arrows move 1%, Page Up and Down 5%, Home and End to the ends. A screen reader hears the value and the three counts.

Motion, the part that makes it:
- On arrival every column grows from the floor, one dot on top of the other: each dot comes in at its place from 30% size in 320ms, 36ms after the one under it, all columns at the same pace. No sweep from left to right.
- Dragging, the cap, the line, the lit slot and the lit ticks sit under the pointer with no delay; only the first 110ms eases to the pointer. Every dot that crosses the line changes colour at once.
- A click or a key glides the cap and the line there in 440ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)), and the dots that change side turn in a ripple that climbs each column, 12ms a row.
- Each count rolls like a mechanical counter: every digit is a window on a strip of 0 to 9 that turns through the digits between, in 520ms (200ms while dragging).
- With prefers-reduced-motion everything changes at once.`,
  },
  'connect-a-source': {
    folder: 'connect-sources',
    files: [
      { label: 'React', file: 'connect-sources.tsx' },
      { label: 'CSS', file: 'connect-sources.css' },
    ],
    prompt: `Build a "connect a source" card for an AI agent product: the first step of an agent that reads a team's tools.

- One dark card with large round corners. Title "Connect your tools", and a quiet pill in the corner that counts what is connected, the count alone ("1 of 4": the title says what is counted, and a screen reader hears "1 of 4 connected"); only the digit rolls when it changes.
- ${glowOf('While a tool connects, and from the first one connected on', ', when Continue is pressed')}
- One row per tool (Docs, Drive, CRM, Tickets). A row: the tool's generic filled icon on a soft rounded square (grey at first, white from the moment it connects), the name with a small chevron right after it, and under the name one grey line on what the agent will look for there ("Personas, roadmaps, strategy"). At the far end one small raised key, "Connect". The key sits at the middle of the name and its line.
- The name is a button. Its chevron points down, is always there and turns over while open. It opens a grey box with no border under the row: "Reads" and "Never" as grey labels, their lines in one column ("Pages in Product and Research", "Edits or posts"). On a connected row the box ends with "Disconnect" in soft red, words only. Opening one row never closes another, so the name just pressed never jumps.
- Connect pressed: the same key becomes "Cancel" while it connects, and one soft light travels round the edge of the tile. Connected: the key closes its width and a small green disc with a check that draws itself grows in where it stood. The line under the name becomes a skeleton bar, then what it can read ("Read only, 214 pages"). Then that same line says what the agent looks for, shimmering and typed: "Looking for personas", then the next thing, and goes back to what it can read. No new line opens, so no row and no key under it moves while a source connects.
- A tool only an admin can connect: its key says "Ask an admin". Pressed, it becomes Cancel and a grey box opens under the row: a round badge, the admin's name and role, and a sunk field with the agent's ready one-line request, typed in, then editable, with a round send that is quiet when empty and white when there is something. Enter sends, but not a held one and not the Enter that picks a word (Japanese, Chinese). Sent: the box folds, the line reads "Asked Dana, today" in amber, a third line says what is missed until then ("Until then it can't see why deals are lost."), and the key becomes a quiet text button "Remind". Pressed, the line reads "Reminded Dana, just now" and the key goes. Amber is kept for what waits on the admin.
- A failed try: the tile turns a soft red, the line gives the reason in one line, and the key reads "Try again".
- Foot: one full-width white key, "Continue". It works from one source on. Pressed with none, it lights the rows one after the other, top to bottom, and moves focus to the first key. Pressed with one, it gives way in place to a line: a drawn check and "Starting with Docs".
- No greyed-out buttons anywhere: a key turns into the next thing it can do. Because it does, the second click of a double click, a held Enter and a press within 400ms of the key changing are ignored, or Connect would cancel itself.
- On a card narrower than 380px the tile gets smaller, the key goes under the words, in line with them, and a long line breaks instead of being cut. Under 300px every line holds two rows from the start, so no key moves when its words change. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- A key's new words rise 6px into place in 320ms and the key eases to its new width; the old words go at once.
- The line under a name hands over like a skeleton reveal: both layers fade across each other in place in 200ms ease-in-out, the one leaving going 2px soft. Nothing slides.
- The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- Boxes and the third line make their own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rise 6px into it; leaving, they fade in 140ms while the room closes in 320ms.
- The agent's words type in one letter after another, in half a second at most, while a soft band of light crosses them.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%. With prefers-reduced-motion everything changes at once.`,
  },
  'hand-over': {
    folder: 'hand-over',
    files: [
      { label: 'React', file: 'hand-over.tsx' },
      { label: 'CSS', file: 'hand-over.css' },
    ],
    prompt: `Build "hand over to a person" for an AI agent's chat: the agent reaches something it should not decide alone and offers to bring in a person from your side.

- One dark card with large round corners. A title ("Workspace move") and a quiet pill in the corner with how far the job has got ("2 of 4 moved"); only the digit rolls when it changes.
- Inside, the chat: the request in a grey bubble on the right, the agent's words plain on the left, typed in ("I moved Sales and Design. Field Ops needs an owner first, and picking one isn't mine to do."). The agent has no avatar.
- Under it, grey, "Want a person on this?" and two raised keys of exactly the same weight and width: "Bring in a person" and "Keep going".
- "Bring in a person" pressed: it takes the whole row while the other gives its room up, then opens into a grey box with no border in its place. At the top who is coming: a skeleton round mark and bar while the agent looks, then the person's round mark (initials on their own soft colour) and "Maya, onboarding specialist". Under it in faint grey "This goes with it, so nobody asks you again." and the brief: three short lines with small labels at the left ("Doing", "Stopped at", "Tried"). Each line is a field that looks like plain text until the pointer finds it, grows with its words and can be edited before it goes; on a touch screen, where no pointer finds it, it rests on that faint hover fill (white at 5%) and its words are 16px, or an iPhone zooms the page when it is tapped. One white key at the foot: "Send to Maya". The person is optional: while they are not known the who line keeps its skeleton, and the key says "Send the brief".
- Not sent: the person line gets a second line in red (#ff8a7e), "Not sent" (with no person yet, "Not sent" alone beside the skeleton mark), the brief stays editable, and the white key becomes "Try again".
- Sent: the person line becomes "Maya joins in about 2 min" ("Maya is on the way" when there is no time) with a soft ring breathing round her mark, the brief folds behind "Brief sent" with a chevron that points down and turns over when open, its lines read-only and out of the Tab order, and the white key becomes a plain "Cancel". Under the box a quiet strip shows the agent keeps working on what it can: "Moving Support while you wait" with a band of light through it, then "Moved Support", and the pill rolls to 3.
- Joined: the offer folds away. A faint line with her small mark says "Maya joined", then her messages in grey bubbles on the left under her name and mark, each held by a skeleton until it is written. The user's replies to her ("No, that's all. Thanks, Maya!") sit on the right in the same grey bubble as the request, so the whole talk stays in the card. The strip now stands right under "Maya joined", above the messages, and becomes "Agent is listening", with three small bars rising and falling, and a small key "Hand back": new messages come in below it, so the key never moves while she writes. A link with no space in it breaks to the next line in every bubble; nobody's words are cut.
- Handed back: the strip folds, a faint line says "Back with the agent", and the agent types one line on what she did ("Maya made Dana the owner, so I moved Field Ops."). The pill rolls to 4.
- Nobody online: the box shows a moon in a soft circle, "Nobody is online" and under it "Reply by tomorrow 10:00"; the key is "Leave it for the team", which folds everything to one quiet row with a green check, "Left for the team · Reply by tomorrow 10:00". A person who never comes is shown the same way: move from Sent to Nobody online.
- Left out when not given: with no cancel handler there is no Cancel key, with no leave handler no Leave key, and with no reply time neither "Reply by" nor its tail after "Left for the team".
- "Keep going" pressed: the offer folds to one quiet row, "No person on this", with a small key "Bring in a person".
- No greyed-out buttons anywhere: a key turns into the next thing it can do. Every pressable thing tints on hover. Each fact shows once; the calm states are the quietest.
- The white key turns into Cancel and back where it stands, so a press never undoes itself. One guard covers every key of the card: the second click of a double click, a held Enter or Space, a press within 400ms of the last press taken on any key, and a press within 400ms of the card moving to its next step are ignored.
- A key's label is never cut: when it does not fit beside the other key, the two keys stand one over another, full width and the same height; longer still, it takes a second line. The agent's strip line wraps rather than end in "…".
- On a card narrower than 380px the two keys stack (the one not pressed folds away under the other) and the brief's labels go above their lines, its words lining up with the person above. Size it by the card, not by the screen: a container query for the brief, and the keys by measuring their row.
- Keyboard and screen reader: when the key that holds focus goes away or folds shut, focus moves to the line that says what happened (the who line, "No person on this", "Left for the team", "Agent is listening", "Back with the agent"), never onto a key, and Space there does not scroll the page. While the agent looks, and until there is a person (except in Not sent), the skeleton line says "Looking for someone online" to a screen reader. The chat is a polite log that fills a moment after it opens, so messages already written are read too, each led by who wrote it ("Maya:", "You:"). One hidden status line says each change once: how far the job has got, "Maya joined", what the agent finished meanwhile ("Moved Support") and, once handed back, the agent's line on what she did.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The pressed key takes the row in 440ms on that curve; the other fades in 140ms as its room closes. The box then opens under the key's place on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its rows rise 6px into it.
- Skeleton to words, and any line that changes in place: both layers fade across each other in 200ms ease-in-out, the one leaving going 2px soft. Nothing slides. The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- The agent's words type in one letter after another, in half a second at most. The person's messages and the user's replies rise 6px in.
- The pill's digits roll the way the whole number went: 9 to 10 comes in from below, though its last digit falls.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%. With prefers-reduced-motion everything changes at once.

Never let one press of the key undo what it just did.`,
  },
  'found-for-you': {
    folder: 'found-for-you',
    files: [
      { label: 'React', file: 'found-for-you.tsx' },
      { label: 'CSS', file: 'found-for-you.css' },
    ],
    prompt: `Build a "found for you" card for an AI agent product: the agent shows what it found in a team's connected tools, one finding at a time, before it relies on any of it.

- One dark card with large round corners. Title "Found for you", and a quiet pill in the corner that says which finding is on show ("2 of 5"); only the digit rolls when it changes.
- A finding leads with what a person needs first: what it is in small grey ("Personas"), then one line on why the agent picked this doc, in white at 15px, which fades in with the rest of the card and is never typed ("Newest of 3 docs about personas"). Under it one grey box with no border: two or three lines from the doc word for word, in curly quotes, near-white at 14px so they read easily, and under them a quiet line with the doc's generic filled icon on a tiny square, its name and its age ("Personas 2026 · edited 3 days ago") and a chevron. Pressed, that line opens where the doc lives and who edited it last; nothing else about the doc is on show.
- Two keys of exactly the same weight and width under it: "Use this" and "Not this", small raised keys 40px tall, each led by a small grey line icon (a check, a cross).
- "Use this" pressed: it takes the whole row while the other gives its room up, then the key itself opens into a grey box in its place: "Keep it in sync?" typed in at the top, and two rows to press, "Follow this doc" ("Changes there show up here") and "Copy once" ("Takes it as it is today"). A pressed row draws a green check at its far end.
- "Not this" pressed: it takes the whole row the same way, and the finding is set aside.
- Settled: the finding folds into one quiet line, a small icon, the kind in white and the rest in grey ("Personas, from Personas 2026, in sync"), and one small key at the far end, "Change", that brings the finding back as it first stood, keys and all. No menu of choices on the line. The next finding rises in under it.
- Two docs disagree: the kind, then "Which one is the source of truth?", then both docs as equal rows to press, each with its lines word for word and, under them, its name and age. Only the exact words or dates that differ are marked with a soft amber wash and pale amber words on it, at 7 to 1 or more ("€45" against "€39", "1 April" against "1 January"). At rest both look like raised keys. One press and that row stays pressed into the card: darker than the card, a shadow inside its top edge, 1% smaller, its words full white, a small white check drawing itself in its top-right corner (14px, its room on the first line kept at all times, so the words never wrap again). The other lies flat and goes grey, its marked words too, and its age becomes "ignored". Then the finding folds to "Pricing, from Pricing 2026, Sales playbook ignored". Amber is kept for the words that differ.
- Nothing found: a search icon in a soft circle, "No strategy doc found", and two equal keys, "Point me to it" and "Skip for now", led by a search icon and a skip icon. "Point me to it" takes the row and opens into a search field in its place, with a cross to close it and up to three docs under it; picking one brings it in where the search stood and asks "Keep it in sync?". "Skip for now" folds to "Strategy, skipped for now".
- One press gives one answer: the second click of a double click, a held Enter and a press within 400ms of the keys changing are ignored, since what comes next lies under the same pointer. In the search, the Enter that picks a word (Japanese, Chinese) does not pick a doc.
- While the agent reads a doc that has just come in, a skeleton holds the place of its why line, its quote, and the doc's name and age. It is exactly as tall as the words: lay them out unseen under it, one bar for each full line and a shorter one on the last, so nothing moves when they come.
- No greyed-out buttons anywhere: a key turns into the next thing it can do.
- On a card narrower than 380px the quoted words get smaller. At any width a doc's name wraps, never cut. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The pressed key takes the row in 440ms on that curve; the other fades in 140ms as its room closes. The box then opens under the key's place on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its rows rise 6px into it.
- A settled finding closes while its line opens and the next finding opens under it, all on the drawer curve in the same 440ms, so the card goes straight from the one height to the other and never holds two findings at full height. The next finding rises 6px and fades in, in 440ms.
- The search eases open and shut too: its key fades where it stands as the box opens over it, and a picked doc takes the search's place while the room eases between the two heights (440ms, the drawer curve). The card never changes height in one frame.
- Skeleton to words: both layers fade across each other in place in 200ms ease-in-out, the one leaving going 2px soft. Nothing slides. The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- The agent's words type in one letter after another, in half a second at most.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%, a row shrinks to 0.99. With prefers-reduced-motion everything changes at once.`,
  },
  'while-you-were-away': {
    folder: 'while-away',
    files: [
      { label: 'React', file: 'while-away.tsx' },
      { label: 'CSS', file: 'while-away.css' },
    ],
    prompt: `Build a "while you were away" card for an AI agent product: the card a person sees when they come back after the agent has worked on its own.

- One dark card with large round corners. Title "While you were away", and a quiet pill in the corner with how long they were gone ("3 days").
- First, one sentence from the agent on what matters, typed in, white at 15px: "Personas changed: Ops lead was added. 2 specs now cite it."
- Then three rows, one per tier of risk: "Did on its own", "Can still be undone", "Waits for you". A row: a generic filled icon in a soft round disc, the name, under it in grey the latest change in that tier, and at the far end the count and a chevron. The count and chevron sit at the middle of the two lines. "Waits for you" is the only amber on the card: its disc and its count.
- The whole row is a button. Its chevron points down, is always there and turns over while open. A row stays open until it is pressed again: were it to fold as another opens, the row just pressed would jump. Open, the latest-change line steps aside, since the list says it.
- A row opens to a grey box with no border right under it: one change per item, newest first, with an inset hairline between them. Each item: what changed in one line ("Moved 4 tickets to the Ops board"), and under it in faint grey what set it off and when ("Triage rule changed by Lena · Sat 14:12"). Where undo is still open, a small raised key "Undo" with an arrow sits at the far end, at the middle of both lines. A long list shows four and ends in a quiet "Show 10 more" with its own chevron.
- Undo pressed: the count rolls down by one, the item folds to its first line, which goes quiet, and the key's word becomes "Redo" while its arrow turns round. Redo puts it back.
- The waiting item opens with two raised keys of exactly the same weight and width under it, "Approve" and "Decline". The pressed one takes the row while the other gives its room up, then the pair folds away and the row's name becomes "Approved by you" (or "Declined by you"); the amber leaves the card and the disc shows a plain check or cross. With several waiting, the keyboard goes on to the next one, so each is answered by a press of its own: the second click of a double click, a held Enter and a press within 400ms of the last one on that change are ignored. While the app answers, a spinner stands where the pressed key's words were, and both keys wait.
- Foot: one full-width white key, "Mark as seen". Pressed, the sentence, the other rows and the key fold away. If something still waits, only its row stays, until it is answered. Once nothing waits, the card eases down to one quiet line: a green check that draws itself and "All caught up", typed in, and the pill steps aside.
- Nothing happened: the title and one grey line, typed in, "Nothing changed since Friday". No pill, no rows, no key. The calm card is the quietest one.
- While the agent puts the summary together, a skeleton holds the place of the sentence, each latest-change line and each count.
- No greyed-out buttons anywhere: a key turns into the next thing it can do. Every pressable thing tints on hover. Each fact shows once.
- On a card narrower than 380px the discs get smaller and the latest-change line breaks instead of being cut. Size it with a container query on the card, not by the screen.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- Lists, lines and the foot make their own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rise 6px into it; leaving, they fade in 140ms while the room closes in 320ms. The card folding down to "All caught up" is the same fold.
- Skeleton to words, and any word that changes in place (a tier's name, Undo to Redo): both layers fade across each other in 200ms ease-in-out, the one leaving going 2px soft, the one coming sharpening from 2px. Nothing slides. The skeleton is a 12px round bar with a slow light through it (a 25/50/75 gradient at 200% width, 2.4s).
- A count rolls: only the digit that changes moves, in from below when it rises and from above when it falls.
- The pressed answer takes the row in 440ms; the pair folds a second after the press.
- The agent's words type in one letter after another, in half a second at most.
- Hover tints only on devices that hover. A press answers at once: a key gives 3%, a row shrinks to 0.99. With prefers-reduced-motion everything changes at once.`,
  },
  'stop-to-a-safe-state': {
    folder: 'safe-stop',
    files: [
      { label: 'React', file: 'safe-stop.tsx' },
      { label: 'CSS', file: 'safe-stop.css' },
    ],
    prompt: `Build a "stop to a safe state" card for an AI agent product.

An agent works through a batch, one item at a time. A stop that cuts it off mid-item can leave a record half-changed. This stop finishes the item in hand, says where things stand, and lets the person go on or go back.

- One dark card. A title ("Plan change"), a quiet pill in the corner ("Running", "Stopped", "Undone", and "Done" in green; "Stopping" and "Undoing" are said by the key alone, so the pill keeps the state before them), and under the title, in grey, what the run does ("Moving customers to Pro annual"). No amber and no red anywhere: a stop is not an alarm.
- ${glowOf('While the agent runs, stops or undoes')}
- The centre of the card is one slim bar cut into cells, one for each item (12 here): 6px tall, rounded ends, 4px between them. A cell that is not started is a faint track. The one in hand fills from the left at an even speed as progress is reported. A finished one is flat soft white. The bar is a reading, not a control: no gradient, no shadow, nothing raised, so it never looks like a key. Cells suit up to 24 items; past 24 they join into one bar of the same look, filled to the share that is done.
- Under the cells, one row that never wraps. While it works: at the left the item in hand in shimmering grey ("Moving Anna Keller"), at the right the count ("7 of 12"), where only the digit that changed moves. A name too long for the row ends in "…" before the count, which keeps its room, and the whole name shows on hover.
- At the foot, one full-width key: a small square and "Stop". It is a raised key: a soft gradient lit from above, a fine light edge on top, a short soft shadow.
- Stop pressed: the key keeps its look and only its words change ("Stopping"), the line reads "Finishing Anna Keller first", and that cell fills to its end. Nothing else starts.
- Stopped: the row under the cells becomes the summary, placed like a legend. At the left, under the lit cells, in white: "8 moved". At the right, under the empty ones, in grey: "4 not started". Words too long for the row both end in "…", in step. Under the keys, one grey line: "Nothing was left half-done." It sits under them so the keys stay where the pointer is while it comes and goes.
- The key comes back up as "Resume" (its square turns into a triangle) in the same place and at the same width, so it is where the pointer left Stop. A second key of the same size and weight opens under it, 8px down: "Undo the 8". A label too long for its key ends in "…", and its mark stays in place.
- Resume: the Undo key folds away, the first key reads "Stop" again, and the run goes on to "Done".
- Undo: the Resume key folds away, the Undo key moves up into its place and its words change ("Undoing"), and the lit cells drain back to empty, the last one first, while the line names each item ("Putting back Sofia Rossi") and the count at the right says what is left ("5 left"), so a falling number never reads as progress. At the end the keys fold away and the line reads "8 put back"; the pill already says "Undone". A card drawn straight on Undone, that never saw the stop and is given no count, reads "Everything was put back." instead.
- Leave out the undo handler when finished items cannot be put back: then there is only Resume.
- One key is Stop, then Stopping, then Resume, and the stop lands by itself, so the end of a double press on Stop must not resume the run, and on Resume must not stop it again: ignore the second click of a double click, a held key's repeats, and any press within 400ms of the last press or of the key changing its meaning.
- Keyboard: Tab reaches each key in reading order, with a 2px ring at 50% white, 2px out. When a key that holds focus folds away, for whatever reason, focus moves to the pill (focusable, no ring), never to the page, and a Space pressed there does not scroll the page.
- Screen reader: the pill is the one status line. Past its word it carries hidden words, said once as each state lands: "Stopped. 8 moved, 4 not started. Nothing was left half-done.", "Undone. Everything was put back.", "Done. 12 moved". The items in between are not read out.
- Width: the card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.

Motion, the part that matters here:
- A cell's fill moves at an even speed between two reports of progress (200ms, linear), so it glides instead of stepping. A drained cell empties the way it filled.
- A key opens and folds away by its height on one curve (cubic-bezier(0.23, 1, 0.32, 1), 440ms); the one that leaves also fades in 140ms. Text on a key swaps with a 6px slide while the key's label eases to its new width.
- When the line under the cells says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- Each block that comes or goes (the promise line, the keys) first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- A press answers at once: the key shrinks to 0.97 and its shadow closes up. Nothing bounces or runs past its place.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

The rule that must not be broken: a stop never cuts an item off halfway. It lands only between two items.`,
  },
  'dry-run-preview': {
    folder: 'dry-run',
    files: [
      { label: 'React', file: 'dry-run.tsx' },
      { label: 'CSS', file: 'dry-run.css' },
    ],
    prompt: `Build a "dry-run preview" card for an AI agent product.

Before an agent changes hundreds of records, it rehearses on the real data and shows what would happen. The person sees the size of the change and a sample of it, then decides.

- One dark card. Title "Dry run", and in the corner a quiet pill that reads "Rehearsing", then "Nothing changed yet", then "Running for real", then "Done" in green. Under the title, in grey, what the agent was asked to do ("Archive tickets older than 90 days").
- ${glowOf('While it rehearses, and while it runs for real')}
- One large number, at the left, 40px semibold with tabular figures, is what the card is about. While the agent rehearses it counts up from 0, fast at first and slow at the end, over shimmering words ("Checking tickets"). Then the words become "tickets would be archived".
- From the moment the number starts to count, a grey box with no border sits under it with a skeleton of the records: bars where the words will be, row for row, with a slow light passing through them (2.4s). Only the records get a skeleton, nothing else.
- When the rehearsal ends, the skeleton and the records cross-fade in place: 200ms, ease-in-out, the layer on its way out going 2px soft as it fades. Nothing slides: every word appears exactly where its bar was. Both layers share one cell, so the box does not change size. The amber line and the buttons open with it.
- The box holds two real records, each with its name, its state now in grey, a small arrow icon, and the state it would get in white. A third row in faint text says how many more there are ("and 1,199 more"). Never more than two records.
- One amber line in a tinted box says what the run would leave alone and why ("3 more got a reply this week. They would be left alone.").
- Two buttons side by side with exactly the same weight and width: "Run for real" and "Cancel". They are raised keys: a soft gradient lit from above, a fine light edge on top, a short soft shadow. Pressed, a key gives 3% and its shadow closes up.
- Run for real: the buttons fold away, a thin bar opens under the number, and the same number counts up again from 0 over "archived so far". The bar moves at an even speed between two reports of progress.
- Done: the bar and the samples fold away. What stays is the number over "tickets archived" and the line about what was left alone, now in plain grey ("3 with a reply this week were left alone.").
- Cancel: everything under the title and its grey line folds away, the pill reads "Cancelled" and one line says "Nothing was changed."
- ${oncePerPress('Both keys', true)}

Motion, the part that matters here:
- Each block first makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces or runs past its place.
- Text that changes swaps with a 6px slide, the old one leaving upward faster than the new one arrives, and its box eases to the new width. The one exception is the line under the count: when the line says something new, the old words go at once and the new ones type in, one letter after the other, in half a second at most.
- Every state change is a transition, so it can turn round mid-way. Hover tints only on devices that hover.
- With prefers-reduced-motion the number jumps to its value and everything else changes at once.`,
  },
  'approval-inbox': {
    folder: 'approval-inbox',
    files: [
      { label: 'React', file: 'approval-inbox.tsx' },
      { label: 'CSS', file: 'approval-inbox.css' },
    ],
    prompt: `Build an "approval inbox" for an AI agent product: one place for everything that waits for a person.

Requests scattered over chats and emails get approved without being read. One pile, one request at a time, gets read.

- No outer card. A title ("Waiting for you") with the count beside it in a small amber pill, and a quiet "Show all" button with a chevron at the right.
- Under it a stack of dark cards. Only the one in front shows its words: a round icon, the action ("Refund €1,240.00 to Northwind Ltd"), why it waits in grey ("Over your €500 limit"), and two buttons side by side, "Approve" and "Decline", with exactly the same weight and width. With one line each a card is 124px tall. A longer title or reason wraps, never cut, and its card grows by those lines: measure the words, and let the cards behind take the height of the one in front.
- Two more cards show as slivers under the front one, each 10px lower, 5% smaller and a shade darker. Any further ones wait unseen.
- The buttons and the cards have depth: a soft gradient lit from above, a one pixel light edge at the top, and a soft shadow under them. A pressed button gives 3% and its shadow closes up.
- A decision lifts the front card off the pile (up 24px, a little smaller, fading) while every card behind moves up one place and the new front card gets its words. The count drops, the new number falling in from above.
- No swipe to decide. A risky action should take a deliberate click.
- "Show all" spreads the stack into a list, every card with its own buttons, so they can be decided in any order. The same button, now "Stack", gathers them again.
- In the list a decided card keeps its place, as tall as it was: its surface sinks into the page, its title goes grey, and "Approved" or "Declined" stands where the keys were, with Undo at the right on the latest one. So the next card's keys never slide under the pointer. The gaps close together once the pointer and the keyboard have been out of the list for 300ms, or when the list is folded; on a touch screen, once something outside the list is touched.
- However many wait, each card in the list lies over the one after it and inside the list's own layer, so the last one can be pressed too.
- One press decides one request: the second click of a double click, a held Enter, and any press on Approve, Decline or Undo within 400ms of the last one or of a new card coming to the front are ignored.
- After a decision in the stack, or once the list's gaps have closed, a quiet line opens under the pile: "Approved Refund €1,240.00 to Northwind Ltd" with "Undo" at the right as a small raised key (28px, radius 8) with an undo icon. Undo puts the card back the way it left. Offer it only for as long as the action can really be taken back.
- With nothing left, the pile's room shows a green check that draws itself, "All clear" and "Nothing waits for you".
- A card is decided once the app has carried it out. Until then a small spinner stands in place of the pressed button's words, that card takes no second press, and the other cards still answer. A request that fails leaves the card waiting, to be decided again. Undo waits too, with the spinner in place of its icon.
- After a decision the keyboard focus moves to the same button on the next card.

Motion, the part that matters here:
- Every card's place comes from one number, how many cards stand before it, so the stack, the list and a decision are all the same transition and can turn round mid-way.
- What arrives or settles eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), about 440ms). Nothing bounces or runs past its place.
- What leaves is shorter (200 to 320ms).
- The height of the pile follows a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'thinking-line': {
    folder: 'thinking-line',
    files: [
      { label: 'React', file: 'thinking-line.tsx' },
      { label: 'CSS', file: 'thinking-line.css' },
    ],
    prompt: `Build a "thinking line" for an AI chat: the one line that shows while the agent works, before it answers.

A wait with nothing on screen looks broken. A wait that says what is happening looks like work.

- One line in the agent's place in the chat, not a card: a small mark, a few words, the seconds so far in faint text, a small chevron that points down and turns over while the trail is open. The whole line is one button that opens the trail.
- The mark is a small brain seen from the side, drawn in dotted lines (about 24 by 20 pixels): the outline with its lobes and stem, and two folds inside, the dots about two widths apart so it stays light, with a wave of light passing through the lines one after the other. When the agent is done the brain shrinks away and a check draws itself in its place.
- The words name the step in progress ("Looking up Anna Keller's orders") and a soft band of light crosses them, then rests. Before the first step has a name they read "Thinking".
- When the step changes, the old words go at once and the new ones type in, one letter after the other, in half a second at most, while the line eases to the new width, so the seconds and the chevron glide instead of jumping.
- The seconds tick up, and only the digit that changed moves.
- A click opens the trail under the line: one row per step with a mark, the words, and the seconds it took in faint text. Finished steps have a small drawn check, the live one a pulsing dot and the band of light. A short rail joins one mark to the next and is drawn when the next step arrives. A new step first makes its own room, then its words rise into it. While the trail is open the line itself reads "Thinking".
- The line is the agent's only mark in the chat: no logo or avatar beside it.
- Stop is a real button with its word on it, a small square and "Stop" on a raised key, at the far end of the row. It never moves, whatever the words of the line do. Stopped, the line reads "Stopped after 4s" and the step that was cut off gets a hollow ring.
- While the agent thinks, the open trail is about now: it shows the step in progress and the one finished before it. Older steps tuck away behind one faint row, "2 earlier steps", which opens them. Once the agent is done, the trail shows every step.
- Done, the words become "Thought for 7s", the seconds close up into them, and the answer starts under the line. The trail stays one click away.

Motion, the part that matters here:
- Everything that arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1), 320 to 440ms). Nothing bounces or runs past its place.
- What leaves is faster than what arrives (about 140ms).
- Text moves 6px and fades. No blur, no scale on text.
- The trail opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and its rows come in one after the other, 36ms apart. Closing takes 320ms and the rows go at once.
- A press answers at once: the line dips to 99% of its size for as long as it is held.
- Hover tints only on devices that hover. Every state change is a transition, so a second click mid-way turns it round instead of restarting.
- With prefers-reduced-motion there is no band of light, the wave stands still and everything else changes at once.`,
  },
  'decide-first': {
    folder: 'decide-first',
    files: [
      { label: 'React', file: 'decide-first.tsx' },
      { label: 'CSS', file: 'decide-first.css' },
    ],
    prompt: `Build a "decide first, then reveal" review card for an AI agent product.

A person who sees the agent's answer first tends to go along with it. So ask for their call first, then show the agent's, and make any difference plain.

- One dark card. Its title is what is being decided ("Refund request"), with a round icon before it and the place in the queue in a corner pill ("3 of 12"). No second title above it.
- Under it one quiet grey box with no border that holds everything to decide by, each fact with its name: "Customer" Anna Keller, "Amount" €48.00, "Bought" 41 days ago, and last the rule, "Policy" Refunds within 30 days, next to the fact it judges. Names in grey in one column, values in white in the next, so the values line up. No facts strung on one line with dots between them.
- "Your call", in white and semibold so it reads as a heading and not as one more fact: two or three buttons side by side with exactly the same weight and width. None is the primary one. A long label takes a second line; it is never cut.
- Before the person picks, the card shows nothing of the agent: no label, no placeholder, no hint of how long its answer is. In a real product the answer is held back on the server until the person decides.
- Once the person picks: their button turns solid with a check and grows over the whole row, and the other choices fold away under it. Room opens under it and "Agent's call" rises in: its pick in semibold, "High confidence" at the right, and one or two sentences of why.
- Same call: keep it quiet. The agent's pick is not written out again. "Same as yours" in green stands at the right of "Agent's call", only the reason shows under it, and one row says what was done ("Refund sent"), with no second line.
- Different call: an amber box opens. "You differ", then "You said Decline. It says Refund.", then two equal buttons: "Keep Decline" and "Switch to Refund". The second click of a double click, a held Enter and a press within 400ms of the box opening are ignored, so nobody settles it before they have read it. After that answer the box folds into a row that records whose call stood ("Declined", "Your call, against the agent's. Logged for review.").
- The last row says what was done, so it shows only once the app has done it. Until then a small spinner stands in the pressed button: in place of the check when the calls agree, in place of the words on "Keep" or "Switch". If it fails, nothing was done and the buttons can be pressed again.
- A decision belongs to its request. When the next request takes the card, it starts with nothing decided and nothing of the agent on it.

No dot before the amber label.

${MOTION}`,
  },
  'autonomy-dial': {
    folder: 'autonomy-dial',
    files: [
      { label: 'React', file: 'autonomy-dial.tsx' },
      { label: 'CSS', file: 'autonomy-dial.css' },
    ],
    prompt: `Build an "autonomy dial" for an AI agent product.

One control sets how much the agent does without asking, and the list under it shows what that means for each kind of action. A setting nobody can picture is a setting nobody trusts.

- One dark card. Its title is "Autonomy", with the agent's name in quiet text at the right.
- A round knob in the middle with a ring of fine ticks around it, open at the bottom. Four stops on the ring, each with its name beside it: "Suggest", "Ask first", "Act and tell", "On its own".
- The knob looks like a thing you can hold: a soft gradient lit from above, a sunk face in its middle, a fine grip around its edge and one white mark. The light stays put; only the mark and the grip turn.
- Press anywhere on the knob or the ring and the mark sweeps to the nearest stop while the ticks fill behind it. Keep holding and turn: the mark follows the pointer; let go and it settles on the nearest stop. Every move is one smooth ease of about 640ms, with no bounce and no run past the mark. On arrival the knob starts at zero and fills to its level in one slower glide, 1.2s with a soft start and a long gentle landing (cubic-bezier(0.45, 0.05, 0.2, 1)), never a flick that brakes hard. A click on a stop's name goes there too. Arrow keys move one stop, Home and End go to the ends.
- The knob shows it is held: under the pointer it brightens a little; held, its edge gets a crisp light ring, the grip and the mark light up, the mark grows and the shadow tightens as if pressed. No glow.
- The ticks light up from the start of the ring to the knob's mark. The sunk face shows the level as a large number between "Level" and "of 4". The number rolls like a counter: going from 1 to 3 it passes 2, in step with the knob, and its window fades at the top and bottom so no digit is cut by a hard edge.
- Under the knob, one sentence says what the level means, starting with its name in white.
- Then one row per kind of action ("Draft replies", "Send emails", "Refund up to €50", "Delete records") with what happens to it at this level at the right, a small icon before the words: "You do it" faint, "Asks you first" in amber, "Tells you after", "On its own". When the knob moves, only the rows that change move.
- The words at the end of a row are a button with a small chevron. It opens a menu under it with the four choices, each with its icon; the one in force has a check, and the one the dial's level gives is marked "Level 3" in faint text. Picking another sets that action by hand: the row then says "Set by you" in faint text before the button and keeps its choice when the dial turns. Picking the one marked with the level hands the action back to the dial.
- The menu opens and behaves like a good select: it grows from the corner at its button (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way in 150ms. The keyboard stays on the button: Up and Down open it and move through the choices, wrapping at the ends and skipping locked ones; Home and End jump; typing the first letters jumps to a choice; Enter or Space picks; Escape, Tab or a press outside closes it. The pointer and the keys share one tinted highlight, the choice in force keeps the tint too, and only the keys draw a ring. With no room under the row it opens above.
- An action that cannot be undone asks at every level, the highest one too. In its menu the freer choices are dimmed with a lock, and a line at the foot says why: "Deleting cannot be undone, so it always asks first."
- ${oncePerPress("The stops' names and each row's button")} The knob, the arrow keys and the menu's choices take every press.

${MOTION}`,
  },
  'autonomy-rail': {
    folder: 'autonomy-dial',
    files: [
      { label: 'React', file: 'autonomy-dial.tsx' },
      { label: 'CSS', file: 'autonomy-dial.css' },
    ],
    prompt: `Build an "autonomy rail" for an AI agent product.

One control sets how much the agent does without asking, and the list under it shows what that means for each kind of action. It is a knob that rolls along a rail, for a panel or a sidebar with little height to spare.

- One dark card. Its title is "Autonomy", with the agent's name in quiet text at the right.
- A dark groove as wide as the card, 40px tall with fully round ends, holds a row of fine ticks with a taller one at each of four stops. The ticks are lit from the start of the rail up to the knob.
- A round knob, 56px, rides in the groove and stands a little proud of it: a soft gradient lit from above, a fine grip ring, a sunk face with the level's number, and one small white mark at its foot. The number rolls like a counter: going from 1 to 3 it passes 2, and its window fades at the top and bottom so no digit is cut by a hard edge.
- The knob rolls: its grip and its mark turn one full turn from each stop to the next, so the mark always lands pointing down at the name under it. The light on the knob stays put. Press anywhere on the rail and it rolls to the nearest stop, drag and it follows the pointer, let go and it settles. Every move is one smooth ease of about 640ms, with no bounce. On arrival it rolls in from the start in one slower glide, 1.2s with a soft start and a long gentle landing (cubic-bezier(0.45, 0.05, 0.2, 1)). A drag across the rail still scrolls the page. Arrow keys move one stop, Home and End go to the ends.
- Under the rail each level's name stands under its stop ("Suggest", "Ask first", "Act and tell", "On its own"), the first and the last kept to the ends of the rail, the one in force in white. A click on a name goes there.
- Under the names, one sentence says what the level means. On a card too narrow for four names in a row, the names go and the level's name, in white, leads the sentence.
- Then one row per kind of action ("Draft replies", "Send emails", "Refund up to €50", "Delete records") with what happens to it at this level at the right, a small icon before the words: "You do it" faint, "Asks you first" in amber, "Tells you after", "On its own". When the knob moves, only the rows that change move.
- The words at the end of a row are a button with a small chevron. It opens a menu under it with the four choices, each with its icon; the one in force has a check, and the one the rail's level gives is marked "Level 3" in faint text. Picking another sets that action by hand: the row then says "Set by you" in faint text before the button and keeps its choice when the knob moves. Picking the one marked with the level hands the action back to the rail.
- The menu grows from the corner at its button (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way. The keyboard stays on the button: Up and Down open it and move through the choices, skipping locked ones; Enter or Space picks; Escape, Tab or a press outside closes it.
- An action that cannot be undone asks at every level, the highest one too. In its menu the freer choices are dimmed with a lock, and a line at the foot says why: "Deleting cannot be undone, so it always asks first."
- ${oncePerPress("The names under the rail and each row's button")} The rail, the arrow keys and the menu's choices take every press.

${MOTION}`,
  },
  'source-linked-claims': {
    folder: 'sourced-answer',
    files: [
      { label: 'React', file: 'sourced-answer.tsx' },
      { label: 'CSS', file: 'sourced-answer.css' },
    ],
    prompt: `Build a "source-linked claims" answer for an AI chat.

An answer is only as good as what backs it. Tie every claim to the passage it came from, and say plainly when a line has nothing behind it.

- The answer is plain text, typed out with a caret. After each claim sits a small numbered chip, drawn in line with the text, with as much air over it as under it inside the claim's highlight. Sources are numbered in the order the answer first uses them.
- Hover a claim, its words or its chip, to peek at its source; the peek closes 220ms after the pointer leaves, and stays while it is on the card, so the link can be reached. Click the claim to keep the card open. A second click on the claim, Escape, or a click outside closes it. The card has no close button.
- While a card is open, its claim is lit in the text so the eye ties the sentence to the proof.
- The card hangs right under its chip, kept inside the answer's width: an icon in a tinted square, the file or system ("Q3 report.xlsx"), where in it ("Summary sheet, row 12"), the passage word for word in a grey box with the part that carries the claim lit up, and an "Open source" link.
- A line the agent could not back gets a dashed amber underline and an amber chip that reads "No source". Its card says "Nothing it read says this. Treat it as an opinion until it is checked." and offers "Ask it to check".
- Under the answer: "Checked against 3 sources" and, in amber, "1 line has no source", which opens that line's card. The line holds its room unseen while the answer types, so nothing moves.

Motion: the answer types at 12ms a letter, the card drops in 4px from its chip (200ms), and the line under the answer fades in with a 6px rise (440ms). Honour prefers-reduced-motion.`,
  },
  'risk-tiered-approval': {
    folder: 'risk-tiers',
    files: [
      { label: 'React', file: 'risk-tiers.tsx' },
      { label: 'CSS', file: 'risk-tiers.css' },
    ],
    prompt: `Build a "risk-tiered approval" panel for an AI agent product.

People approve almost everything they are asked and rarely read it. So ask less: sort every action the agent takes into a tier, and stop only for the risky one.

- One dark card. Its title counts the day's actions ("Today, 41 actions") and a corner pill reads "Running", steps aside while an action waits (the amber box below says so), and comes back as "Done" in green.
- Two quiet rows for the tiers that never stop: "Ran on its own" and "Told you after". Each has a round icon, the latest action in that tier as its second line, and a count at the right that ticks up as actions land. When a count changes only the digit that changed rolls, in the row and in the title; the latest action fades across to the next one in place. Nothing else moves.
- When a risky action arrives, a box opens under the rows, the card's grey tinted 9% with amber: the label "Waits for you" in amber, the action in full, wrapped and never cut ("Refund €1,240.00 to Northwind Ltd"), then the rule that stopped it ("Over your €500 limit").
- Two raised dark keys side by side (40px, radius 12), "Approve" and "Decline", with exactly the same weight and width. Neither is the light one.
- What is at stake hangs under the box on a strip of the same shape: "Cannot be undone", centred, in red on a faint red tint. The amber box sits on it, raised, with a soft shadow that falls on the strip.
- One press decides, once: the second click of a double click, a held Enter, a press within 400ms of the box opening and any press on either key while the app still works on the answer are ignored.
- After a decision the amber box folds away and a third row takes its place: "Approved by you" with what happened, or "Declined by you" with "Nothing was sent".

No dot before the amber label, no dots in the pill.

${MOTION}`,
  },
  'undo-window': {
    folder: 'undo-window',
    files: [
      { label: 'React', file: 'undo-window.tsx' },
      { label: 'CSS', file: 'undo-window.css' },
    ],
    prompt: `Build an "undo window" bar for an AI agent product.

The agent has just done something on its own. The bar says so and gives the person a short time to take it back.

- One dark bar: a round dial at the left, two lines of words, one button at the right.
- The words say what was done in the past tense ("Refund sent to Anna Keller") and the one detail that matters ("€48.00 to Visa ending 4421").
- The dial is a ring that drains over ten seconds with the seconds left in its middle.
- The clock stops while a mouse pointer or the keyboard focus is on the bar. A tap on a phone does not stop it. It also stands still while an undo is being carried out, so the window never closes under it.
- "Undo" is the only button: a small raised key (28px, radius 8) with an undo icon. Pressing it swaps the words to "Refund undone" and "Nothing left the account", the dial to an undo icon, and the key to "Redo" with a redo icon, which opens a new window. The key turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored.
- When the window runs out, the dial becomes a green check, the second line reads "Can no longer be undone", and the button's column closes so the words take the room. Never leave an Undo button that no longer works.
- On a narrow bar (366px or less, as on a phone) the dial is 28px with its number in 12px, and Undo and Redo drop their icons, so the words keep the room.

${MOTION}`,
  },
  'clarifying-question': {
    folder: 'clarifying-question',
    files: [
      { label: 'React', file: 'clarifying-question.tsx' },
      { label: 'CSS', file: 'clarifying-question.css' },
    ],
    prompt: `Build a "clarifying question" block for an AI chat.

When a request can mean more than one thing, the agent stops before it acts and asks one question.

- The question is the agent's own line in the chat, typed out with a caret.
- Under it, one dark card with three rows at most: up to two real choices and a search.
- Each choice has a round mark with initials, a name, and the one detail that tells it from the other ("Finance, emailed last week").
- The third row ("Someone else") turns into a search field when picked. The two choices stay above it and stay clickable. The field has a bare 28px close button at the right, named "Close search" beside it under the pointer; Escape and a click outside close it too. Its type is 16px on a touch screen, so a phone does not zoom in.
- Typing drops a panel under the card with up to four matches from everyone else: round mark, name with the typed letters in white, team at the right. Up and Down move and wrap at the ends, Enter picks. The pointer and the keys share one tinted highlight; only the keys draw a ring. The panel grows from its top corner (scale 0.95 to 1 with a fade, 150ms, a fast ease out) and leaves the same way in 150ms. Key hints in the panel's footer are drawn icons, not typed arrows.
- No match: the panel shows an icon in a soft circle, "No one called “zed”" with no full stop, and a "Clear search" link under it.
- Number keys 1 to 3 pick a row. Each row shows its key at the right.
- ${oncePerPress('Every way to answer')}
- After a pick the other rows fold away, the chosen row stays with a check, and the agent carries on in the next line.

Never show more than three rows.

A second place for the same question, for a long run whose chat would push it out of view: on top of the prompt box.

- The question and the prompt box are one surface (radius 20, the box's own fill and edge). Inside it the question draws no card: the question in 15px weight 500, the two choices under it, a hairline inset 16px and as close to the last choice as the line between the two, then the box's text field. The surface takes the box's focus ring.
- When the agent asks, the room over the field opens in 440ms on a drawer curve, cubic-bezier(0.32, 0.72, 0, 1), and the question fades in at once, not typed. The chat above gives up the height and keeps its last line in view.
- There is no third row: the field is it. Its placeholder says "Or type another name", and what is sent while the question waits is the answer. It is in the chat at once, so the room closes in the same moment and the question stands above it as the agent's own line. A name nobody has gets one line back in the chat ("No one here is called “zed”. Who should get it?"), and the room stays closed.
- It never takes the focus when it arrives. A screen reader is told the question.
- In the chat, the finished steps fold into one line ("6 steps done") that opens them again.
- After a click on a choice the other row folds away and the chosen one holds its check for 620ms. Then the room closes in 320ms, and the question and the answer stay in the chat as two ordinary messages. Answered from the keyboard, the focus goes to the field.

When the answers are things to look at (two cuts of a film, two layouts), each choice is a picture instead of a row. This works in the chat and on the prompt box.

- The choices stand side by side in equal columns. Each is one key: a 16 by 9 picture (radius 8, a 1px inner edge at 8% white), and under it the name, the detail that tells them apart ("10 s, one long shot") and its number key at the right.
- A choice can have a short clip without sound. It plays over the picture, from the start and in a loop, while the pointer or the keyboard is on that choice, and goes back to the picture after. A 2px line along the foot of the picture shows how far it has come. The picture stays until the clip's first frame is there, so nothing flashes black.
- A touch screen has nothing to point with, so there the clips play by themselves. With prefers-reduced-motion they do not.
- Picked, the picture is pressed into the card: it shrinks to 94% inside a sunk well, and a tick draws itself on a dark 22px disc in its top right corner. The other choice goes grey where it stands. Nothing folds, so nothing moves under the pointer.
- After 620ms the room closes, and the picked picture travels from the box to its place in the chat in 560ms, fast off the mark with a long soft landing, and lands as the person's own message with the name under it.
- In the chat the picture still plays: while the pointer or the keyboard is on the message, and at a tap on a touch screen. At rest a 22px disc with a play mark sits in its bottom right corner, and fades while the clip runs.

${MOTION}`,
  },
  'failed-step': {
    folder: 'run-steps',
    files: [
      { label: 'React', file: 'run-steps.tsx' },
      { label: 'CSS', file: 'run-steps.css' },
    ],
    prompt: `Build a "failed step" panel for an AI agent product.

An agent runs several steps in a row and one of them breaks. Starting the whole run again would redo work that already landed, so the run stops at the broken step, keeps every finished one, says why in plain words, and asks the person once: try this step again, or go on without it.

- One dark card, up to 420px wide, radius 20, padding 20px 20px 8px. The run's title at the top left ("Reconcile March invoices", 15px, weight 600) and a pill at the top right (24px tall, radius 8, 12px words) that says where the run stands: "Step 2 of 4" while it runs, "Needs you" when a step fails, "Done" in green at the end, "Failed" in red when the run gave up for good, "Stopped" when a person stopped it. Only Done and Failed are coloured; every other pill is the plain grey one with white words. The card takes its width from its parent, up to its own maximum, so a box that sizes to its content (a popover, a toast) must give it a width.
- ${glowOf('While the run goes on', ', also when it fails or needs the person')}
- Under it, the steps in order. Each step: an 18px mark at the left, 12px from its label (14px, weight 500), one quiet line under the label (13px, soft grey), and, once the step ends, how long it took at the far right ("2 s", 12px, faint, tabular figures). A 1.5px line joins each mark to the next and lights up once the step above has ended.
- Not started: a faint hollow ring, a dim label, and the line says what the step will do ("42 invoices in the March folder").
- Running: a white arc that turns on a faint ring, a band of light that crosses the label, and the line shows live progress ("Matched 18 of 42").
- Done: the arc closes into a soft white disc with a tick; the line gives the result ("42 invoices read").
- Skipped: a ring with a short dash, a dim label, "Skipped by you".
- Failed: a soft red disc with a red "!" (never a cross). The run stops there. The step's line gives way to a box that opens under the label (10px below it, radius 14, white at 5%, padding 14px 14px 12px): why it failed in one plain sentence, typed out ("The ledger did not answer for 30 seconds.", 13.5px), then what is safe in soft grey ("Nothing was written. Steps 1 and 2 are saved."), then two raised keys 8px apart (40px tall, radius 12, 14px words): "Retry from here" in white with a retry icon, since it is what the agent recommends, and "Skip step" in dark. A failure with no reason still gets its box and keys.
- A key is drawn only when the app can act on it: no Retry or Skip handler, or a step marked as one that must not run twice or cannot be skipped, and that key is left out. A run that failed for good or was stopped keeps the reason and shows no keys.
- Pressed, the key's step leaves the failed state: Retry turns it back to running ("Trying again"), Skip to skipped. The box folds shut and the step's own line comes back.
- One press is one press. A double-click, Enter twice or a held key counts once: a second press within 400ms of the first is ignored, and so is a press on a step that is no longer failed. While its box folds shut the box is inert, so its keys cannot be pressed on the way out. The card gets shorter as the box folds, so the rest of a double-click can land on the next step or below the card: wherever it lands on the page, it selects no words and takes no focus.
- Keyboard: the keys are reached with Tab in reading order and carry a 2px white ring at 50%, 2px out. The keys stay out of reach until the reason has finished typing. When they fold away, focus moves to the step itself, whose new line says what happened, with no ring.
- Screen reader: every step says its state in words after its label ("Not started", "Running", "Done", "Failed", "Skipped"), and the running step is marked as the current step. A failure is announced once, naming the step, then why and what is safe ("Post to ledger failed.", then the reason). The keys sit outside the announced part, so their arrival after the typing does not repeat it. A step that fails again builds a fresh box, so it is announced and typed again. The pill says each new state once, politely.
- Narrow: under 300px of room inside the card the two keys stand one over another, full width, white key first. No key label is ever cut: a long label wraps inside its key. A long step label wraps and its time keeps its room.

Motion:
- The steps rise 6px into place in 440ms on a quick-off, soft-landing curve (cubic-bezier(0.23, 1, 0.32, 1)), 50ms apart. The pill's new words rise 6px in 320ms on the same curve.
- A turning arc takes 800ms a turn; the band of light crosses a running label in 1.1s and rests as long. A finished arc closes its ring in 440ms and the tick draws on as a stroke in 320ms.
- Failed: the red disc fades in and the "!" draws on as the mark and the label shake once, 3px side to side, in 440ms. The box opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms and closes in 320ms. The reason types at 15ms a letter with a thin caret, its full height held from the first letter. Then the safe line and the keys fade in and rise 6px (440ms), the keys 90ms after.
- A press answers at once: the key gives to 97% in 75ms and its shadow closes up.
- Drawn still for a picture, nothing moves, and the running label is plain white. With prefers-reduced-motion everything changes at once, the reason appears whole, and the running label is plain white.

Never leave a key that no longer does anything: a key that cannot act is not drawn, and a key on its way out cannot be pressed.`,
  },
  'data-table': {
    folder: 'data-table',
    files: [
      { label: 'React', file: 'data-table.tsx' },
      { label: 'CSS', file: 'data-table.css' },
    ],
    prompt: `Build a data table for an AI agent product: one table that switches between kinds of rows, acts on many rows at once, and turns into a list on a phone. Plain React, no table library and no drag library.

- At the top a row of tabs on a sunk track, with a raised pill under the one that is on: "Runs 12", "Approvals 5", "Agents 5". The count is faint and rolls when it changes. Each tab is its own table, with its own columns, menus and keys. At the far end a quiet "Columns" key opens a menu of the columns, each with a check, to hide or show them.
- One dark box with large round corners. A sticky head row in faint 12.5px type; rows 48px tall, 60px when a row has a picture or a grey line under its title. A hairline under each row and a fainter one between the cells. Under the pointer the row lights a little and the cell under it a little more.
- The first column is the title. A press anywhere in that cell opens the row, and a small ↗ slides out of the end of the title while the pointer is on it. Statuses are coloured words, never badges: "Done" green, "Failed" red, "Needs you" amber, "Running" grey with a band of light crossing it.
- A sortable head cycles up, down, off. The sorted column is tinted, and the rows glide to their new places (200ms, cubic-bezier(0.23, 1, 0.32, 1)). Amount columns line up at the right and put the sort arrow before the word.
- A cell that can be copied (an ID) shows a small copy key at its end under the pointer, over a fade of the cell's own colour. Pressed, it turns into a green check for a moment.
- A ⋮ at the end of each row opens its menu, grown from the corner of the key; it opens upward when there is no room below. Red items go last, after a line. The arrow keys walk it; Escape gives the keyboard back to the ⋮.
- Ticks at the start of each row, and one in the head that ticks all, half-way when some are. Shift ticks the whole range since the last one.
- Once a row is ticked, a bar rises from the foot of the box (200ms, cubic-bezier(0.32, 0.72, 0, 1), from 12px down at 95%) over a band of blur: three blurs stacked (2, 4 and 8px), each fading out lower, so the blur builds up evenly toward the foot with no hard line. The box makes room under the rows so the last one can still be read above the bar. The bar says "3 selected", with only the digit rolling, then a quiet "Clear", the other keys, and the one that matters last, lit white. It eases to the width of what it says, and keeps its last count while it leaves (200ms). Escape clears.
- A key that cannot be taken back asks first, inside the bar: "Delete 3 runs?" with one grey line, "Their logs go with them.", a quiet "Cancel" and a red "Delete". Rows that go fold shut where they stood (320ms) and the rows under them close the gap.
- ${oncePerPress("The bar's keys")}
- A table whose order matters (Agents) has a grip at the start of each row and no sorting. Dragged 4px, the row lifts a touch bigger with a shadow, on a spring (cubic-bezier(0.34, 1.45, 0.64, 1)), and the rows it passes glide out of its way. Near the top or foot of the box the list scrolls by itself. The arrow keys, Home and End move the row from its grip, and "Move up" and "Move down" sit in its menu before the red items. Escape puts a dragged row back.
- An opened row slides in from the right inside the box, over a dimmed table: its picture and title, then every column as a label and a value, the hidden ones too. Escape, an x in its corner or a press on the dimmed table closes it, and the keyboard goes back to the title.
- Loading: grey bones in the shape of the rows. Empty: one centred line in white and one in grey, "Nothing waits for you".
- Below 600px of the table's own width it is a list, not a table. Each row at least 64px tall: its picture, the title, one grey line under it, and at the end a value with its state in coloured words under that. One part of the row is bold: the title, or the value for a list read by its amounts. Separators start 16px in. The whole row opens a sheet from the foot of the screen; the ⋮ holds the rest, with "Copy ID" at its head and a short toast when it copies. Rows fall under headings ("Today", "Yesterday") that count their rows only from four up. No ticks and no bar: a phone acts on one row at a time.
- Columns step out of the table on a narrow box by a width each one names, so the title keeps its room.
- Every key shows a soft 2px ring when the keyboard is on it. Small grey words still read at 4.5:1 on the box. A row reached by Tab never hides under the head or the bar. Each tab names its count ("Runs, 12"), a grip says how its keys move it, and a moved row is read out ("Ledger moved to position 2 of 5."). In high contrast the ticks, the chosen tab and every floating box keep a real line.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces except the lifted row.
- Rows come in 6px from below, 36ms apart, on a table's first draw and on a switch of tab.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once.`,
  },
  'talk-to-type': {
    folder: 'talk-to-type',
    files: [
      { label: 'React', file: 'talk-to-type.tsx' },
      { label: 'CSS', file: 'talk-to-type.css' },
    ],
    prompt: `Build a "talk to type" prompt box for an AI agent chat: a person holds a mic, talks, and the words land in the box as they speak.

Speech is often heard wrong ("at for" for "at four"), and an agent acts on what it is sent. So speaking only ever writes: the person reads the words, fixes them and sends them.

- A dark box (#1c1c1c, a touch lighter at the top), up to 456px wide, corners of 20px, an edge of white at 7% (20% while the keyboard is in it), a soft shadow, the text growing the box up to six lines; past that it scrolls, and while it listens the newest words stay in view. Placeholder: "Ask, or say what to do".
- The app owns the speech: it starts and stops it from the part's callbacks (onListen, onLock, onStop, onDiscard), sets listening ("held" or "locked"), writes settled words into value through onChange, and keeps the last few unsure words in guess, clearing it when speech ends, even if no final result came. A box you talk into needs value and onChange. Where speech can't be used (no microphone, or leave refused) the app leaves out onListen: the box draws no mic and keeps its usual foot, and if the mic had the keyboard the caret takes it; if not, focus stays where it was.
- In the bar under the text, at the right: a round mic key beside a round Send key, both 32px. The mic never moves; only its face changes.
- Hold the mic to talk; letting go stops and keeps the words. A tap shorter than 250ms locks it hands-free instead, until the mic is tapped again, Send is pressed or Escape is pressed. Space or Enter on the mic works like the pointer: held to talk, tapped to lock. A screen reader's press, which can not be held, turns hands-free on and the next one turns it off.
- While held, the hand can still change its mind, as in a voice note. Pointer events with touch-action none, so a finger works the same; after 8px the drag picks one way, left or up, and keeps it.
  - Slide left to throw the take away. At the right of the bar, faint words "Slide to discard" with a left chevron that nudges 3px every 1.6s; they wait 280ms, so a quick tap never flashes them. The words follow the finger exactly, with no easing, and stop at the start of the bar; the time fades out as soon as they move. Past 72px, or 80% of the room on a narrow box, they turn into a bin and a white "Release to discard", the words just heard dim to faint and the voice to 35%. Letting go there throws away only what was just heard, never the words that were there before. Dragged back, it turns back; let go short of it, the words spring home (320ms) and the take is kept.
  - Slide up to keep it listening. A small lock mark (24 by 34px, radius 12, a fine edge) waits 8px above the mic while held, with a chevron over a padlock. Dragged up, it rises with the finger (up to 16px) and fills from below with white at 16%; at 52px it locks hands-free, the same as a tap, and the finger can let go. While held, the words keep 70px of room at their right, taken in one step when the mark shows and given back when the hold ends, so they wrap before the mark, never under it, and wrap once rather than on every frame.
  - Keyboard, while Space or Enter is held: the hint reads "Esc to discard"; Escape throws the take away, the up arrow locks. Once hands-free, Escape stops and keeps.
- While it listens, the time spoken sits at the bar's left as m:ss in small faint figures of even width. While hands-free, the mic shows a small stop square and a quiet "Discard" word sits at the right of the bar, which also throws away only what was just heard.
- The voice is drawn along the foot of the box, as bars unless the app picks another look (look: "bars", "wave" or "glow"):
  - The bars are one ribbon along the foot of the box, its full width, like a bottom border, clipped to the round corners. Every bar, 3px wide and 3px apart, moves at once from the first moment, rising from the edge, round on top, up to 12px; a louder bar is also brighter (42% to full). A bar's height is how loud the voice is now (quick to rise, slower to settle, lifted so an ordinary word fills most of it), times a swell, times a grain of its own. The swell runs from 20% to full: two slow sines, 1.25 and 2.7 waves across, drifting opposite ways. The grain, 60% to full, changes every 75ms. The box keeps 22px of room at its foot in every state, so nothing moves and the tallest bar stays 10px clear of the keys. Silence lays every bar below the edge. When listening stops, the bars or the wave fade out in 200ms.
  - The voice has one colour, the same in every look, so it stays calm and premium: a soft gradient from blue (#6f9bff) at the left through violet (#a58bff) and pink (#ff8fc8) to a warm peach (#ffb47a) at the right, one sweep the width of the box so every hue shows at once, mirrored and drifting left one box width every 32s, so it reads as light, not motion. It is laid over the white bars with darken: every hue is lighter than the box in every channel, so the box shows through unchanged and only the bars take colour, a quiet grey bar a little, a loud one all of it. On the bars there is no glow, no blur and no filter; the drift is a transform and pauses when it is not listening.
  - The bars move by transform in one animation frame loop that writes to the elements directly: no re-render per frame, no canvas. A change of the box's width adds or drops bars without starting the loop again.
  - Wave: in the bars' place, a soft wave along the foot: one SVG, 12px taller than the 22px foot so its blur can spread up, fading out over its top 40% (a mask). Three filled curves, one over the other, back to front at 35%, 55% and 90% strength, the back one the tallest and the front one 70% of it, their bodies blurred 3px and each crest traced by a fine 1px line in the same colours at 35%, 50% and 75%. Each crest is 1px plus how loud the voice is times 16px times its curve's height, times the bars' swell (here 25% to full), times a slow roll between 10% and full that each curve turns its own way at its own speed; each curve is smoothed through the midpoints of 41 points. A light passes along the foot through it, left to right every 4s (a still picture shows it 62% of its way across, and once live it carries on from there): the top of a circle 144 across (the wave is drawn 400 wide) standing out of the edge, 8px in silence and up to 20px at full voice, filled at 14%, its rim drawn twice in the voice's colours: a 12px stroke at full strength, blurred 3px and clipped to the circle, and a sharp 1.25px line over it. It shows at 25% in silence and fully at full voice. The bodies run past the sides and the foot, so the blur never fades them. The colour is one gradient that drifts as on the bars. Silence lays it flat as a 1px line. The same kind of frame loop writes the shapes into the SVG.
  - Glow: the box keeps its usual 10px foot, and while it listens the voice's colours turn round its edge, once every 9s: a 1px line on the edge itself, at 60% in silence and full at full voice; a pale grainy light reaching in from every side, the same colours under a fine light grey noise blended with overlay, drawn as one blurred ring so no corner shows a joint, from 3px in at silence to 9px in at full voice, at 30% to 70%; and behind the box a soft light in the same colours, blurred 6px from 4px inside its edge, so only a slim rim of it shows past the box, at 15% to 40%. The part isolates its own layers, so that light shows over whatever the box sits on. A frame loop writes only two numbers on the box, how far the glow is on (eased in and out over about a third of a second, so it never snaps) and how loud the voice is now; the stylesheet does the rest. The words and keys stay over the light.
  - Discarding dims the voice to 35% in every look.
- Its loudness comes from a level() function the app passes in (0 to 1), read on every frame while it listens and once for a still picture. Without it the voice lies flat: the part never makes a voice up. No sound is ever played.
- Words appear one at a time, each fading in where it stands (320ms). A word never moves: one comes every few hundred milliseconds, and a rise on each makes the whole text hop. A new line opens its room in 360ms on the drawer curve, so the keys and the voice glide down under it, and the lines above stay where they are. Settled words are white. The last one to three words, still a guess, are soft grey and may change in place ("Paul" becomes "call") before they settle. Words still grey when listening stops stay drawn, grey, until the app settles them into value or clears them.
- While it listens, and until the last words settle, the text can not be typed into and Send is quiet. Pressed while it listens, Send stops listening, waits for the last words to settle, then sends them: never a word speech was still unsure of. Pressing again while it waits sends nothing more.
- Once the last words settle, or a take is thrown away, the caret goes to the end of the text and Send lights white.
- A line for screen readers says each change of listening once, whoever made it, the app included (a silence timeout, a mic that failed): "Listening. Let go to stop. Slide left to discard, or up to keep listening." (with keys: "Escape discards, the up arrow keeps listening."), "Listening. Press the mic again to stop.", "Check the words, then send.", "Stopped listening." when nothing was heard, "Discarded what was just heard."
- Icon-only keys name themselves in a small label after the pointer rests 400ms: "Hold to talk", "Stop listening", "Send", and "Stop and send" while it listens. The mic's label is hidden while it is held. The mic's name says what a press does now ("Hold to talk", "Release to stop", "Stop listening"), so it carries no pressed state.
- Enter sends, Shift and Enter makes a new line, and an Enter that picks a word in an input method never sends. Nor does one that is held down: the key that stopped the take neither sends nor types until it is let go, and a press to send within 400ms of the last words settling is ignored, so nobody sends words they have not read. A press on the mic or Discard within 400ms of the last one does nothing either.
- On a touch screen the words in the box are 16px, or an iPhone zooms the page when it is tapped.
- Every word, the clock's m:ss and the space between settled and guessed words included, comes from one words object the app can override.

Motion:
- The listening row opens from the mic leftward with a clip on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 520ms) and closes in 320ms.
- The hint and Discard each open their own room at the bar's right (440ms on the same curve, 320ms to close). The row is cut at its sides, so the closed hint waiting at its end never widens the page.
- While a finger drags, nothing between it and what follows it is eased; the bin and the chevron swap with a short fade and scale.
- A press answers at once: a round key dips to 95% of its size for as long as it is held, and a held mic stays pressed.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once, the voice only rises and falls (its swell and grain stand still), the colour does not drift or turn, and the wave's light stands still.

Speech never sends itself.`,
  },
  'heard-it-right': {
    folder: 'heard-right',
    files: [
      { label: 'React', file: 'heard-right.tsx' },
      { label: 'CSS', file: 'heard-right.css' },
    ],
    prompt: `Build a "heard it right?" chat exchange for an AI agent product that takes spoken requests.

A person says "Book a table for 15 at Lumen on Friday at 8". Speech to text is unsure of two words: it heard "50", or maybe "15", and "Lumin", or maybe "Lumen". The usual ways are both wrong: it acts on its best guess and books 50 seats, or it asks the person to read the whole sentence back. Mark only the words it is not sure of, let one press settle each, and do nothing until they are settled.

- A chat column, 456px wide at most. The person's message is their bubble on the right: 82% of the column at most, white at 9%, radius 18 18 6 18, padding 9px 14px, 15px words on a 22px line.
- While it hears, each word lands in the bubble on its own as it comes (a fade and a 4px rise, 320ms). No caret. Under the bubble, at its right end, 6px down: the person's voice as a wave, 24 bars 3px wide and 3px apart, radius 1.5, in the text colour, from a 3px dot to 16px tall, the newest bar coming in at the right every 70ms, read from the voice level the app hands in. When nothing moves (a still picture, reduced motion, no level), the bars stand as the levels the app hands in for the voice so far, or lie flat as dots with none. Beside it, 8px away, the time spoken in faint, 12.5px, tabular ("0:02").
- When it stops hearing, the wave cross-fades into the faint word "Spoken" in its place, and the time stays where it is, 8px after it ("Spoken 0:03").
- One setting draws the voice inside the bubble instead, as bars along its foot cut to its round corners: 3px wide, 3px apart, from 2px to 14px tall, each from 42% to full strength as it gets louder, coloured by one sweep from blue (#6f9bff) through violet (#a58bff) and pink (#ff8fc8) to peach (#ffb47a) over 374px. All of them move at once with the voice, louder where two slow swells drift across. The bubble's foot is 22px while it hears, and it is never smaller than 72 by 53px. The bars are counted from the right, so they stay put as the bubble grows to the left. Only the time stands under the bubble. When it stops hearing, the bars fade in 140ms, then the foot closes to 9px in 320ms.
- The words it is not sure of stay white but get a dotted amber line 4px under them (dots 1.7px wide, 4px apart), drawn in as they turn into buttons. They are the only amber on screen.
- Under the bubble, 22px down, room for the agent's own line, which the app hands in and the part places there, 15px on a 24px line: "Before I book, check the words I wasn’t sure of." Once it is out (the app holds the row back while its line still comes in), a row opens under it, 14px down (22px under the bubble when there is no line): a raised key 36px tall, radius 10, "Book it", and beside it in grey, 13px, "2 left to check".
- A press on a marked word lights it in amber at 18% and opens a card hanging 8px under that word (236px wide, radius 14, padding 8, #0c0c0c with a 1px #3a3a3a edge and a soft shadow). It starts at the word's left edge and grows from that corner; if it would leave the column it aligns to the word's right edge and grows from there, and it follows its word when the column changes width. It may cover the lines below. No close button.
- In the card: the two readings as two raised keys of the same width and weight, 34px tall, radius 10, its best guess first ("50", "15"), then a 34px pencil key to type another. When speech to text gives only its guess, the card holds that one reading and the pencil. Under them, 8px down, only when the app can play the recording: just that bit of it, a 26px play key, the bit's bars in grey (the same 3px bars, flat dots when the app has no levels for it), and its length in faint at the right ("0:01"). Play lights the bars white from left to right over the bit's own length.
- The pencil turns the readings into a field in the same place, with a check to use what was typed and a back key. Enter uses it, Escape goes back.
- Picking a reading closes the card and swaps the word in place: the old word leaves 5px upward in 140ms, the new one rises 5px in 320ms, and the word's box takes the new width at once. Its amber line fades out. Pressed again, the card opens with the settled reading lit.
- As each word settles, only the digit of "2 left to check" rolls. At none it becomes "All checked" and the key turns white (#ececec, hover #d2d2d2).
- "Book it" is never switched off. Pressed while words wait, it opens the card of the first of them. Pressed with all settled, it acts once: until the app answers (the request it returns settles, or the state changes), more presses on the key or on the marked words are ignored, so a double tap never books twice and no word changes under a request in flight. A press within 400ms of the last word settling does nothing either, so the second click of a double click never books.
- Once it acts: the row folds away, the marked words become plain words, and the app says what it did in its own next line, and announces it in its own status line: "Booked: a table for 15 at Lumen, Friday at 20:00."
- Keyboard: Tab reaches each marked word, then the key. Enter or Space on a word opens its card with the keyboard on the reading in force; arrow keys walk the readings and the pencil; Escape closes the card and puts the keyboard back on the word; leaving the card with Tab closes it. A screen reader hears how many words wait ("2 words to check."), each marked word as "50, not sure, also heard 15", and each pick once ("Set to 15."). When the row folds away, the keyboard moves to the bubble.
- On a column under 380px the bubble may take 90% of it.

Motion:
- The card grows from its corner like a menu: scale 0.95 to 1 with a fade, 150ms, cubic-bezier(0.16, 1, 0.3, 1), and leaves the same way in 150ms ease-in.
- The row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- The digit rolls in from 60% above as the count goes down (320ms), the old one leaves 60% downward (140ms).
- The wave moves by transform only, never by a re-render.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once and the wave stands still.

Never act on a word it was unsure of until the person has seen it.`,
  },
  'voice-note': {
    folder: 'voice-note',
    files: [
      { label: 'React', file: 'voice-note.tsx' },
      { label: 'CSS', file: 'voice-note.css' },
    ],
    prompt: `Build a "voice note" player for an AI agent product: something the agent says out loud, to listen to when the person likes, with play and pause, scrubbing, speed and close.

A person asks "Can you read me the summary while I drive?" and the agent answers with 1:12 of audio. Long answers read aloud need the controls of a good voice message: start and stop at once, jump to any moment, go faster, put it away. The part draws the audio; it never plays it.

- The app owns the audio. It hands in duration and time in seconds, playing, speed (1, 1.5 or 2), peaks (one loudness from 0 to 1 per stretch of the recording, oldest first) and a level() function (how loud the voice is right now, 0 to 1), and moves the audio from onPlay, onPause, onSeek(seconds), onSpeed(next) and onClose. Without level() the voice lies still: the part never makes one up. Optional: title, transcript (each word with the second it starts at), closed, still.
- Four looks, picked with look: chat (the default), pill, wave, orb. Up to 420px wide.
- The play key is round and white (#ececec, hover #d2d2d2, its icon #121212): 36px in the chat, 40px in the pill, 48px on the cards, its icon 14, 16 and 18px, the play mark 1px right of centre so it looks centred. It names itself ("Play", "Pause", "Play again" at the end, where it shows a turn-back arrow) in a small label after the pointer rests 400ms. A new face grows in from 60% with a fade (200ms, cubic-bezier(0.23, 1, 0.32, 1)), only after a change, never on the first draw. A press within 400ms of the last one and a held Enter or Space are ignored, so a double tap never plays and pauses at once.
- The voice's colours: blue (#6f9bff), violet (#a58bff), pink (#ff8fc8) and a warm peach (#ffb47a). Everything else is grey: cards, bubble and pill #1b1b1b with a 1px ring at 6% white and a soft shadow, words #f2f2f2, soft grey rgba(214, 214, 214, 0.62), faint white at 50%. In the pill, the wave and the orb a barely visible grain lies in the colour with overlay, at half strength: feTurbulence fractalNoise at 0.85, made grey, laid on after any blur so it stays crisp. Their voice is level() lifted, min(1, 1.45 × √(level − 0.03)), quick to rise and slower to settle, so an ordinary word fills most of the room.
- Chat: a bubble from the agent, up to 360px wide, padding 10px 8px 10px 10px, corners of 20 but 6 at the bottom left, the card's surface and shadow. In a row, 10px apart: the play key; the recording as bars, one per peak, with round ends, as wide as a 1px gap allows (1 to 3px, fractions kept), 4px to 24px tall, spread evenly along a 28px strip, or 40 even bars at 30% when no peaks are handed in; the time; the speed chip; a close key.
  - Bars not yet played are white at 28%; played ones are full. The colour is laid over the bars with darken: a strip four times as wide as the bars, the sweep from blue to peach and back twice, drifting left one width every 32s while it plays. Every hue is lighter than the bubble in every channel, so the bubble shows through unchanged, a faint bar stays grey, and only the played ones take the colours. The strip is painted the bubble's colour, so the blend shows on the bars alone, and its paint stands 1px past it all round, so an edge that falls between pixels never shows a coloured line.
  - With the pointer on the strip a 2px white mark (60%, full while held) stands where the playing has got to.
- Pill: a capsule up to 360px wide and 56px tall, padding 0 10px 0 8px, 12px between the key and the rest, 10px between the rest: the play key, a fine line, the time, the speed chip and a close key. While it plays, the voice comes off the key as one wavy shape behind it, seen as a light a little out of focus: a closed curve round the key, 2px out from its edge in silence and up to 7px further at full voice, its edge two sets of swells (3 and 5 round it) going round in opposite ways, the 3 once every 13s and the 5 once every 16.5s. It is filled with the sweep from blue to peach, turning once every 9s. Drawn twice: once blurred 3.2px with its opacity lifted 1.6 times, in full colour with no white, and over it once nearly sharp (0.4px), white at the key and fading into the colours 4px out, behind a soft mask that fades it out across the key and turns once every 13s the other way. The side it leaves soft carries a fine dot screen (dots 0.9px across, 2.5px apart, white at 22%) held inside the glow. It eases in and out with the voice and settles onto the key once paused.
- The fine line (pill and cards): a 24px-tall hit area round a 6px track, radius 3, white at 8%. The played part is the sweep from blue to peach, standing still at the line's full width and shown up to the time, gliding 200ms linear between reports. The playhead is a 16px white knob with a small soft shadow, drawn at three quarters (12px) at the end of the played part, full size under the pointer, while held and with the keyboard on the line. While a pointer drags, the line shows where the pointer is, not where the playing clock has got since. The played part and the playhead glide by the same kind of property (a width and a left edge), so they never part.
- Wave: a card (radius 20, padding 20). Its head: the title in white, 15px semibold. 28px under it a wave 80px tall: three curves filled with one shared sweep, one over the other (35%, 55% and 90% strong, 100%, 85% and 70% of the height), each a row of 2.3 hills with valleys almost at the foot, rolling its own way, a hill every 4 to 8s. They add up as light where they cross (screen), and are blurred together 1.6px. Their height is the voice, up to 66px, times one slow swell all three share, and lower toward the ends. Paused, they settle in about a third of a second to a low swell of 7%, and stand still; with no loudness handed in they keep that low swell while it plays. The colour drifts one width every 32s while it plays. The crests fade toward the top, and the foot sinks a little into the card (40% at the very bottom, full 14% up). Then the line, 12px under, and a row 4px under it that holds the controls together: at the left the time played and, after a slash, the length, fainter ("0:30 / 1:12"); the play key in the middle; the speed chip at the right, 32px tall.
- Orb: the same card and head, then a 124px orb in a 176px room: the voice's colours turning round it once every 9s, a blur of them turning the other way twice as fast inside it, a soft light on its upper left (white at 32%) and a shade at its foot (black at 30%). Behind it a second, fainter one (40%), its colours turned half way round: 5px wider in silence, so a rim of it shows, and swelling up to 13px more, slower and the other way. Both edges are blurred 2px; nothing glows past them. While it plays the front edge swells out in waves with the voice, up to 7px at full voice, in the same two sets of swells as the pill (3 and 5 round it, going round in opposite ways), and both orbs grow from 97% to full; paused, both edges settle back to circles, the orb rests dimmer (55%) and less saturated, and its turn stops where it stood. Under it, 12px down, the sentence being said, 15px on a 22px line, balanced and centred both ways, in a room three lines tall so nothing under it moves: words said are white, words to come faint. A new sentence fades up 4px in 320ms. Then the line, 16px under, and the same row as the wave.
- The time is 13px, soft grey, even-width figures: in the bubble and the pill the length at the start and at the end, otherwise how far it has got, paused too, and on the cards always both; in whole seconds; at the end it reads the length rounded, so a note that is not a whole number of seconds long ends where it says. It changes as a clock does, with no motion. The speed chip is a raised grey key (white at 7%, a hairline of light on top), 28px tall with corners of 8 in the bubble and the pill, corners of 10 on the cards, at least 52px wide with its figures centred, so it never moves what is beside it: 1× to 1.5× to 2× and round again, the figures rolling. A screen reader hears "Speed set to 1.5×" once; a press on the play key clears it, so it is never heard again.
- Close (chat and pill): a bare 28px icon key, named "Close". Closed, the bubble or the pill folds to its play key: it narrows to 56px over 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) while the rest fades out in 140ms, and a keyboard inside it moves to the play key. A press on that key calls onPlay; the app clears closed, and the rest fades back once its room has opened.
- Scrubbing: the bars or the line are a slider named "Position", from 0 to the length, read as "0:18 of 1:12". Its value holds still while it plays, so a screen reader never reads each second, and moves on a pause and on every jump. A press or a drag moves the time (onSeek on every move); a vertical swipe on a phone still scrolls. The arrow keys move 5 seconds, Home and End go to either end, and Space or Enter plays and pauses.
- The voice moves in one animation frame loop that writes two numbers on the part (how far the voice is on, eased with a 110ms time constant, and how loud it is) and the wave's shapes straight into the page: no re-render per frame, no canvas. It stops once the voice has settled after a pause, and never runs for a still picture or with reduced motion.
- Every word, the clock's m:ss and the speed's "1.5×" included, comes from one words object the app can override.

Motion:
- Hover tints only on devices that hover; a pressed key dips to 97%, close to 95%.
- still draws one moment with no motion, for a picture. With prefers-reduced-motion everything changes at once: the voice is drawn once as it starts or stops and then stands still (no swell, drift or breathing), and the colours stop turning.

It plays only what the agent said, and never makes a voice up.`,
  },
  'voice-session': {
    folder: 'voice-session',
    files: [
      { label: 'React', file: 'voice-session.tsx' },
      { label: 'CSS', file: 'voice-session.css' },
    ],
    prompt: `Build a "voice session" card for an AI agent product.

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

Never move or hide Mute and End while the call is live.`,
  },
  'read-back-before-acting': {
    folder: 'read-back',
    files: [
      { label: 'React', file: 'read-back.tsx' },
      { label: 'CSS', file: 'read-back.css' },
    ],
    prompt: `Build a "read back before acting" card for an AI agent product that works on a voice call.

The agent is about to do something that cannot be taken back: send €2,400.00 to Halden Freight from the operating account. On a call a quick "yeah" can answer the wrong question, and a misheard yes can move money. So the agent says the whole action aloud before anything happens, the facts fill in as it says them, and a spoken yes only lights the key: the money goes on a tap.

- One dark card, 420px wide at most, radius 20, padding 20 (#1b1b1b, text #f2f2f2).
- ${glowOf('Once a spoken yes leaves only the tap')}
- At the top, the agent's line, 15px on a 22px line, typed letter by letter in step with its voice, as far as the speech engine says it has spoken, with no caret: "I’m about to send €2,400.00 to Halden Freight from the operating account. Shall I?" The rest of the sentence already holds its place unseen, so nothing under it moves while it types.
- 14px under it, the facts in a box (white at 5%, radius 12, padding 2px 12px): rows 36px tall with hairlines between, the label at the left in soft grey 13px ("Amount", "To", "From"), the value at the right in white, 500, tabular figures; a long one wraps, never cut, and its row is that tall from the start. The labels show from the start; each value lands (a fade and a 4px rise, 320ms) the moment the voice reaches it. Never an empty box waiting. When the agent reads a corrected line, its values hide at once and land again as they are said.
- 14px under the box, the live row, 28px tall: the voice as a wave, 14 bars 3px wide and 3px apart, radius 1.5, 16px tall at most, a 3px dot when quiet. The agent's voice is soft grey, the person's white. Beside it, 13.5px soft grey, one caption: "Reading it back" while it speaks, "Listening" once it has finished, and when the person answers, their words in quotes in white, each word landing on its own ("“Yes, send it”"). A long answer is cut at its start with an ellipsis, so the newest words stay in view. Once a tap has decided, only the person's words stay, never "Listening". At the right end, a 28px speaker key, "Say it again" as its tip, that reads the whole line again from the first word; the facts stay.
- Once the line is out, a row opens under it, 16px down: two raised keys of the same width and weight, 40px tall, radius 12, 8px apart: "Don’t send" and "Send €2,400.00". The key names the amount. Neither is ever switched off.
- A spoken yes turns the Send key white (#ececec, hover #d2d2d2, dark words) over 320ms, and a faint line opens under the keys, 12.5px, centred: "Voice never sends money on its own. Tap to send." A spoken no leaves both keys grey: "Holding it. Nothing goes until you tap Send."
- A tap decides. The keys fade and their room closes round one 40px line in their place. After Send: "Sending €2,400.00" in soft grey with a band of light passing along it, held back 400ms so a quick answer never flashes it, and once shown kept at least a second. After Don’t send: "Nothing was sent." in soft grey, with the facts and the person's quoted words over it. The faint line folds away and the speaker key fades.
- ${oncePerPress('All three keys', true)}
- Sent: ${foldsInto('"Sent €2,400.00 to Halden Freight" in medium', 'the line, the facts and "Sent at 14:32" in soft')}
- If the send fails, the keys come back, both grey, and under them, in soft grey after a red "!" mark in a red-tinted disc: "The bank turned it down. Nothing was sent." The mark sits in the text, so it stays with the first word when the line wraps. A tap on Send tries again.
- On a card under 340px the keys stack, Send under Don’t send.
- The app hands in how many characters of the line the voice has said, from 0 each time it starts reading a line, and the loudness of either voice as a function read once a frame (0 to 1). Without the loudness, the bars stand in a steady row, never a made-up wave.
- Keyboard: Tab reaches Say it again, Don’t send, then Send. When the keys give way, the keyboard moves to the status line, which says what happened; if the send fails, it goes back to Send. A screen reader hears the line once as a whole sentence, never letter by letter, and again after each "Say it again", then "Heard yes. Press Send €2,400.00 to go ahead." or "Heard no. Nothing was sent.", then "Sending €2,400.00" and the outcome or the reason it failed, each once.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- The key row opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) with its content rising 6px.
- After a tap the keys fade in 140ms (cubic-bezier(0.4, 0, 1, 1)) while their room closes on the drawer curve in 320ms; the line in their place rises 5px and fades in over 320ms after a 140ms wait. When the next line takes its place, the old one first fades out in 140ms on the same exit curve. No key widens or slides.
- ${lightOf('Sent')}
- The bars move by transform from script, never a re-render per frame. They never glow or bounce.
- Hover tints only on devices that hover. With prefers-reduced-motion the line appears whole, the voice bars stand still and everything changes at once.

Never act on a voice yes alone: say the action aloud in full first, and send only on a tap.`,
  },
  'listen-in-and-take-over': {
    folder: 'listen-in',
    files: [
      { label: 'React', file: 'listen-in.tsx' },
      { label: 'CSS', file: 'listen-in.css' },
    ],
    prompt: `Build a "listen in and take over" card for an AI agent product.

An agent answers a phone call; a person watches over it from a screen. They read the call as it is said, and when it goes past what the agent may do alone, they take over with one press and hand back with the same key. Supervisor screens often bury this under a call list with a red Barge button: here the call is a transcript, the one key never moves, and the caller never hears silence.

- One dark card, 460px wide at most, radius 20, padding 20. Head: the caller's name in white, 15px semibold ("Maya Lindqvist"); under it, soft grey 13px, what the call is about and the call time in tabular figures ("Refund request, 3:36"). A long name wraps, a long topic ends in an ellipsis, the time is never cut. When a second passes only the digits that changed move. At the right end a pill, 24px tall, radius 8, 12px medium: "Agent on call", "You’re on" or "Ended". Its three words share one cell, centred, so the pill keeps the width of the longest and never jumps.
- 16px under the head, the transcript: a pane with radius 12 and a faint white fill (3.5%), padding 12px 14px, showing a fixed 150px (about five lines). The newest line sits at the foot. Each line is a row: a faint 12.5px speaker name in a 44px column ("Agent", "Maya", "You"), wrapped if longer, no avatars, then the words in 14px/20px. The pane scrolls, with no scroll bar: while you read at the foot it follows each new line; scroll up even a little and it stays where you are until you scroll back to the foot. An edge fades over 28px only while there is more past it.
- The agent's words are typed letter by letter in step with its voice, with no caret. The caller's and your words land whole, one at a time. Words not said yet already hold their room, so a line never re-wraps as it fills.
- When the call goes past the agent's limit, one line joins the transcript in place of a name: an amber ring with a point in it, and the words in the text colour: "Asked for €340.00. The agent may refund up to €200.00." That mark is the only amber on the card. At the same time the key turns white. The agent keeps talking to the caller while it waits.
- A faint centred line, with hairlines either side, marks each change of hands: "You joined at 3:42", "Handed back at 4:10", "Call ended at 4:12".
- In the pill, before its words, a live meter: three bars 2px wide, 2px apart, 10px tall, in the pill's text colour. While anyone talks they follow the loudness the app hands in, each bar at its own speed so they never move as one, and when nobody talks they ease down to 30% of their height. With no loudness from the app they rise in 200ms and stand still at about two thirds while anyone talks: the card never makes up a voice. The transcript already says who is talking, so the meter carries no name.
- Foot, 16px under the pane: one key as wide as the card, 40px tall, radius 12: "Take over", a quiet raised grey before the flag, white with near-black words once flagged (hover #d2d2d2). After the words, a 20px key cap with "T" (10% white on the grey key, 9% black with #2a2a2a on the white one), hidden on touch screens. Taken over, the same key says "Hand back", with no cap. Both words share one cell, so the key never moves.
- Take over works at any moment, flagged or not. The key answers at once and the pill says "You’re on". Nobody is cut off: whoever is talking ends their sentence, then the agent says "Let me bring in my colleague, one moment." so the caller hears no gap, the joined line appears and your words land as you speak. Hand back works the same way: your sentence ends, the handed-back line appears, the pill says "Agent on call", and the agent carries on.
- Ended: the key folds away under the transcript and the pill says "Ended", with no meter.
- The app hands in the transcript as items with stable ids, and the loudness as a function read once a frame (0 to 1). A line whose words may still change (live speech recognition, a line still being said) is marked not final; a line not marked either way is final once all of it shows. The real microphone opens only after the person's own press on Take over, and closes the moment they hand back, the call ends or the page goes.
- Keyboard: Tab reaches the transcript, which the arrow keys scroll (its ring goes round the pane), then the key; T takes over while focus is anywhere in the card. A press within 400ms of the last one and a held Enter are ignored, so one press never takes over and hands straight back. If the key held the keyboard when the call ended, it moves to the pill. The transcript is a log named "Transcript": a screen reader hears each line once it is final ("Maya: No, both of them…"), the flag once ("Needs you. Asked for €340.00…"), and each change of hands; never word by word, never the ticking time.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- A new line rises 6px and fades in over 320ms; when the transcript grows while you read at the foot, it slides up into place in 320ms instead of jumping. A landed word rises 4px in 320ms.
- The flag's ring draws itself round in 440ms and the point fades in after it. A hand-over line's hairlines grow out from the middle.
- The meter's bars move from script through transforms, never a re-render per frame, and the loop runs only while someone talks and the app gives a loudness. When the talk stops they ease down to rest in 200ms.
- The pill and key words swap in place: the old fades out where it stands in 140ms (cubic-bezier(0.4, 0, 1, 1)), the new rises 5px in 320ms. The key's colour changes over 320ms. The foot folds away in 320ms.
- With prefers-reduced-motion everything changes at once and the meter stands still.

Taking over is one press from any moment, in the same place, and the caller never hears silence.`,
  },
  'after-the-call': {
    folder: 'after-call',
    files: [
      { label: 'React', file: 'after-call.tsx' },
      { label: 'CSS', file: 'after-call.css' },
    ],
    prompt: `Build an "after the call" card for an AI agent product.

An agent took a phone call alone and a person reads it afterwards. A summary on its own asks them to trust it, and a recording on its own asks them to listen to six minutes. Here every line of the summary carries its moment in the call and plays it with one press, and the one thing the agent could not decide comes first.

- One dark card (#1b1b1b), 460px wide at most, radius 20, padding 20. Head: "Call with Maya Lindqvist" in white, 15px semibold on a 24px line; under it "Today 14:02" in grey, 13px.
- 16px down, the call: a 28px round play key (white, #d2d2d2 under the pointer, a dark 13px icon), then the strip, then the time at the right in faint 12.5px tabular figures, the whole length when nothing plays ("6:12"), the playhead's time while it does; only the digit that changed moves.
- The strip is 28px tall and holds as many bars as its width fits: 2px wide, 2px apart, radius 1, from a 2px dot to 28px. Each bar is one slice of the call: the caller's voice in the text colour (#f2f2f2), the agent's in grey (#8f8f8f), a silence a dot at 22% white. Its height is the loudest of the recording's levels under it (0 to 1, handed in by the app). With no levels it never makes up a voice: each turn is drawn as level bars at half height.
- Only the stretches a line on the card points at (the ask, each action, each quote) stand at full strength. The rest of the call steps well back, as scenery: the caller's white to 26%, the agent's grey to 34%, silences as they are. The eye goes to the moments that matter.
- Over the strip, a 16px lane of marks, each over the middle of its stretch: a 6px grey dot for each action, the amber ring with a point (#f5b544, 11px) for what waits. A press plays from it. A click on the strip itself plays from that point: a click, not a pointer going down, so a scroll that starts on the strip never starts the call.
- A row and its mark answer together. With the pointer on a row, on its time, or on the mark itself: the mark grows (a dot by half, the ring by 28%) and a soft flat disc of its own colour (22% strength, 24px) opens behind it, white for an action, amber for what waits; a band opens behind that stretch of the strip (white at 12%, amber at 22% for what waits, 4px taller than the bars each way, radius 6, at least 14px wide), its bars go white and every other bar drops to 22%; and the row itself is lit. No glow anywhere: the disc and the band are flat fills.
- One rule decides the colours: only what waits for a person is white. Everything that is done is grey.
- Section "Waits for you" (13px semibold, white), 22px under the strip. What waits stands in the card's one box (white at 5% with a fine edge, radius 14, reaching 10px past the words on each side): a row with a 20px mark (the amber ring), "Refund €340.00 to Maya" in white 14px medium, under it "Over the agent’s €200.00 limit" in grey 13px, and at the right its time ("1:26") as a quiet key, faint 12.5px, 24px tall. Under the row, inside the box and as wide as it, two raised keys of the same width and weight, 40px, radius 12: "Decline", "Refund €340.00". They are the only raised keys on the card. Under the pointer the whole box lifts to 8%.
- Section "What it did" (its heading grey): one row per action, a faint check, the action in the past tense in grey, regular weight ("Updated Maya’s billing address", "Was 14 Harbour Street" fainter under it), a quiet Undo (words only, 28px, a tint under the pointer) when it can still be taken back, and its time. Rows are 44px at least, with no lines between them. A row turns white while it is the one in question.
- A press anywhere on the ask row or an action row (not on its keys) plays its moment, the same as its time. A row reaches 10px past its words for a 5% white tint under the pointer and while its moment plays, and a second press pauses.
- "What was said" is one grey heading with a small chevron after it, pointing down: the lines are folded away until it is pressed, and the chevron turns up. A line that starts to play opens them by itself. Inside: lines quoted word for word, each a whole row button: the speaker's name in faint 12.5px ("Maya", "Agent"), the line in grey 13.5px on a 20px line, its time at the right. A press plays that stretch of the call.
- Every line (the ask, each action, each quote) carries its own stretch of the call, from its moment to its end, and a press plays exactly that stretch: the ask 1:26 to 1:34, the address change 3:30 to 3:38, the receipt 5:22 to 5:30. While anything plays, the strip's bars drop to 18% (the marked stretches to 40%) and the bars heard since the press light to full; a 2px white playhead with a 2px ring of the card's colour walks the strip at the call's own pace. A row or a quoted line being played gets a 5% white tint and its time turns into three 2px bars moving like a level meter; a quote's words also light white one by one as they are heard. At the end of the stretch the playhead rests 0.9s, then the strip comes back whole.
- Decided: the pressed key takes the whole row and the other fades, then the pair folds away. After a beat (0.5s) the row settles into a record in the same place: the box lets go, the label becomes "Decided" in grey, the ring becomes a green check (#6ee7a0) that draws itself, the words become "Refunded €340.00 to Maya" and "By you at 14:20". A decline becomes a grey check and "Refund declined". The mark on the strip turns into a plain dot. ${oncePerPress('Both answers', true)} A save that fails frees the keys.
- Undone: Undo's room closes, the check turns to a faint undo arrow, the action is struck through in grey and its detail becomes "Undone".
- Keyboard: the play key; the strip is a slider ("The call", "1:26 of 6:12"): Space or Enter plays and pauses, arrows move 5 seconds, Home and End jump. Then each row's time ("Play from 1:26", named "Pause" while its stretch plays), the keys, Undo and each quote. The marks take no Tab stop, since each row's time does the same. When a key the keyboard was on folds away, the keyboard lands on its row's words. A screen reader hears each change once, the latest only: "Refunded €340.00 to Maya.", later "Undone: Updated Maya’s billing address." The slider keeps its value while the call plays and moves on a pause or a jump, so the seconds are never read out.
- Names of the quiet keys show after 400ms under a resting mouse, at once from the keyboard, never under a finger.
- On a card under 380px the two answers stack and a quote's name sits above its words.

Motion:
- The card rises 6px as it arrives (440ms, cubic-bezier(0.23, 1, 0.32, 1)).
- Words that change in place leave 5px upward in 140ms (cubic-bezier(0.4, 0, 1, 1)) as the new ones rise 5px in 320ms.
- The picked key spreads in 440ms; the keys fold 380ms later in 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)). Undo's room closes the same way.
- The playhead eases 320ms when it jumps and moves linearly between ticks while playing.
- With prefers-reduced-motion everything changes at once, the record settles at once, and the meter stands still.

Every summary line can be checked against the call itself, and what waits for a person is never buried under the summary.`,
  },
  'edit-and-resend': {
    folder: 'edit-resend',
    files: [
      { label: 'React', file: 'edit-resend.tsx' },
      { label: 'CSS', file: 'edit-resend.css' },
    ],
    prompt: `Build an "edit and resend" block for the person's message in an AI chat.

A person sent a message, read the answer, and wants to change what they asked. The usual way replaces the message and its answer, so the first try is gone, or opens a big box that pushes the whole thread down. Here the message turns into a box where it stands, and each send is a version: the message and the answer it got switch together, and every earlier try stays one press away.

- A chat column, 456px wide at most. The person's message on the right: a bubble at most 82% of the column, padding 9px 14px, radius 18 18 6 18, 9% white, 15px text on a 22px line. The answer on the left under it, as plain text, 15px on a 24px line.
- Under the bubble, right aligned, 6px down, a row 28px tall. Two icon buttons, 28px with a 16px line icon in grey (rgba(214, 214, 214, 0.62)): "Edit" (a pencil) and "Copy". They show while the pointer is on the message or the keyboard is in the row (150ms fade), and always on a touch screen. The last glyph lines up with the bubble's edge.
- Edit: the bubble becomes a text box in the same place, at the same width (240px at least) and with the same radius, padding and type, so no word moves. It sinks: 24% black with a 1px edge at 10% white, almost white (62%) while the caret is in it. It grows with the text, one line at a time. The caret lands at the end.
- In the same 28px row, at the right: two small raised keys (28px, radius 8, 13px medium): "Cancel", then "Send" in white (#ececec, #d2d2d2 on hover). Escape cancels, Enter sends, Shift+Enter starts a new line. An Enter that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari). Nothing else in the thread moves while editing. Send opens right over the pencil, so for 400ms after the box opens or closes a press does nothing, and neither does the second click of a double click or an Enter held down.
- Send with an empty box: nothing is sent, "Write something first" shows in amber (#f5b544, 13px) left of the keys, and the caret goes back in the box.
- Send: the box settles back into a bubble where it stands. The old answer fades out and its room closes; then the new answer is typed in. A version switch now stands at the right end of the row: a left chevron, "2 of 2" in grey 13px tabular figures, a right chevron. When the count changes, only the digit that changed moves.
- The message keeps the room of its tallest version, up to six lines, with the bubble at the foot of that room: the row under it stays put, and the chevrons stay under the pointer.
- The chevrons step through the versions. Each step swaps the message and its answer together. A chevron with nowhere to go stays, dimmed to 22% white on purpose, and its name says why: "No earlier version", "No later version". It is never disabled.
- Editing an older version makes a new version at the end ("3 of 3"); the one it came from stays as it was, with its answer.
- Names of the icon buttons show in a small near black label (#0c0c0c, a 1px #3a3a3a ring, 12px) over them after 400ms under a resting mouse, at once from the keyboard, never under a finger. Once one shows, the next shows at once until the pointer has been away for 300ms.
- Copy puts the shown message on the clipboard; its icon gives way to a green check (#6ee7a0) in the same place for 1.5s.
- Keyboard: Tab from the message reaches Edit, Copy, then each chevron; Left and Right step the versions while the switch has focus. Cancel puts focus back on Edit, Send on the message. A screen reader hears "Version 2 of 3" once on each change, and the switch is named the same.
- On a touch screen the buttons are 36px and the row 36px tall. The box's words are 16px there, or an iPhone zooms the page, and the box is wider by as much, so each line breaks where it did.

Motion:
- The old answer's words fade in 140ms (cubic-bezier(0.4, 0, 1, 1)); 150ms after the send its room closes in 320ms on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)). The new answer starts 560ms after the send.
- The box settles back in 320ms: its 24% black and bright edge ease into the bubble's 9% white.
- A version step: the message and its answer rise 5px and fade in together, 320ms, cubic-bezier(0.23, 1, 0.32, 1). No slide.
- A digit in the count rolls: the new one in from 60% below in 320ms, the old one out 60% upward in 140ms; going back, the other way.
- A press dips the button at once. With prefers-reduced-motion everything changes at once.

An edit never throws away the earlier try: every version, with the answer it got, stays one press away.`,
  },
  'failed-answer': {
    folder: 'failed-answer',
    files: [
      { label: 'React', file: 'failed-answer.tsx' },
      { label: 'CSS', file: 'failed-answer.css' },
    ],
    prompt: `Build a "failed answer" block for an AI agent product: the agent's answer in a chat when it stops before its end.

An answer can be cut off half-way: the connection drops, the person reaches their usage limit, or they press Stop. The usual way throws the half answer away or covers it with a red error box. Keep every word that arrived, say in one line what went wrong and what happens next, and give the one action that helps.

The answer:
- Plain text, 15px on 22px lines. A blank line starts a paragraph, 12px below the last. A long link breaks where it must.
- Typed as it arrives, with a thin caret (1.5px wide, the colour of the text) after the last character: at least 2 characters every 22ms, and whatever is waiting is typed out within about half a second, so a burst never piles up.
- When it stops, the words end exactly where they stopped. No full stop is added, and no dot or caret is left at the end.
- What is there when the answer is first drawn is drawn at once. The same words are never typed twice.

The line under it:
- It opens once the last word that arrived is typed, 14px under it, by a fold: the grid row goes from 0fr to 1fr (440ms open, 320ms closed) and its words fade in.
- 14px words on 20px lines. An 18px mark on the left, the words 10px after it, the keys pinned at the right end, so they never move when the words change. Each sentence wraps whole. In an answer narrower than 400px the keys stand under the words.
- Small raised keys: 28px tall, radius 8, 13px words. None is white: no key outweighs the answer.
- ${oncePerPress('"Retry now", "Continue" and "Try again"', true)} The version arrows take every press.

Connection lost:
- Mark: a disc tinted with red at 17%, and a red "!".
- "Lost the connection." in soft grey, then, fainter, "Trying again in 0:04". The app counts down whole seconds, as plain text with tabular figures: each second simply replaces the last, with no animation. At nought it tries again by itself.
- Key: "Retry now".
- Offline, with no connection at all: "You’re offline. Waiting for the connection", and no countdown. It tries again the moment the connection is back.
- While it tries: the line becomes one word, "Reconnecting", crossed by a band of light every 2.2s. No mark and no key. A keyboard user who pressed Retry now lands on the line.
- Once through: the line folds away and the answer carries on typing after its last character.

Limit reached:
- Not a fault, so no red. Mark: a grey disc with the hands of a clock.
- "You’ve reached today’s limit." then, fainter, "It resets at 18:00." The app formats the time.
- Key: "Copy what arrived". Pressed, it says "Copied" with a green check that draws itself in 320ms, for 2 seconds, at the same width.

Stopped by the person:
- Mark: a grey disc with a small rounded square, the mark of the Stop button they pressed.
- "Stopped", in faint grey.
- Two keys of equal weight: "Continue" carries on from where it stopped; "Try again" writes a fresh answer.
- Try again keeps the old answer as version 1. Under the answer a small switch appears: a chevron left, "2 of 2" (only the digit that changes rolls), a chevron right. Each chevron is a 28px button with its name in a tooltip; one with nowhere to go stays in its place, dimmed. The left and right arrow keys step through. An older version shows its line without keys.

Screen reader:
- One polite status line, said once when the line opens: "Lost the connection. The answer carries on once it is back." It does not change while counting down, offline or reconnecting. The countdown is never read out.
- A key that goes hands focus on: Retry now to the line, Continue and Try again to the answer.

Motion:
- The mark, words and keys of the line rise 5px and fade in over 320ms on cubic-bezier(0.23, 1, 0.32, 1). When only the words change (offline, then back), only the words rise again.
- Reduced motion: no typing (the words appear at once), no band of light, no roll; the fold and the fades take 1ms.

Never throw away words that already arrived, and never show a failure without saying what happens next.`,
  },
  'commands-and-mentions': {
    folder: 'mention-menu',
    files: [
      { label: 'React', file: 'mention-menu.tsx' },
      { label: 'CSS', file: 'mention-menu.css' },
    ],
    prompt: `Build "commands and mentions" for the prompt box of an AI agent chat.

While writing to an agent, a person types "/" to hand it a tool, or "@" to bring in a colleague or a file. A menu opens beside what they typed, narrows as they type, and what they pick becomes a chip in the text.

The box:
- A dark box (#1c1c1c, radius 20, padding 14px 12px 10px), lit a little from above, with a fine edge at 7% white; while the caret is in it the edge turns 20% and a 2px ring at 50% white stands 2px outside the box. Text 15px on a 24px line; it grows with the text up to six lines, then scrolls inside. Placeholder "Type / for tools, @ to mention" at 50% white. Under the text at the right, a round 32px Send key: quiet grey with nothing to send, white (#ececec, #d2d2d2 under the pointer) once there is text. Enter sends, Shift and Enter makes a new line. Enter that picks a word (Japanese, Chinese) does neither.
- The text is typed into a see-through textarea laid over a copy of the same text, and the copy draws the chips, so both wrap the same and a chip sits exactly under its words. On a touch screen both are 16px, or an iPhone zooms the page.

The menu:
- A "/" or "@" that starts a word opens it. It hangs from that character: below it when there is room, above the box when there is not (a chat box at the foot of a screen opens upward). Which side is settled once, when it opens. 340px wide, or the box's width when that is less, its left edge 12px left of the character and kept inside the box.
- A floating panel: #0c0c0c, a 1px #3a3a3a ring, a soft shadow (0 10px 22px -8px at 90% black), radius 14, padding 6.
- "/" rows, 40px: a filled icon (16px) in a 28px soft square (7% white, radius 8), the tool's name (14px medium, grey rgba(214, 214, 214, 0.62)), then one faint line after a dot: "Summarize · Shorten a thread or file".
- "@" rows come in two groups under small soft titles, "People" and "Files". A person: their initials on a round 28px disc, the name, their team at the right in faint 12.5px. A file: a file icon in the soft square, the name, where it lives at the right ("Finance / Planning"), at most half the row. A long name or path wraps, never cut.
- Typing narrows the list at once: a name matches when one of its words starts with the typed letters, and those letters are lit white and semibold in each name.
- Up to five rows show; past that the list scrolls, and its foot fades over the last 40px only while there is more below.
- At the foot, after an inset hairline, the keys that work, drawn as signs with no box round them: up and down arrows "Move", a return arrow "Pick", "esc" spelled small "Close". Hidden on a touch screen.
- No match: one 40px row and no foot. "Nothing called “invoice”" (no full stop) in the soft grey at the left, and at the right a small "Clear" key (24px tall, radius 8, 8% white, words at 80% white) that takes the typed letters away and shows the whole list again. The menu keeps its width and its corner.

Picking and chips:
- Enter, Tab or a click picks. The typed "/sum" or "@an" is replaced by a chip, "Summarize", "@Anna Keller" or "budget-q3.xlsx", then a space, with the caret after it. A held Enter picks once, and an Enter within 400ms of a pick does not send the message.
- A chip is a soft tile behind its words: 9% white, radius 6, white words (7 to 1 on it). Its 2px of padding is given back by a negative margin, so the words keep their place. Two chips one space apart give up half of that on the sides that face, so they never touch. A chip is one unbreakable unit: its spaces are no-break spaces and a word joiner follows each hyphen or slash, so it never splits across two lines and moves to the next line whole.
- A command's chip is violet, so a tool reads apart from people and files: a tint of #a58bff at 18%, words #cbbcff (7 to 1 on it); lit, the tint goes to 30% with a 1px ring at 55% and words #ddd3ff.
- Resting the pointer on a command's chip, in the box or in a sent message, opens a small card over it after 400ms: the command's icon in a 28px violet square (#a58bff at 16%), its name in 13.5px medium, and its one line in soft grey under it. The same floating look as the menu (#0c0c0c, a 1px #3a3a3a ring, radius 12, padding 8px 14px 8px 8px), at most 260px wide, kept inside the box. It grows from its bottom-left corner, scale 0.95 to 1, 150ms, and leaves in 140ms. In a sent message the chip takes a Tab stop and the keyboard opens the card at once; the card is its description for a screen reader. There it takes no room until it opens, and it moves left to stay 8px inside the window or a box that crops it, since sent messages stand at the right edge. Typing or scrolling the box closes it.
- A chip is one thing: a caret that lands inside it jumps to the edge it was heading for. Backspace right after a chip lights it first (20% white, a 1px ring at 32%); the next Backspace takes it out whole. Typing into a chip's words turns it back into plain text.

Keyboard: the caret never leaves the field. The field is a combobox pointing at the highlighted row (aria-activedescendant). Up and Down move the highlight and wrap, Home and End jump to the ends, Enter or Tab picks, Escape closes the menu and keeps what was typed as plain text. The pointer and the keys share one highlight (7% white, the words brightening); only the keys draw a 2px inset ring. A press in the menu never takes focus from the text. A screen reader hears how many rows match as the list narrows.

Motion:
- The menu grows from the corner nearest its "/" or "@": scale 0.95 to 1 and fade in, 150ms, cubic-bezier(0.16, 1, 0.3, 1). It leaves the same way, 150ms, easing in.
- A new chip's tile fades in over 200ms. Typing is never animated. With prefers-reduced-motion everything changes at once.

The rule never broken: the menu never takes the caret out of the text, and what was typed stays when nothing is picked.`,
  },
  'reply-to-a-line': {
    folder: 'reply-line',
    files: [
      { label: 'React', file: 'reply-line.tsx' },
      { label: 'CSS', file: 'reply-line.css' },
    ],
    prompt: `Build a "reply to a line" chat for an AI agent product: the person quotes a few words of a long answer and asks about just those.

The agent gave a long answer, a plan of several steps, and the person wants to question one line of it. The usual way makes them retype the line or say "the third point", and the agent guesses. Here they select the words, press Reply, and the exact words travel with the question.

- A chat column, 456px wide at most, at the height the page gives it. The thread scrolls inside it, with no scrollbar; an edge fades over 28px only while there is more past it. The box sits under the thread, 16px down.
- The person's message on the right: a bubble at most 82% of the column, padding 9px 14px, radius 18 18 6 18, 9% white, 15px on a 22px line. The answer on the left under it, 16px down, plain text, 15px on a 24px line, paragraphs 12px apart. A long link breaks where it must, so it never runs out of the column. Turns stand 28px apart.
- Selecting words inside an answer paints them a neutral grey (20% white), never an accent. Once the selection rests (at once on a mouse release, 180ms after it stops changing otherwise), a small floating key "Reply" with a quote icon hangs 6px above the end of the selection, reaching 14px back over it: 32px tall, radius 10, near black (#0c0c0c) with a 1px #3a3a3a ring and a soft shadow, 13px medium words, the icon in grey. It grows from the corner nearest the words (scale 0.95 to 1 with a fade, 150ms, cubic-bezier(0.16, 1, 0.3, 1)), and near the column's right side it hangs from its own right edge. With no room above in the thread, when the words run over more than one line, or under a finger (the phone's own menu is above), it hangs 6px below. Pressing it never clears the selection. A selection outside an answer, across two answers, or in an answer still arriving gets no key. A press elsewhere or Escape lets it go.
- Reply: the key leaves (150ms), the browser's selection goes, and the same words take a quieter wash (10% white, radius 6, reaching 3px past the words on each side, each line rounded) that settles from the selection's grey in 440ms and stays while the quote is in the box. At the top inside the box, a quote line opens its room (440ms, cubic-bezier(0.32, 0.72, 0, 1)) and rises in: a 2px rule (36% white, as tall as the words), the words in grey 13px on an 18px line, wrapped and never cut (past three lines they scroll), and a round 32px × at the right named "Remove the quote". The caret goes into the box; its placeholder says "Ask about these words". A screen reader hears "Replying to: <words>" once.
- An Enter that confirms a Japanese, Chinese or Korean word sends nothing (isComposing, or key code 229 in Safari), nor does one held down.
- ${oncePerPress('Send')} It still sends while an answer arrives.
- Send (Enter, or the round key that turns white once there is text): the quote line closes (320ms), the wash in the answer fades (320ms), and the message arrives with the quoted words at its top: the same 2px rule, the words in grey 13px on an 18px line, two lines at most, 6px above the question. A new answer is typed under it. Sending takes the thread to its foot; from there it follows the new words, unless the person scrolls up.
- Pressing the quote in a sent message ("Show these words in the answer: <words>") scrolls the thread so the words stand in view (smoothly, and only if they are out of sight), then lights them: the wash comes up to 20% white in 200ms, holds 600ms, and goes in 360ms.
- Keyboard: every whole answer is a Tab stop. Reached from the keyboard it picks its first sentence at once and shows Reply over it with an Enter sign; the arrow keys step a sentence at a time (Reply glides after it, 320ms), Home and End go to the ends, Enter or Space replies, Escape lets go. A screen reader hears "Sentence 4 of 5: <words>" on each step, and the answer is described as "Arrow keys pick a sentence. Enter replies to it." Tab then reaches each quote in the messages, the box and Send.
- On a touch screen the selection is the phone's own, and Reply hangs below it. The box's text is 16px there, or an iPhone zooms the page.

Motion:
- New turns rise 6px and fade in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The answer's words still to come hold their room unseen, so no line jumps.
- With prefers-reduced-motion everything changes at once, the thread jumps instead of gliding, and lit words still hold 900ms before they go.

The person always sees exactly which words they are replying to, before and after sending.`,
  },
  'memory-notice': {
    folder: 'memory-notice',
    files: [
      { label: 'React', file: 'memory-notice.tsx' },
      { label: 'CSS', file: 'memory-notice.css' },
    ],
    prompt: `Build a "memory notice" line for an AI agent chat: the line under an answer that says what the agent kept about the person.

While answering, the agent saved a fact about the person for later chats ("Dana is vegetarian"). The usual way keeps it silently, or says "Memory updated" without saying what. The person must see the words that are kept, once, where it happened, and be able to change them or drop them right there, not in a settings page.

The line:
- It settles in under the answer once the answer is out: its room opens on a fold (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1)), and the line rises 6px into it and fades in (440ms, 90ms later). 14px words on 20px lines, 14px under the answer.
- A quiet button, 28px tall, padding 4px 8px, radius 8, pulled 8px left so its mark lines up with the answer's words. In it: a filled bookmark (16px, soft grey), 8px gap, "Saved to memory · " in faint grey (50% white), the fact in soft grey (rgba(214, 214, 214, 0.62)), and a 14px chevron pointing down, faint. Each part wraps whole onto the next line before it breaks.
- No accent colour: keeping a fact is neither done (green) nor waiting on a person (amber).
- Under the pointer, or while its card is open: 7% white behind it, the label, mark and chevron turn 70% white, the fact turns white. Open, the chevron flips up.
- After an edit it reads "Updated memory · Dana is vegetarian, eats fish"; after an undo, "Back in memory · Dana is vegetarian". New words rise 5px and fade in over 320ms.

The card:
- The line opens it: a press, a mouse resting on it for 400ms, or Enter and Space. A card the mouse opened closes when the pointer has been off both for 300ms; a press pins it. It closes on Escape, on a press anywhere else, and when the keyboard tabs out of it. Once an edit has changed the words, only Cancel, Escape or Save ends it: a press beside the card or a scroll never loses them. No close button.
- It hangs 6px under the line, its left edge on the line's, and grows from that corner: scale 0.95 to 1 and fade in, 150ms, cubic-bezier(0.16, 1, 0.3, 1); it leaves the same way. 264px wide (never wider than the answer plus 16px), padding 6, radius 14, #0c0c0c with a 1px #3a3a3a ring and a soft shadow (0 10px 22px -8px at 90% black).
- In it: the fact, 14px medium white, inset 10px; under it, 4px down, where and when it was kept as the app words it, "From this chat, just now", 12.5px faint; then, 10px down, two keys of equal weight side by side: "Edit" and "Forget" (28px, radius 8, 13px medium, 8% white, lit a little from above).
- Opened from the keyboard, focus lands on Edit. The arrow keys move between the two keys and wrap; Home and End go to either end. Escape puts focus back on the line.

Edit:
- The fact turns into a field where it stands: the same words at the same place, and a box drawn round them (5% white, a 1px edge at 62% white while the caret is in it, radius 10). The words never move. It wraps and grows with the text; Enter saves, and no new line can be typed. An Enter that confirms a Japanese, Chinese or Korean word saves nothing (isComposing, or key code 229 in Safari). Under a finger the fact and its field are 16px, or an iPhone zooms the page.
- The keys turn into "Cancel" and a white "Save" (#ececec, #d2d2d2 under the pointer, words #121212) in the same places: the same two keys, their words rising in. For 400ms after they change a press does nothing, so a double click on "Edit" does not cancel it, and an Enter held on "Forget" does not press "Undo".
- Escape or Cancel leaves the fact as it was and puts focus on Edit. Save with an empty field says "Write something first" in amber in place of the "From this chat" line and puts the caret back in the field; it is never switched off. Save closes the card and the line's words change.

Forget:
- The card closes and the line becomes "Forgotten", soft grey, beside the same bookmark emptied out (its inside cut away, faint), which comes in from a 4px blur. "Undo" (a small raised key with an undo arrow, 28px) stands at the far right end.
- Under the row, 8px down, a 2px line as wide as the row (track 7% white, fill 50% white) drains from the right over 8 seconds, by transform only. It waits while the pointer is on the row or the keyboard is on Undo. Whatever pressed Forget, the focus lands on Undo, but only a focus that shows (:focus-visible) holds the line: after a click or a tap it runs.
- Undo puts the fact back exactly. When the line runs out, the fact is dropped for good and the row folds away (320ms). Forget is not red: it can be undone.
- Every state keeps the room for that line, so nothing under the notice moves when Undo comes.

Screen reader: one status line says each change once: "Saved to memory: Dana is vegetarian" a moment after the line is in the page, "Memory updated: …", "Forgotten. Undo available for 8 seconds", "Restored: Dana is vegetarian". The line is a button with aria-expanded; the card is a dialog named "What is remembered". The time left is never read out.

Reduced motion: everything changes at once, except the 8 seconds of Undo, which keep their length.

The rule never broken: nothing is kept about a person without them seeing the words once, and dropping it is one press, never buried in a settings page.`,
  },
  'side-panel': {
    folder: 'side-panel',
    files: [
      { label: 'React', file: 'side-panel.tsx' },
      { label: 'CSS', file: 'side-panel.css' },
    ],
    prompt: `Build a "side panel" for an AI agent chat: a long result opens beside the chat, and every rewrite of it is kept as a version.

The agent wrote something long, a document, that is too big for a chat bubble. The usual way pastes it into the thread, where the next question scrolls it away, or opens it full screen, where the chat is gone. Here a small card stands in the chat and the document opens beside it, so the person reads it while they keep talking. Each change they ask for writes a new version; the earlier ones stay one press away, and the chat and the panel always show the same one.

- A scene 560px tall. The chat is a column 340px wide that never changes width: centred while the panel is shut, at the left while it is open. The panel takes the rest, 16px to its right.
- The agent's line is typed with a thin caret, 15px on a 24px line. Under it, 10px down, the card: at most 280px wide, padding 8px 14px 8px 8px, radius 14, 5% white with a 1px ring at 6%. In it a 38px tile (radius 10, 7% white) holding a filled document icon (20px, soft grey), then the title in 14px medium white and, under it, a 13px soft grey line: "Document · 5 sections", or "Version 2 · 5 sections" once there are several. The whole card is one button, read as "Open"; while its version is open it reads "Close", lights up (10% white, a 22% ring, the icon white) and a resting mouse shows "Close" over its right end.
- While the agent writes, the card's line says "Writing…" with a band of light crossing it every 2.2s; then the section count rises in.
- The panel: #1b1b1b, radius 20, a 1px ring at 6% white and a soft shadow. A head 56px tall: the title (15px semibold) at the left, lined up with the text below; at the right a version switch ("‹ 2 of 2 ›", 13px soft grey tabular figures, shown once there are two versions), Copy and ×. Each is a 28px icon button with a 16px line icon; its name hangs under it after a 400ms rest, at once from the keyboard, never under a finger. A chevron with nowhere to go stays, dimmed to 22% white, named "No earlier version" or "No later version".
- The body scrolls inside the panel: headings 14px semibold on 22px, paragraphs and lists 14px on 22px at 84% white, 22px between sections, padding 4px 24px 32px. A table in 13px tabular figures, figures right aligned, hairlines between rows. Once scrolled, a 12px shade with a hairline shows under the head; at the top it is gone.
- Writing: the text arrives into the panel with the caret after the last character; untyped words hold their room. A first draft is followed down as it grows, unless the person scrolled up. The panel opens by itself when the agent starts writing, without taking focus.
- A change ("Make the costs section shorter"): a new card stands under the new line, the switch says "3 of 3", the panel scrolls to the section that changes and types only that section. A 2px rule (42% white) stands 13px left of it while it is written and fades 2s after it settles.
- Switching versions: the body swaps and the matching card in the chat lights up. Pressing another card shows its version; pressing the lit card shuts the panel. A version is never changed in place.
- Copy puts the shown version's text on the clipboard; its icon gives way to a green check (#6ee7a0) for 1.5s and its name says "Copied".
- Closing: × or Escape (with focus in the panel). Focus goes back to the card of the version that was open.
- ${oncePerPress('The cards and ×')} The version arrows take every press.
- Under 720px wide the panel is a sheet over the chat, full height, with a back arrow ("Back to the chat") at the left of the head instead of ×; the chat behind it is inert.
- Keyboard: a card is a button with aria-expanded. Opening it with a press puts focus on the panel's title; Tab then reaches the switch, Copy, close and the body, a focusable region named "Q3 board update, version 3 of 3". Left and Right step the versions while the switch has focus. A screen reader hears "Q3 board update opened" and "Version 3 of 3", each once.

Motion:
- The panel comes in from the right on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1)) in 440ms while the chat slides left in the same time; shutting, both go back in 320ms. Both move by transform only, so no line of text rewraps.
- A version swap: the body rises 5px and fades in, 320ms, cubic-bezier(0.23, 1, 0.32, 1). In the count only the digit that changes rolls: in from 60% below in 320ms, out upward in 140ms; going back, the other way.
- A new card rises in over 440ms. A press dips a button at once.
- With prefers-reduced-motion everything moves at once; the text still arrives as it is written.

A rewrite never replaces what the person read: every version stays one press away, and the chat and the panel always show the same one.`,
  },
  'draft-to-send': {
    folder: 'draft-send',
    files: [
      { label: 'React', file: 'draft-send.tsx' },
      { label: 'CSS', file: 'draft-send.css' },
    ],
    prompt: `Build a "draft to send" card for an AI agent product: an email the agent wrote for the person to send.

The person asked the agent to write to someone. The agent wrote the email, but it goes out under the person's name, so it waits for them: they see who gets it, change any word, and press Send themselves. The usual way either sends at once or hands over a block of text to copy into a mail app. Here the email is ready to go where it stands, and nothing leaves until Send.

- A card in the chat, 440px wide at most, padding 20px, radius 20, #1b1b1b with a 1px edge at 6% white. 14px text, #f2f2f2.
- ${glowOf('While the email waits for Send')}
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
- ${lightOf('Sent')} Undone, it fades where it is.
- With prefers-reduced-motion everything changes at once, with no band of light; the rewrite is still typed in as it arrives.

Nothing is sent until the person presses Send, and they always see exactly who gets it.`,
  },
  'options-side-by-side': {
    folder: 'side-options',
    files: [
      { label: 'React', file: 'side-options.tsx' },
      { label: 'CSS', file: 'side-options.css' },
    ],
    prompt: `Build an "options side by side" card for an AI agent chat: the agent found a few ways to do something and lays them out to choose from.

The agent came back with three quotes for shipping 40 boxes: Road, Rail and Air. The usual way lists them one under another, so the person scrolls back and forth to compare, or the agent picks one and asks "OK?". Here the same facts stand on the same rows, one column per option, with a Pick key under each. The agent may say which one it leans to, but it never picks for the person.

The card:
- At most 600px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. A title, 15px semibold on 24px ("40 boxes to the new shop"), and under it, 2px down, where the options came from in 13px soft grey (rgba(214, 214, 214, 0.62)): "Quotes from Halden Freight, valid until 6 Mar".
- 14px down, one grid for every row, so a value always stands level with its label and its neighbours: a 104px label column, then one equal column per option, 10px padding each side.
- Each column's head: a 24px room for the agent's mark, the name in 14px medium with a 16px filled icon (soft grey) 7px before it, then the price, 4px down, 22px semibold on 28px, tabular figures. Every column keeps the same room for the mark, so the names line up.
- The agent's mark: a neutral pill, "Suggested", 24px tall, padding 0 9px, radius 8, 7% white, 12px medium white. No colour: a suggestion is neither done nor a warning.
- Then one row per fact (Arrives, Tracking, Insured to, CO₂): each at least 40px tall with a hairline above (7% white), 13.5px. Labels are soft grey. In each row the best value is green (#6ee7a0) and medium, the others soft grey; the best price is green the same way. Green says "best here", so the eye finds the strengths without a badge or a box. A row can have more than one best (Tracking: Road and Air both "Live").
- Under the rows, one Pick key per column: a raised key, 40px tall, up to 168px wide, radius 12, 8% white lit a little from above, 14px medium white. All three the same weight: the layout never pushes toward one.
- Under the card, 12px down and lined up with the card's text (20px in), the agent's reason in one sentence, 13px soft grey: "Road is suggested: tracked live and in by Thursday, at a third of the price of air."
- The part takes formatted strings: prices, dates and amounts come as the app writes them.

Lighting a column:
- The column under the pointer, or holding the keyboard, lifts: a 14px-radius tint at 3.5% white with a 3.5% ring runs from the head to the key, fading in 150ms. The eye can read down it. With nothing pointed at, the suggested column rests lifted the same way, so the card has one place to start reading; the tint moves to whichever column the pointer is on.

Pick:
- Picked: ${foldsInto('the option in medium and its price in soft ("Rail €356")', 'the picked option alone', 'a small raised "Change" key (28px, radius 8)')}
- Opened, the other columns are gone and the picked one has their room as a plain box of facts: all its values and its price are white, as nothing is left to compare. The mark stays only if the picked option is the suggested one.
- Under the facts the card says what happens next, in 13.5px soft grey: "Next, I book a pallet slot at the rail depot for Mon 9 Mar."
- The reason under the card folds away: it was only for choosing.
- Change puts all the options back exactly as they were, and the keyboard goes back to the key that was pressed.
- ${oncePerPress('The picks and "Change"')}

Narrow (the card under 480px wide; it reads its own width, not the window's):
- The three columns stay side by side. Each label becomes a 12px caption over its row, running the full width with its own hairline, and the three values sit under it. The label column goes to nothing.
- Prices go to 17px on 24px; names to 13.5px; values to 13px. The column tint is off.

Keyboard and screen reader:
- Tab reaches each Pick key in turn; holding focus lights its column. A key's own word does not say which option it picks, so a screen reader hears "Pick Rail", and "Rail is picked. Change" on the key in the row.
- The grid is a table: the option names are column headers, the fact labels row headers. A best value is followed by ", best" for a screen reader, so green is never the only sign.
- One status line says each change once: "Rail picked. Next, I book a pallet slot at the rail depot for Mon 9 Mar." or "Back to all three options."
- Folded columns are inert, and so is all of the card's inside while only the row shows.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)), then fills from the top: the heads, each row 72ms after the one above, the keys last, the reason after them.
- ${lightOf('Picked')}
- Going back, the card opens in 440ms.
- A press dips the key at once (scale 0.97).
- With prefers-reduced-motion everything changes at once.

The rule never broken: every option looks equally pickable. The agent's suggestion is said, never pre-selected.`,
  },
  'form-in-chat': {
    folder: 'chat-form',
    files: [
      { label: 'React', file: 'chat-form.tsx' },
      { label: 'CSS', file: 'chat-form.css' },
    ],
    prompt: `Build a "Small form in chat" card for an AI agent product.

The agent needs a few details before it can go on (a date, how many people, a budget) and asks for all of them at once in a small form inside the chat, under one line of its own. It fills in what it could find itself. Asking one question at a time takes a dozen turns, and a value the agent guessed that looks like one the person typed gets sent unread: here every guess says where it came from until the person changes it.

- A card up to 440px wide, padding 20px, radius 20, #1b1b1b with a 1px edge at white 6% and a soft shadow under it. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- ${glowOf('Once nothing that must be filled in is missing and only Send is left')}
- Head: the title (15/24, 600), "Room for the team day", and under it in soft 13/18 what the details are for: "I’ll look for rooms near the office with these."
- Fields, 16px under the head, in two columns 12px apart, rows 16px apart; a field may take the whole row. Each has its label above it (12.5/18, 500, soft), with a faint "(optional)" right after the label, 4px from it, for a field that is not required.
- A text field: 36px, radius 10, rgba(0, 0, 0, 0.24) with a 1px edge at white 38%, 50% under the pointer, 82% while typing; 13.5px words, 16px on a touch screen, so a phone does not zoom in. It may show a soft prefix inside, before the value ("€").
- A count: the same box, the number at the left with a soft unit after it ("8 people"), and two quiet icon keys at the right (minus and plus, 28px, radius 8). Only the digit that changes rolls: 60% up and fading in 320ms, the old one leaving 60% the other way in 140ms. At the end of the range a key is dimmed on purpose and its name says why ("At least 1"). The number itself is a spinbutton: arrows move it by one, Page Up and Down by five, Home and End to the ends.
- Options to pick any of: chips 32px tall, radius 10, 13px words, raised (white 7%, a 1px edge at white 4%) with white words and a faint plus; picked, the chip is pressed into the card: a sunk fill (black 30%, a 1px inner shadow at the top, a 1px edge at white 8%, no light on top), white words, and a check (stroke 2.5) in the plus's place, so the chip never changes width. The plus goes in 80ms and the check draws itself in its place, the stroke running from its short arm up the long one (dash offset from the whole path to 0), 320ms on cubic-bezier(0.32, 0.72, 0, 1). Unpicked, the check fades in 140ms and the plus comes back. Colours ease over 200ms; a press shrinks the chip to 97% in 75ms. A picked chip's hover name says what pressing it does: "Not needed".
- A guess: a field the agent filled carries a soft note under it, 6px down, 12.5/18, saying where the value came from: "From your calendar: the team’s free day", "From your team list". The moment the person changes the value the note fades, and its line stays empty. Nothing else marks it: the value itself reads like any other.
- Then one white key the width of the card, 20px under the fields, 40px, radius 12: "Send details" (#ececec, words #121212, hover #d2d2d2). ${oncePerPress('It', true)}
- Sent too early: Send is never switched off. Pressed with a required field empty, that field's edge turns amber at 55% (full amber while the person is in it), a line in amber under it says what is missing ("Add the most you’d pay."), and the keyboard goes into the field. As soon as it has a value the line fades. A field that can have a line under it holds its room from the start, 24px, so nothing under it ever moves: not while typing, not when Send is pressed.
- Sent: ${foldsInto('"Details sent" in medium', 'the answers', 'a small raised "Change" key (28px, radius 8)')} The answers are label and value rows, 13.5/20, at least 40px tall: the label soft in a fixed 64px column, the answer (500) left-aligned 12px after it, rows divided by hairlines (white 7%); a value nobody gave reads "None". Change opens the form again with every answer in it.
- Keyboard: Tab goes through the fields in reading order, one stop for a count and one per chip; Enter in a text field sends. Opened again with Change, focus lands on the first field. A screen reader hears each field's note with it, "Add the most you’d pay." once when Send finds it empty, and the answers once when sent.
- A narrow card (under 340px of room): one field to a row.

Motion: the card rises 6px and fades in (440ms, quint), then each field one after another, 72ms apart, the key last. Under a field only the words change: the old ones fade in 140ms, then the new ones come in over 320ms. ${lightOf('Sent')} Everything else then changes at once.

Never send a value the agent guessed as if the person had said it: every guess shows where it came from until the person touches it.`,
  },
  'pick-a-time': {
    folder: 'pick-time',
    files: [
      { label: 'React', file: 'pick-time.tsx' },
      { label: 'CSS', file: 'pick-time.css' },
    ],
    prompt: `Build a "Pick a time" card for an AI agent chat: the agent found the times that suit everyone, and the person books one.

The person asked for 30 minutes with Dana this week. The usual way is a list of times in a sentence ("Tue 11:00, Tue 14:00 or Thu 10:00?"), with no time zone, and an agent that books the first one the person mentions. Here the free times sit on a day strip, the time zone never leaves the card, and nothing is booked until the person presses Book.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- ${glowOf('Once a time is picked and only Book is left')}
- Head: the title, 15px semibold on 24px ("30 min with Dana Whitlock"), and under it, 2px down, in soft 13/18: "Times you’re both free · your time, UTC+1". The time zone is in this line in every state. At the head's right, two 28px icon keys (radius 8, 16px chevrons) move a week back or on. At the first or last week an arrow stays, dimmed on purpose (white 24%), and its name says why: "No earlier days".
- 16px down, the day strip: a sunk track (radius 12, 4px inside, black 18% with an inner shadow) holding five equal days, 48px tall. Each day is a weekday in faint 12/16 over its date in 15/20 medium; today reads "Today" in place of its weekday. A raised thumb (radius 8, #343434 to #2d2d2d, lit from above) sits under the day picked and slides to a new one in 320ms.
- 12px under it, the day's free times, four to a row, 8px apart: raised keys 56px tall, radius 12, the time centred, 8% white lit a little from above, 13.5px medium, tabular figures. The room is always as tall as the busiest day's times, so changing day never moves Book. A day with nothing free stays pressable and says so in one row, in soft 13px: "Nothing suits you both on Wednesday".
- A press answers at once: the key shrinks to 0.97 in 75ms and eases back in 200ms.
- Picked: the key is pressed in. Its top light and shadow go and it sinks into the card (black 30% with an inner shadow), the time stays #f2f2f2, and a small 14px check (stroke 2.75) in its top-right corner, 9px from the top and 10px from the right, draws itself from the short arm through the long one, 320ms on cubic-bezier(0.32, 0.72, 0, 1), as if ticked. Picking another time fades the old check in 140ms. Not a white fill: white is Book's alone. Pressing it again unpicks it, and its name says so: "Press again to unpick".
- 16px down, one white key the width of the card, 40px, radius 12 (#ececec, words #121212, hover #d2d2d2): "Book", and "Book 11:00" once a time is picked. Its width never changes.
- The part takes formatted strings: days, times, the zone and the meeting's when come as the app writes them.

Book:
- Book is never switched off. Pressed with no time picked, an amber line folds open under Book, so Book never moves, "Pick a time first", and the keyboard goes to the first time.
- Pressed with a time, the key reads "Booking…" until the answer comes back. A second press does nothing.
- Booked: the day strip and the times fold away while the meeting folds in, 440ms on the drawer curve. The line under the title swaps to "Invites sent · your time, UTC+1"; the week arrows give their corner to a green "Booked" pill (24px, radius 8, green at 13%) whose check draws itself.
- The meeting is label and value rows, 40px or more each, 13.5px, the label soft in a 64px column, divided by hairlines (white 7%): When "Tue 10 Mar, 11:00 – 11:30", With "You and Dana Whitlock", Where the video link. Then two equal raised keys, 8px apart: "Change" and "Add to calendar". Change opens the times again with the booked time still picked.
- Taken: if the time goes to someone else before it is booked, it fades and shrinks where it stood (140ms, the exit curve), then the times after it slide over to their new places (440ms). Their room stays as tall as it was. A line folds open under Book: a red "!" disc and, in soft 13px, "11:00 was just taken. The other times are still free." Nothing is picked.

Narrow (the card's own width, not the window's):
- Under 390px of room, three times to a row, so a picked time's check never touches its words.
- Under 360px, the time zone takes its own line under "Times you’re both free" instead of breaking after the dot.
- Under 320px, the weekdays go to 11px. Under 280px, Change and Add to calendar stand one over the other.

Keyboard and screen reader:
- The days are one group of toggle keys, the times another; the arrow keys, Home and End move along each. A day's name says what it holds: "Tuesday 10 March, 5 times free".
- Booked with the keyboard in the picker, focus moves to the card's head; Change puts it back on the picked time.
- One status line says each change once: "Tuesday 10 March: 5 times free.", "11:00 picked. Press Book to book it.", "Booking 11:00.", "Booked Tue 10 Mar, 11:00 – 11:30, with You and Dana Whitlock. Invites sent.", "11:00 was just taken. Pick another time."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the days come in 36ms apart, each rising 6px, then the times the same way, each rising 5px.
- Changing day or week replays the times; the thumb slides. A press dips a key at once.
- Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed); what leaves fades in 140ms, before its room closes.
- ${lightOf('Booked', { climb: 170, from: "the card's foot, where Book was" })} Taken by someone else, there is none.
- With prefers-reduced-motion everything changes at once: the check appears whole and a taken time simply goes. Names still wait 400ms for a resting mouse.

The rule never broken: the time zone is always on screen, and nothing is booked until the person presses Book.`,
  },
  'order-summary': {
    folder: 'order-summary',
    files: [
      { label: 'React', file: 'order-summary.tsx' },
      { label: 'CSS', file: 'order-summary.css' },
    ],
    prompt: `Build an "order summary" card for an AI agent chat: the agent put an order together and asks the person to pay for it.

The person asked the agent to reorder the paper and ink they bought in February. The usual way is a sentence ("That's €412.60, shall I go ahead?") and an agent that charges the card on "yes", or a checkout page somewhere else. Here the order sits in the chat as lines the person can change, the sums follow every change, and the one key that pays names the exact total. Nothing is charged until it is pressed.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- ${glowOf('While the order waits for Pay')}
- Head: the title, 15px semibold on 24px ("Paper and ink reorder"), and under it, 2px down, where it came from in soft 13/18: "For Okapi Print Studio, from your February list".
- 12px down, one line per thing, each with a hairline over it (7% white), 9px above and below. A grid: the name (14px medium) over what one is and costs (soft 13/18, "250 sheets, €38.90 each"), both wrapping and never cut, then the count, then the line's price (14px medium, tabular figures, right-aligned in at least 72px, more when a price needs it), then × (a 28px icon key, radius 8, soft 15px icon). 10px between columns.
- The count: a sunk box 32px tall, radius 10, black 24% with a 1px edge at white 10%, holding a minus key, the number and a plus key (keys 28px, radius 8, soft 14px icons). At 1 the minus key is dimmed on purpose (white 26%) and its name says why: "At least 1: remove it with ×". The number is a spinbutton: the arrows move it, Home and End go to 1 and the most.
- Under the lines, a hairline, then Subtotal, Delivery and "VAT 20%" in rows 28px tall (labels soft 13px, amounts 13.5px), then Total, 34px, in 15px semibold with its label in 14px medium. Every amount ends on the same edge as the line prices: the sums keep the room × takes, 38px, at their right.
- Then one hairline and two rows read the same way as the sums, 28px each with no line between them: "Ship to" and "Pay with" at the left (soft 13px), the value at the right in 13.5px ("14 Kiln Yard, Lindenmoor", "Card ending 4417"), ending where the prices end. In the × column, a quiet pencil key (lucide Pencil, 14px, the same 28px key and grey as ×) named "Change address" and "Change card"; its name shows over it, hung from its right edge, after 400ms under a resting mouse or at once on keyboard focus. So the ×s, the pencils and every right edge make one column. A long address wraps to a second line, right-aligned and whole, never cut; the pencil stays level with its first line.
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Cancel" (raised, 8% white) and "Pay €412.60" in white (#ececec, #d2d2d2 on hover, #121212 words). The key always names the exact total, in tabular figures; its width comes from the grid, so a new total never moves it.
- The part does no sums: the app hands in every amount as it writes it and works them out again after each change. A whole amount reads "€412", never "€412.00"; one with cents keeps two decimals ("€9.90").

Changing the order:
- A count goes up or down by one; the line's price, the subtotal, the VAT, the total and the key's total all follow. In each amount only the characters that change roll: the new one comes in from 60% below in 320ms (cubic-bezier(0.23, 1, 0.32, 1)) while the old one leaves upward in 140ms; going down, the other way.
- × takes a line out: in the same room, the line gives way to its name in soft grey over a faint "Removed", and a small "Undo" key with an undo arrow where the count and price were. Nothing under it moves. Undo puts it back as it was.
- A pencil swaps its row's value; the new words rise 5px and fade in, 320ms.

Pay:
- Pressed, the key says "Paying…" and stays white; it is never greyed. Cancel fades out in 140ms (there is nothing left to cancel). The count boxes, × and both pencils fade out too (140ms), and the column they stood in closes up: every price, sum and row value slides 38px right to the card's edge, transform only, 320ms on cubic-bezier(0.23, 1, 0.32, 1). Each count stays as a soft number just left of its price, never written with ×; until then it is unseen there and takes no press, as it lies over the plus key.
- Paid: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Paid" in medium, the total in soft, and a faint chevron at the right end. The words of the order fade in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it.
- The row is one key, 44px tall. A press opens what was paid for under a hairline (440ms, 320ms to close) and the chevron turns over: the title, the lines, the sums, where it goes and what paid, then one more row, "Receipt sent" and the order's number ("OK-20418"). Removed lines are gone: they were never part of it.
- Declined: a line folds open under the keys, 12px down, so the keys never move: a red "!" disc (#ff8a7e on a 17% red disc, 18px) and "Your bank declined it." in the text colour, then "Nothing was charged." in soft, 13/18. The white key turns into "Use another card"; a new card puts the key back to "Pay €412.60". A key that has just changed takes no press for 400ms, no second click of a double click and no held Enter, so "Use another card" and Undo never go on to pay.
- Pressed with nothing left in the order, Pay says "Nothing left to pay for. Put something back first." in amber (#f5b544, 13px) in the same place, and the keyboard goes to the last Undo.
- Cancel folds the order away under the title (440ms open, 320ms closed); one line says "Order cancelled" and "Nothing was charged", with a small Undo.

Keyboard and screen reader:
- Tab reaches each count, each ×, each pencil and the keys. × names itself to its left ("Remove", and "Remove Matte paper, A3" to a screen reader); the count keys under them, after 400ms under a resting mouse, never under a finger.
- Focus never falls to the page: × moves it to that line's Undo and Undo back to ×; paid, it lands on the row that opens the order; cancelled, on the line that says so.
- One status line says each change once: "Matte paper, A3: 5. Total €459.28.", "Gloss paper, A4 removed. Total €356.86.", "Paying €412.60.", "Paid. Order OK-20418. Receipt sent.", "Your bank declined it. Nothing was charged. Use another card."

Narrow (the card's own width, not the window's): under 340px of room each line takes two rows, the name with × at its right over the count and the price; the price leaves the × column free, so it still ends where the sums and rows end.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top: the head, each line 72ms after the one above, the sums, the rows, the keys last.
- Words that change rise 5px and fade in, 320ms. A press dips a key at once (scale 0.97).
- ${lightOf('Paid', { from: "the card's foot, where Pay was" })} Declined, there is none.
- With prefers-reduced-motion everything changes at once; names still wait 400ms for a resting mouse.

The pay key always shows the exact total, and nothing is charged until the person presses it.`,
  },
  'record-card': {
    folder: 'record-card',
    files: [
      { label: 'React', file: 'record-card.tsx' },
      { label: 'CSS', file: 'record-card.css' },
    ],
    prompt: `Build a "Record card" for an AI agent chat: the agent found a record in another system, a customer in the person's CRM, and shows it with quick actions.

The person asked what's new with a customer. The usual answer is a paragraph of facts with no source and no age, and actions that say "Done" without saying where they went. Here the facts sit in rows, the card says where they came from and when they were read, and every action names the system it lands in.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- Head: a 36px tile (radius 10, white 8%) with a filled 18px building icon, then the name, 15px semibold on 24px ("Halden Freight"), and under it in soft 13/18 one line: "Customer since 2021". At the head's right end, a tertiary key: "Open in CRM" with a 15px arrow out, 13px medium soft words, no fill, 32px tall, radius 10, its words lined up with the card's text edge. Under the pointer it takes a 6% white tint, the words go white and the arrow moves 1.5px up and right (200ms) and back.
- 12px down, the facts as label and value rows, 40px each, 13.5px, the label soft in an 88px column, the value medium with tabular figures, divided by hairlines (white 7%): Contact "Dana Whitlock", Plan "Growth, billed yearly", Invoices "2 open · €3,180", Last contact "Tue 3 Mar · email", Owner "Anna Keller".
- One small amber mark on the card, beside the invoices: "1 overdue", 20px tall, radius 6, 12px medium, amber #f5b544 on amber at 13%.
- Under the facts, after one more hairline, a 40px row in soft 13px: "From your CRM · read 2 min ago". At its right a 28px refresh icon key (radius 8) whose name says where it reads from: "Read again from your CRM".
- 12px down, two raised keys of one weight, 40px, radius 12, 8% white lit a little from above, 8px apart: "Email" and "Log a call". They are equal while their words fit; past that each keeps its words and the other takes what is left.
- The part takes formatted strings: money, dates and times come as the app writes them.

Log a call:
- Pressed, a row folds open under the keys (440ms, drawer curve): a sunk one-line field, 40px, radius 12, "What was said, in a line", and a white key, "Save to CRM" (#ececec, words #121212, hover #d2d2d2). The keyboard goes to the field. Log a call takes a lighter paint while it is open; pressed again, or Escape, folds it away.
- The note may be empty, so Save is never switched off. Pressed, it reads "Saving…" until the CRM answers; a second press does nothing.
- Saved, the row folds away (320ms) and Last contact reads "Just now · call", rising 5px, with a 14px green check (#6ee7a0) that draws itself after it.

Stale:
- Read long enough ago, the line reads "read 2 hours ago" and refresh is the suggested action: the same key grows from its right edge into a white key, the icon and "Refresh". Nothing beside it moves.
- Pressed, it shrinks back to the icon, which turns once; "read 2 hours ago" becomes "reading…" under a moving band of light; a band passes once over every value, row after row, its dimmest stop the soft grey and both ends the words' own colour. Then the line reads "read just now".

Narrow (the card's own width, not the window's):
- A value and its mark that do not fit one line put the mark under the value. A value too long for the line wraps, inside a word if it must, and so does the name: neither is ever cut. Only the key out may end in dots, and it takes 55% of the row at most.
- On a touch screen the note's words are 16px, or an iPhone zooms the page when it is tapped.
- Under 340px of room the label column is 80px, and "Read 2 min ago" takes its own line under "From your CRM" rather than breaking after the dot.

Keyboard and screen reader:
- The facts are a description list named "Record"; the check is named "Logged". Open in CRM, as a link, says it opens in a new tab.
- A held Enter counts once on every key, and Save ignores a press within 400ms of the note opening, so opening the note never saves an empty call.
- Log a call says whether its note is open. Saved or closed with the keyboard in the note, focus goes back to Log a call.
- One status line says each change once: "Saving the call to your CRM.", "Call logged in your CRM.", "Reading Halden Freight again from your CRM.", "Read just now."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the head, each row, the source line and then the keys follow 36ms apart.
- Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed); what leaves fades in 140ms, before its room closes. A press dips a key at once.
- With prefers-reduced-motion everything changes at once and the reading words are plain soft text; names still wait 400ms for a resting mouse.

The rule never broken: every action says which system it lands in, and the card says when its data was read.`,
  },
  'generated-images': {
    folder: 'gen-images',
    files: [
      { label: 'React', file: 'gen-images.tsx' },
      { label: 'CSS', file: 'gen-images.css' },
    ],
    prompt: `Build a "Generated images" card for an AI agent chat: the agent made four images, and the person picks one, asks for variations of it, or compares two.

The person asked for a riso poster for Okapi Print Studio’s open day. The usual way is four pictures in a row and a "Which one?" that the person answers in words, then a second row of variations nobody can trace back. Here every image has a number, the one chosen is always pressed in with a check, and every variation says which image it came from.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62).
- Head: the title, 15px semibold on 24px ("Open day poster"), and under it, 2px down, in soft 13/18: "Riso print, 1080 × 1080". At the head's right, centred on both lines, one small raised key, 28px, radius 8, 13px, as wide as its words: "Compare", there once all four are made.
- 16px down, a square stage the card’s width. In it the four images, two by two, 8px apart, radius 12, each, once made, with its number in its bottom-right corner, 8px in: a tag 20px tall, radius 6, #0c0c0c, 12px medium white.
- On the image under the pointer or the keyboard: "Use" and "Vary" at its bottom-left, 8px in, 6px apart, and a 28px "Look closer" key with a 14px expand icon at its top-right. These are floating keys: 28px, radius 8, #0c0c0c, 13px medium white, so they read over any picture. They fade in (150ms) as they slide 4px in from their edge (200ms). On a touch screen they are always there. Look closer, or a press on the picture, grows that image to fill the stage, with Use and Vary still on it, and its key becomes a shrink icon named "Back to all", in the same corner. A press on the picture goes back too.
- The part takes each image as the app renders it, with its alt text and its number. The pictures may be as colourful as they like; nothing around them is.

Making:
- The four arrive one by one. Until its picture is ready, each square is a sunk placeholder (white 2.5%, radius 12) printed with a faint halftone screen: dots 3px across on a 7px grid at white 9%, and a wave of bigger ones (3.5px, white 34%) sweeping across it diagonally every 2.2s, each square at its own point in the wave.
- Made, the picture shows through the same 7px dot grid: the dots grow from nothing until they close up into the whole picture, 1.4s on cubic-bezier(0.55, 0, 0.3, 1). Under them a dim copy of the picture (blur 16px, saturation 0.6, scaled 1.1, at most 60% over the dark square) shows its colours first and fades as the dots close, clipped to the square. An image already made when the card appears just fades in, 560ms.
- Three other ways of making ship with it, picked by one setting: Sharpen (a soft spot of light, half the square wide, drifts, then three rough looks, each sharper), Scan (a soft band of light, brightest along its foot, scans down, then the sharp picture comes down over a blurred one, its edge feathered over 22%, with no line on it) and Glow (soft clouds turn, then the picture comes into focus out of a blur of its own colours). Halftone is the default.
- The line under the title reads "Making 4 images" under a moving band of light, and goes back to the detail once all four are there.

Use and Vary:
- Use: the image grows out of its own place in the grid until it fills the stage, 440ms on cubic-bezier(0.23, 1, 0.32, 1), and four subtle variations are made from it. Vary does the same and makes four strong ones. The corner key becomes "All 4" with a 14px chevron left, which goes back to the grid. Its number stays in its corner.
- Under the stage, a "Variations" row folds open: the label, 13.5px medium, and at its right a Subtle and Strong switch (a sunk track, radius 12, 4px inside, black 18%; keys 28px, 12.5px; a raised thumb, #343434 to #2d2d2d, slides under the chosen one in 320ms). Changing it makes the four again.
- Each view puts other keys where the last ones stood, so the second click of a double click, a held Enter and a press within 400ms of the view changing are ignored, and so is any press while the last request is still open.
- 10px down, five equal squares, 8px apart, radius 10: the image itself first, captioned "Image 2", then the four variations, each captioned "From 2" (12px soft, left-aligned, white when chosen). While they are being made, the label reads "Making variations" under the moving light, and each square waits like the grid did.
- Choosing a variation crossfades the large image to it (320ms), and its corner tag reads "From 2". Pressing the chosen variation again goes back to the image it came from; its name says so: "Back to 2".
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Download" (raised, 8% white; once the download is done its arrow turns into a check for 1.6s) and white "Use this" (#ececec, words #121212, hover #d2d2d2), both shaded a little lighter at the top.
- Use this: the keys and the variations fold away, the line under the title swaps to where it went, "Added to the open day post", and the corner key gives its place to a green "Used" pill (24px, radius 8, green #6ee7a0 at 13%) whose check draws itself. The large image keeps its "From 2".

Chosen:
- A chosen image, in the grid while pairing or in the strip, is pressed in: its picture shrinks to 0.94 (0.86 in the strip) into a well of black 30% with an inner shadow, so the card shows round it. Not a white ring: white is Use this alone.
- In its top-right corner a small check, 12px, stroke 3, 7px from the top and right edges, on a quiet 18px #0c0c0c disc with a ring of white 14% so it reads over any picture. It draws itself from the short arm through the long one, 320ms on cubic-bezier(0.32, 0.72, 0, 1). Unpicked, it fades out in 140ms.

Compare:
- Compare: the line under the title reads "Pick two to compare", the corner key becomes "Cancel", and the four images become toggle keys. A marked one is pressed in with its check; pressed again it unmarks, and its name says so: "Press again to unmark".
- The second mark opens the comparison: the two images share the square stage, the first to the left of one line, the second to the right. The line is 2px #f2f2f2 with a 32px round #0c0c0c handle carrying a 16px left-and-right chevron. Their numbers sit in the bottom corners, the first at the left, the second at the right. The detail reads "Drag the line to compare", the corner key "All 4".
- The pointer drags the line from anywhere on the stage, and it follows at once. A click or a key glides it there in 320ms. Only transforms move: each image is cut by sliding its frame, never by resizing it.
- Under it, two raised keys, "Use 1" and "Use 3". Either one takes that image as Use does.

Narrow (the card's own width, not the window's):
- Under 340px of room inside the padding, the keys on the images go to 12.5px with 9px sides and 4px apart, the strip to 6px apart, its captions to 11px.
- Under 280px, Download and Use this stand one over the other.

Keyboard and screen reader:
- Each image is named by its number and alt text; Look closer by its number: "Look closer at image 2". Escape leaves Look closer.
- The comparison is a group named "Image 1 and image 3"; its line is a slider, "Compare line", that says where it stands: "50% image 1, 50% image 3". The arrow keys move it 5%, with Shift 20%; Home and End go to the ends.
- Left, Right, Home and End move along the strip and along the switch.
- When the control under the keyboard goes (Use, Vary, Compare, Use this), focus moves to the card's head or to what took its place, never to the page.
- One status line says each change once: "4 images ready.", "Image 2, shown large.", "Making strong variations of image 2.", "4 variations of image 2 ready.", "Variation 3 from image 2 chosen.", "Pick two images to compare.", "Image 1 marked. Pick one more.", "Comparing image 1 and image 3. Move the line with the arrow keys.", "Used. Added to the open day post."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the squares follow 50ms apart.
- Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed, on cubic-bezier(0.32, 0.72, 0, 1)); what leaves fades first. A press dips an image to 0.97 in 75ms and a key at once.
- With prefers-reduced-motion everything changes at once: no band of light (the words go plain soft), no growing, and the check appears whole. Names still wait 400ms for a resting mouse.

The images in the example are stand-ins painted as riso prints in SVG: two inks multiplied over tinted paper, the second a little off register, halftone dots from a small pattern, and paper grain from two small repeating patterns that never line up. Nothing on them moves, so they cost nothing after the first paint.

The rule never broken: the chosen image is always clear, and every variation says which image it came from.`,
  },
  'file-made': {
    folder: 'file-made',
    files: [
      { label: 'React', file: 'file-made.tsx' },
      { label: 'CSS', file: 'file-made.css' },
    ],
    prompt: `Build a "file made" card for an AI agent chat: the agent made a file and hands it over.

The person asked for Halden Freight's Q3 costs in a spreadsheet they can send on. The usual way is a bare download link, or a file chip that says nothing but its name, so the person downloads it and opens it to find out what is in it. Here the card says what the file is and what is in it before anyone opens it: its sheets by name and the first rows of one, with a preview that opens in place.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- Head: a 40px square at 7% white, radius 10, holding the file's filled mark in soft grey (20px; a grid for a spreadsheet, a page for a document), and 12px to its right the file's name, 14px medium on 20px in the card's own font, a long one wrapping so its extension stays in view ("Halden-Freight-Q3-costs.xlsx"), over what the file is in soft 13/18, as the app writes it: "Spreadsheet, 3 sheets, 48 KB".
- 16px down, the preview: a box radius 12, solid #161616 with a 1px edge at 6% white, padding 4 (2 at the foot).
- Along its top, the sheets by name, 12.5px medium, 26px tall, padding 0 9px: the one shown in the text colour on a raised thumb (radius 8, #2f2f2f to #292929 with a fine light top edge), the others soft. The thumb is measured to the picked name and slides to the next one in 320ms, cubic-bezier(0.23, 1, 0.32, 1). More sheets than fit stay on one row that scrolls sideways, with no bar and a soft 28px fade at each edge that has more; a picked name half under the fade slides clear of it, and one in full view stays where it is. At the far right, always clear of the names, a 28px chevron key, radius 8, soft, pointing down; it flips once open.
- Under them, the sheet as a table, 8px in from the box's sides: rows 28px tall with a hairline over each (7% white), 12.5px words with tabular figures, the column names in faint 12px medium. The first column starts at the left and takes 1.5 shares of the width; the rest end at the right and take 1 each, unless the sheet says otherwise (the notes sheet lines both up at the left, one share and two). Cells cut short with an ellipsis.
- Closed, it shows the first three rows; while there is more below, the last one fades into the box (a 26px gradient to #161616).
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Download" with a download arrow (raised, 8% white) and "Open" in white (#ececec, #d2d2d2 on hover, #121212 words).
- The part does no sums: the app hands in every cell as it writes it. Money in one column keeps one shape: if one value there has cents, every value shows them.

Making:
- While the file is being made, the card is the head alone: under the name, "Making the file" with a band of light crossing it (2200ms, endless), then ", sheet 2 of 3" in soft. When the sheet changes only its digit rolls: the new one comes in from 60% below in 320ms while the old leaves upward in 140ms. Nothing stands in for the preview until there is one.
- Made, the line under the name swaps to what the file is (the new words rise 5px and fade in, 320ms), and the preview and the keys fold open under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1)), the keys rising in 180ms after.

Preview:
- Pressing the rows, or the chevron, opens the whole sheet in place: the rest of its rows and its total (medium) fold open under the first three, 440ms, and the fade goes.
- Pressing another sheet's name shows that sheet; it softens in from a 2px blur and a fade in 320ms. The preview is as tall as that sheet's own rows: every row is 28px, so the room is a count of rows, and it eases to the new sheet's height in 320ms on cubic-bezier(0.32, 0.72, 0, 1), the keys following. Never pad a short sheet with empty rows. Pressing the chevron again closes it, 320ms.

Download and Open:
- Pressed, Download's arrow becomes a green check (#6ee7a0) that draws itself in 320ms, and the key says "Downloaded" for 2.4 seconds, then goes back. It never greys, and its width never changes.
- Open hands the file to its own app.
- One press, one copy: on both, and on "Try again", the second click of a double click, a held Enter and any press while the app still answers are ignored.

Failed:
- If the file could not be finished, the line under the name says where it stopped, "Stopped at sheet 2 of 3"; under it, 14px down, a red "!" disc (#ff8a7e on a 17% red disc, 18px), "Couldn't finish the file." in the text colour and the reason in soft, 13/18 ("Billing didn't answer."). 16px down, one white key across the card: "Try again". Pressed, the card starts making again from sheet 1.

Keyboard and screen reader:
- Tab reaches each sheet's name, the chevron, Download and Open. The chevron names itself to its left after 400ms under a resting mouse, at once from the keyboard, never under a finger: "Preview", or "Close preview" once open. The sheets' names are buttons with aria-pressed; the table is a table to a screen reader.
- When Try again leaves, focus goes to the file's name, never to the page.
- One status line says each change once: "Making Halden-Freight-Q3-costs.xlsx.", "Halden-Freight-Q3-costs.xlsx is ready. Spreadsheet, 3 sheets, 48 KB.", "Preview open: Costs by lane.", "Showing Fuel.", "Halden-Freight-Q3-costs.xlsx downloaded.", "Couldn't finish the file. Billing didn't answer." The rolling count is never read out.

Narrow (the card's own width, not the window's): under 330px of room the table keeps its first three columns, however many the sheet has. Under 240px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top, 72ms apart: the head, the preview, the keys last.
- What leaves fades in 140ms while its room closes in 320ms. With reduced motion everything changes at once, and the band of light becomes plain soft words.

Never let the file be the only place to find out what is in it: the card always says what the file is and shows the first rows of what it holds before anyone downloads or opens it.`,
  },
  'code-change': {
    folder: 'code-change',
    files: [
      { label: 'React', file: 'code-change.tsx' },
      { label: 'CSS', file: 'code-change.css' },
    ],
    prompt: `Build a "code change" card for an AI agent chat: the agent proposes a change to code, and the person reads the diff and applies it.

The person said Halden Freight's invoices come out a cent off. The usual way is an agent that edits the files itself and says so afterwards, or a wall of patch text in the chat. Here the card shows each file's diff, file by file, and nothing is written until the person presses one key that says how many files it writes.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- ${glowOf('While the change waits for the person')}
- Head: what the change does, 15px semibold on 24px ("Round VAT on each line"), and under it where it would be written, soft 13/18, as the app names it: "billing-api on main".
- 16px down, the diff's box: radius 12, solid #161616 with a 1px edge at 6% white, padding 4.
- Along its top, a bar of tabs as an editor shows them: the files by name, 13px medium, 40px tall, padding 0 10px, each followed 6px on by how many lines it gains and loses in 12px tabular figures: "invoice.ts +6 −2", "tax.ts +1 −1". A hairline (8% white) runs under the whole bar. The file shown has its name in the text colour, its counts in full green and red, and a 2px white line under it, as wide as its words; the others are soft with their counts a little quieter and brighten under the pointer. The line is measured to the picked name and slides to the next in 320ms, cubic-bezier(0.23, 1, 0.32, 1). The part counts the lines from the diff itself, so a tab can never disagree with what it shows.
- 6px under the bar, the lines: 12px monospace (ui-monospace, SF Mono, Menlo) on 20px, no syntax colour. Three columns: the line number in faint, right-aligned, as wide as the longest number in any of the files so it never shifts between them; a 16px column for the sign; the code.
- Colour says what changed. A line added is the text colour on a faint green wash (green #6ee7a0 at 8%, mixed solid onto the diff's ground), with a green "+", a 2px green edge at the box's left and its number in green (88% mixed onto the ground, so it reads 7 to 1 on the wash). A line taken out is the text colour at 74% on a faint red wash (red #ff8a7e at 8%), struck through from its first character (never across the indent) with a 1px line in red at 60%, with a red "−", a 2px red edge at the box's left and no number (it has none in the file as it will be). A line kept has no wash and sits soft: the text colour at 66%, so the eye lands on the change. Each file's count reads "+6" in green and "−2" in red, a little quieter for the file not shown. The numbers are the file's once the change is applied.
- A long line wraps under itself rather than running off the edge, so every character of the change stays in view.
- Lines the change leaves alone fold behind a small raised key that starts where the code starts: 26px, radius 8, 8% white with a fine light top edge (13% under the pointer), a soft 14px chevron down, then "Show 12 unchanged lines" in 12.5px medium; 5px of room above and below. Pressed, the lines open in place under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1), the lines fading in 80ms after) the chevron flips and the key says "Hide 12 unchanged lines"; pressed again, they close in 320ms. Each run opens on its own.
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Copy" with a copy mark (raised, 8% white) and "Apply 2 files" in white (#ececec, #d2d2d2 on hover, #121212 words). Apply always names how many files it writes: "Apply 1 file" for one.

Switching files:
- Pressing another file's name shows its diff, fading in over 320ms, and the box eases from the last file's height to the new one's in 320ms on cubic-bezier(0.32, 0.72, 0, 1), through its grid row, the keys following. Never pad a short file with empty lines.

Copy:
- Pressed, the copy mark becomes a green check (#6ee7a0) that draws itself in 320ms, and the key says "Copied" for 2.4 seconds, then goes back. It never greys, and its width never changes.

Apply:
- Pressed, the white key says "Applying…" (the words rise 5px and fade in, 320ms). It stays white, is never greyed, and a second press does nothing.
- Written: ${foldsInto('"Applied" in medium and "2 files" in soft', 'the diff', 'a small raised "Undo" key (28px, radius 8, 13px, with an undo arrow)')} Undo puts the files back as they were, and the card opens with its keys.

Conflict:
- If a file changed since the diff was written, nothing is written, not even the files that did not change. The keys fold away and, 14px down, a red "!" disc (#ff8a7e on a 17% red disc, 18px) sits beside "invoice.ts changed since this was written." in the text colour, medium, then "Nothing was applied." in soft, 13/18. 16px down, one white key across the card: "Show the new file", which opens the file as it stands now.

Keyboard and screen reader:
- Tab reaches each file's name, each folded row, Copy and Apply. The names are buttons with aria-pressed, read with their counts in words: "invoice.ts: 6 added, 2 removed". A folded row says whether it is open; while closed, its lines are inert.
- A screen reader hears "Added:" or "Removed:" before each changed line; the numbers and signs are hidden from it.
- When a control leaves, focus goes to the next thing on the card, never to the page: from Apply to the row that says "Applied", or to "Show the new file"; from Undo back to Apply.
- One status line says each change once: "Applying 2 files.", "Applied to invoice.ts and tax.ts.", "Nothing was applied. invoice.ts changed since this was written.", "Undone. invoice.ts and tax.ts are back as they were.", "Showing tax.ts: 1 line added, 1 taken out.", "12 unchanged lines shown.", "Change copied."

Narrow (the card's own width, not the window's): under 340px of room the code steps down to 11px and its columns close up. Under 250px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms), then fills from the top, 72ms apart: the head, the diff, the keys last.
- ${lightOf('Applied')}
- With reduced motion everything changes at once.

Never write a file before the person presses Apply, and never let Apply hide how many files it touches: the key always names the count, and every one of those files is a tab on the card with its whole change.`,
  },
  'map-and-places': {
    folder: 'map-places',
    files: [
      { label: 'React', file: 'map-places.tsx' },
      { label: 'CSS', file: 'map-places.css' },
    ],
    prompt: `Build a "map and places" card for an AI agent chat: the agent found a few places near the person and shows them on a map and in a list that move together.

Dana asked for somewhere vegetarian for lunch near the office. The usual way is a list of names and links in a sentence, with no sense of where anything is, or a busy map service dropped into the chat. Here a calm drawn map and a short list are one card: every place says how far it is and whether it is open now, and picking one draws the walk there.

The card:
- At most 440px wide, padding 20 at the top and sides and 10 at the foot (the last place carries 10 of its own), radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- Head: what was looked for, 15px semibold on 24px ("Vegetarian lunch nearby"), and under it where the walks are measured from, soft 13/18: "3 places, walking from the office". The line under the title always has the card's whole width.
- 14px down, the map: 2 to 1, radius 14 (12 on a card under 380px), sunk into the card (#141414, a 1px inner edge at 6% white, a 2px inner shadow). No map service: it is an SVG drawn in a 400 by 200 box, in greys only: blocks #191919 with 3px corners, two parks #1a1a1a with tree dots #242424 every 9 units, a river #0b0b0b 18 wide, side streets #232323 7 wide, and two main streets #282828 10 wide that cross where the person is. Your own streets can replace it, drawn in the same box.
- The person: a 12px white dot with a 3px edge in the ground's colour, and beside it, 8px to its left, a "You" tag: 18px tall, radius 6, #0c0c0c with a 1px #3a3a3a ring, 11px semibold.
- The places: numbered pins, 26 by 32, a round head of radius 12 with its tip on the place. #4a4a4a with a 1.5px #6b6b6b edge, so the pin holds 3 to 1 on the ground and its white 12px semibold number 7 to 1. A soft 16 by 6 shadow stays on the ground under the tip. Pins and the person stand on the map by the box's numbers, so they stay on their streets at any width while keeping their own size.
- 6px under the map, one row per place, as one key each: a 22px grey disc with the same number as its pin, the name in 14px medium, the walk at the right in 13px medium ("6 min walk"), and under them, in soft 13/20, whether it is open now, a filled 13px star and the rating, and the price level, kept apart by 14px of room and no dots: "Open until 22:00   ★ 4.6   €€". Out of room, the line wraps between facts, never inside one. The row has 10px of padding and its own radius 12, so its paint reaches 10px past the text.
- A place that closes soon says it in the card's one small amber mark, in place of its open words: 20px tall, radius 6, amber #f5b544 on amber at 13%, 12px medium, "Closes in 20 min".
- The part takes formatted strings: the walk, the open words, the rating and the price come as the app writes them.

Pointing:
- Pointing at a row, or focusing it, paints it white 5% and stands its pin up 5px (200ms ease-out), its shadow growing to 1.25. Pointing at a pin lights its row. In both, the number on the row and on the pin turns white (#f2f2f2, number #121212) together, in 200ms.

Pick:
- Pressing a row or a pin picks the place. The other rows fold away (each in its own grid row, 0fr in 320ms on cubic-bezier(0.32, 0.72, 0, 1), their words fading in 140ms) and their pins fade in 140ms, shrinking to 0.85: the losing places leave, never stay dimmed.
- The picked pin stays white and sits back down on the end of the walk. The walk draws in on the map: a dashed white line, 3 wide, dashes 5 with gaps of 6 and round caps, revealed from the person to the place by a mask whose stroke is drawn through stroke-dashoffset, 900ms on the drawer curve after 160ms. The walk always reaches the pin's tip from the side or from below, so the pin never stands on its own line.
- Right under the picked place, 8px down, two keys at the same width, 8px apart, 40px tall, radius 12 (one over the other on a card under 300px): "Directions" (raised, 8% white, a soft arrow up and to the right, opening the walk in the person's maps in a new tab) and "Book a table" in white (#ececec, #d2d2d2 on hover, #121212 words).
- At the foot, 10px under the keys, a quiet row: "Show the other 2 places" (36px, radius 10, soft 13px medium) with a 16px chevron down centred in the numbers' column and the words in the names' column, a 5% white fill under the pointer. It, or pressing the picked place again, brings every place back.
- The keys come in where the list stood, so the second click of a double click, a held Enter, a press within 400ms of the pick and any press while the app still works on the booking are ignored: nobody books a table, or undoes the pick, by a second click.

Book a table:
- The two keys and the way back to the other places fold away, and in their place the key becomes the booking: a sunk panel (white 4%, a 1px ring at white 5%, radius 14, padding 12px 14px 6px) that starts a little smaller and lit like the key it was (scale 0.96, white 16%) and settles in 520ms on cubic-bezier(0.23, 1, 0.32, 1). The place stays picked until it is done.
- Its head: "Table for 1" in 13.5px medium with "Today at 12:45" under it in soft 12.5px, and at the right a small pill, 24px tall, radius 8, white 7%: "Confirming".
- Under it the steps, one 34px row each, a mark and the words, as in Step states: a faint ring not started, a turning white arc while in progress, a check that draws itself on a soft disc when done. A short rail (1.5px) joins each mark to the one above and lights up once the one above is done. Words: "Request sent", "Table confirmed", "Added to your calendar"; faint before they start, soft and under a moving band of light while in progress, where they say what is happening ("Waiting for an answer"), white when done. No times, no extra detail.
- Every step done: the pill turns green ("Booked", #6ee7a0 on green at 13%) and every check turns green with it.
- A moment later the whole card folds down to the booking alone: the title, the map, the place and the steps fold away (320ms) while the summary opens (440ms, drawer curve). The summary: a 36px green disc (green at 14%) whose check draws itself, "Table booked" in 15px semibold and "Added to your calendar" in soft 13px; then, 12px down, two rows with no box around them, each at least 60px: a 36px round tile (white 8%), the check's size and in its column, with a filled 18px icon at white 86%, then 12px on, under the title, the words 14/20 medium with a soft 12.5px line under them. The clock row says "Today at 12:45" over "Table for 1"; the place mark row says "Fennel Yard" over "6 min walk", with a small raised "Directions" key and its arrow at its right end (32px tall, radius 10, 13px). A hairline (white 7%) sits above each row, starting at the words, never under the tiles.

Keyboard and screen reader:
- The rows are toggle keys in one group, "Places"; Up and Down move along the places on show, Home and End go to the ends. Each row reads its number, name, walk, open words, "Rated 4.6" and the price.
- What folds away never keeps the focus: it goes to the picked place, or back to the place that was picked.
- The map is one picture by name ("Map of where you are and the 3 places"): the list says everything it does.
- One status line says each change once: "Fennel Yard picked, 6 min walk. The walk there is drawn on the map.", "Back to all 3 places.", "Asking Fennel Yard for a table. Today at 12:45.", "Table booked at Fennel Yard. Today at 12:45."
- When the keys turn into the booking, the keyboard goes to the booking panel, and when the card folds down, to the summary. Its steps are a list named "Booking"; each step says its state after its words.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the map 60ms later. The pins drop 12px into place, 520ms each, 90ms apart from 220ms; each row rises 6px with its pin, 90ms apart from 260ms.
- A row dips to 0.99 when pressed, in 75ms. A key gives 3%.
- With prefers-reduced-motion everything changes at once: the walk appears whole.

The rule never broken: every place shows how far it is from the person and whether it is open now.`,
  },
  loader: {
    folder: 'loader',
    files: [
      { label: 'React', file: 'loader.tsx' },
      { label: 'CSS', file: 'loader.css' },
    ],
    prompt: `Build a "loader" for an AI agent product: one row that shows a tool being connected, with a light running round its icon.

The usual way is a grey spinner beside the word "Loading". Here the thing itself is alive: the icon's tile carries the light, so with three tools connecting at once you see which ones are still on their way.

- A row: the tool's filled icon on a soft rounded square, its name, and under the name one grey line that says where it stands.
- Three sizes. Small: a 26px tile with 8px corners and the name and the line side by side. Medium: 36px, 10px corners. Large: 60px, 14px corners. The icon is about half the tile.
- Working: a light runs along the edge of the tile and the line shimmers: "Connecting".
- The light is one line, a little over half of the way round, that follows the tile's corners. Its tail starts at nothing and fades in over the first two thirds; it grows from 0.75px at the tail to 2.5px at the end (2.25px on the small tile, 1px to 3.5px on the large one). The end is round and solid, and belongs to the line: never a dot that sits on it.
- Draw it as an SVG over the tile: 32 copies of the same rounded rectangle with pathLength 100, each dashed to one stretch. They all end at the same point, and each is shorter, wider and more opaque than the one under it. The copies that make the last third are fully solid with round caps. Turn them all with stroke-dashoffset.
- Two looks: white (#f2f2f2), or coloured from tail to end: blue #6f9bff, violet #a58bff, pink #ff8fc8, peach #ffb47a. Nothing else in the row is coloured.
- Two lights, for the large tile: half a turn apart, each about a third of the way round, the first blue to violet, the second pink to peach.
- Done: the light fades, the tile turns a little lighter, and the line says what came of it: "Read only, 3,410 deals".
- Failed: the tile and its icon turn a quiet red (#ff8a7e, the tile at 15%), the line gives the reason in one sentence, and a small raised key at the far end says "Try again". A press sets the row working again.
- A screen reader hears "CRM: Connecting", then "CRM: Connected. Read only, 3,410 deals".

Motion:
- One light takes 1.5s to go round, two take 2.2s, at one speed. It fades in and out in 320ms.
- The shimmer is a band of white light that crosses the words in 1.1s and rests as long, again and again.
- New words rise 6px into place in 320ms (cubic-bezier(0.23, 1, 0.32, 1)); the old ones go at once.
- With prefers-reduced-motion the light stands still on the tile, the words are plain, and everything else changes at once.`,
  },
  'inline-check': {
    folder: 'inline-check',
    files: [
      { label: 'React', file: 'inline-check.tsx' },
      { label: 'CSS', file: 'inline-check.css' },
    ],
    prompt: `Build an "inline check" for an AI agent chat: the things the agent checks, drawn as chips inside its answer, each running its check in place.

The person asks "Which of Maya’s emails is deliverable, maya@ferngrove.example or m.okafor@ferngrove.example?". The usual answer is a paragraph with the addresses in bold and the verdicts somewhere in the sentences. Here each address is a chip that shows its own check, and the agent's words about it wait until the check is back.

- The agent's line first, typed: "Let me check both on Leadwell." Then one line per address, 8px apart, 15px text on 26px, #f2f2f2.
- Each line leads with a chip that sits in the text like a word: 24px tall on one line, a full pill (radius 12), white at 7% with a faint light top edge, 13.5px medium, padding 4px left and 10px right. At its start a 16px disc, set 4px in so it shares the pill's round end; 6px on, the address. A long address wraps inside the chip, the disc on its first line, never cut: a person sends to what it says.
- Checking: the disc holds a small spinner (12px, the soft grey rgba(214, 214, 214, 0.62)) and a band of light crosses the address, from the soft grey through white. Both addresses check at the same time.
- Back, each disc takes its verdict: deliverable, a green disc (#6ee7a0 at 18%) with a green check; not deliverable, a red disc (#ff8a7e at 20%) with a red warning mark (!, never ×); can't tell, an amber disc (#f5b544 at 19%) with an amber question mark. The address turns back to plain white.
- Only then do the agent's words after the chip type in, one letter after the other in half a second at most: "is deliverable. Send it here.", "is not deliverable: no mailbox by that name.", "can’t be confirmed: ferngrove.example accepts any address." The line holds the room of the longest of them from the start, unseen, so nothing under it moves when a check is back.
- The chip is a button that copies the address. Its name shows over it after a 400ms rest under a mouse: "Copy". Pressed, "Copied" takes the address's place for 1.4s, centred, while the chip keeps its width, so nothing in the line moves.
- Under the pointer the chip's fill rises to 13% white and its disc grows 10%. A press sinks it to 97% at once (75ms) and lets it back softly (200ms). The keyboard reaches each chip and sees a 2px ring at half white.
- A screen reader hears "Checking maya@ferngrove.example" when a check starts and "maya@ferngrove.example: Deliverable" when it is back, and "Copied" after a press. The chip's name is "Copy maya@ferngrove.example".

Motion:
- The lines rise 6px and fade in (440ms, cubic-bezier(0.23, 1, 0.32, 1)), 60ms apart.
- The band of light takes 1.1s to cross and rests as long. A verdict's disc fades in (200ms) and its drawing draws itself (320ms, 90ms later; the warning's dot 130ms after its stroke). A warning gives one small shake, 1.5px.
- With prefers-reduced-motion there is no band (the address stays plain white) and everything else changes at once.`,
  },
  'files-edited': {
    folder: 'files-edited',
    files: [
      { label: 'React', file: 'files-edited.tsx' },
      { label: 'CSS', file: 'files-edited.css' },
    ],
    prompt: `Build a "files edited" card for an AI agent chat: what the agent just wrote, file by file, with a way to put files back.

The person asked the agent to fix a bug and it wrote four files on its own. The usual card lists the files with their counts and one Undo for everything, and sends you elsewhere to read the change. Here each file opens to its lines in place, one file can be put back without the rest, and a file the agent made says so.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%. 14px text.
- ${glowOf('While the agent still writes')}
- Head: the title, 15px semibold on 24px: "Edited 4 files", the number rolling in place when it changes. Under it, 13/18: what the files gained and lost in all, "+16" in green #6ee7a0 and "−3" in red #ff8a7e, 500 weight, tabular, 6px apart, then 8px on, soft, where they are as the app names it: "calder-sites on main". A count of 0 is faint.
- At the head's right end, pinned there and centred on both lines: a small raised key (28px, radius 8, 13px, 8% white with a fine light top edge) with an undo arrow: "Undo all".
- 12px down, the files, one row each, 36px tall, no dividers. Each row is one button reaching 10px past the words on both sides, radius 10. In it: a filled 18px mark in soft (a page with angle brackets cut out for code, a page with lines for text, picked by the name's ending), 12px on the name in 500 weight, then 8px on its folder in faint 12.5px ("src/lib"); the folder gives way first when room runs short. Then two right-aligned columns in 12.5px medium tabular figures, as wide as the longest count on the card so they line up down the list: "+6" in green and "−1" in red. A file the agent made shows a faint "New" in the second column instead. The second column reads from the left and sits 6px after the first, so the pair stays close whatever is under it. Last, a 16px chevron down in soft.
- Under the pointer a row lights to 6% white, its mark grows 8% and turns white, and its chevron leans 1.5px down.

Opening a file:
- Pressing a row opens that file's lines under it (the grid row goes from 0fr to 1fr in 440ms on cubic-bezier(0.32, 0.72, 0, 1), the content fading in 80ms after). It stays open until its row is pressed again: were it to fold as another opens, the row just pressed would jump. An open row stays lit at 4% and its chevron turns over.
- The lines sit in a box from the row's mark to its chevron: radius 12, solid #161616 with a 1px edge at 6% white, 6px of room top and bottom, at most 360px tall and scrolling past that. 12px monospace on 20px in three columns: the line number in faint, right-aligned; a 16px column for the sign; the code, wrapping under itself two characters in from where it starts.
- A line added is the text colour on a faint green wash (green at 8%, mixed solid onto the box), with a green "+", a 2px green edge at the left and its number in green. A line taken out is the text colour at 74% on a faint red wash, struck through from its first character with a 1px line in red at 60%, a red "−" and no number. A line kept sits at 66% with no wash.
- Lines the change left alone fold behind a small raised key where the code starts: 26px, radius 8, "Show 2 unchanged lines" with a 14px chevron. Pressed, they open in place and it says "Hide 2 unchanged lines".
- 10px under the box, a small raised key: "Undo this file".

Putting files back:
- "Undo this file" folds that row away (its content fades in 140ms while the room closes in 320ms) and the title rolls to "Edited 3 files". A line opens under the list, 12px down, a hairline above it: "domain-check.md is back as it was" in soft 13px (for several, "2 files are back as they were"), with a small raised "Redo" key at its right end that writes them again.
- "Undo all" folds every row away. The title says "Undone", the line under it "All 4 files are back as they were", and the same key now says "Redo". It turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored. With every row gone the 12px gap over the list closes too, so the card's padding stays even.
- Putting a file back or writing it again takes a moment, and the card shows the work file by file. The file in work has the turning spinner in place of its mark; files waiting their turn have their mark at 40% opacity, their words left readable. A row folds away only once its file is back, and a file written again unfolds at once. The title counts what is left, "Undoing 3 files", "Redoing 2 files", in soft grey with a band of white light crossing it every 2.2s (the same shimmer runs on "Editing 2 files" while the agent writes; a still or reduced motion shows it plain), and the head key holds a spinner in place of its words (same size, presses do nothing) until the last file is done. The totals roll as each file lands.

While the agent writes:
- The title says "Editing 1 file", "Editing 2 files"…, the rows arrive one by one (each rises 6px and fades in), the file in hand has a turning spinner in place of its mark and its counts tick up as its lines come in. There is no Undo key yet: it fades in when the agent is done and the title says "Edited".

Keyboard and screen reader:
- Tab reaches the head key, each row, and inside an open file its unchanged-lines keys and "Undo this file". Each row says its file to a screen reader: "domain-check.ts in src/lib: 6 lines added, 1 taken out".
- When a key folds away under the keyboard, focus goes to the line that says what is back, never to the page.
- One status line says each change once: "Editing dns-setup.tsx.", "Edited 4 files.", "Undoing 4 files." as an undo starts and "Undone. All 4 files are back as they were." as it ends (never one line per file), "Redone. domain-check.md has the change again."
- On a card under 380px the folders go and the code steps down to 11px.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); its rows follow 50ms apart. New words rise 5px and fade in (320ms).
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never leave a file's row on the card once it is back as it was, and never let Undo all put back more than the card shows.`,
  },
  'scheduled-task': {
    folder: 'scheduled-task',
    files: [
      { label: 'React', file: 'scheduled-task.tsx' },
      { label: 'CSS', file: 'scheduled-task.css' },
    ],
    prompt: `Build a "Scheduled task" card for an AI agent chat: the agent set up a task that runs on a clock, and the person confirms it before it is scheduled.

The person asked "Every Monday at 9, send me a summary of new invoices." The usual answer is "Done, I'll do that every week": no next date, no word on what it reads, and no way to stop it short of asking again. Here the card says when it runs next and what it can touch, before it is scheduled and every moment after, and a switch in its corner pauses it in one press.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62).
- ${glowOf('While the task waits for Schedule')}
- Head: a 36px tile (radius 10, white 8%) with a filled 18px calendar icon, then the name, 15px semibold on 24px ("Monday invoice summary"), and under it in soft 13/18 when it runs, with the time zone: "Every Monday at 09:00 (your time)". At the right a 40px corner is kept empty, so the words never rewrap when the switch arrives.
- 12px down, the facts as label and value rows, 13.5px, the label soft in an 88px column, the value medium with tabular figures, divided by hairlines (white 7%), each at least 40px: Next runs "Mon 2 Mar" with "Mon 9 Mar" and "Mon 16 Mar" under it in soft regular; Sends to "This chat and your email"; Can read "Billing". A long value wraps, and a long address breaks where it must: what the person agrees to is never cut.
- 12px down, two raised keys at one width, 40px, radius 12, 8% white lit a little from above, 8px apart: "Cancel" and a white "Schedule" (#ececec, words #121212, hover #d2d2d2).
- The part takes formatted strings: dates and times come as the app writes them.

Schedule:
- Pressed, it reads "Scheduling…" until the app answers (never greyed; a second press does nothing). Then a line folds open 8px under the head (440ms on a drawer curve, cubic-bezier(0.32, 0.72, 0, 1)), 40px, 13px: a green check (#6ee7a0) in an 18px mark that draws itself, and "Scheduled" in green.
- The switch comes into the corner (scale 0.95 to 1 and a fade, 320ms, 180ms late): a 34 × 20 track on a 40 × 28 key, on with a green knob on green at 28%. Under the pointer, while off, the knob brightens. Its name is "Runs on schedule"; under a resting mouse it says what a press does, "Pause" or "Resume".
- The facts fold away (320ms), so the card is the head, one line of news and the keys. Right after that line's words, the chevron 10px from them, sits a small ghost key, 28px, radius 8, with a 16px chevron in faint white, named "Details" (its name shows after a 400ms rest, as the switch's does, at the key's right side so the line's fold never clips it and the words stay clear). Under the pointer it gets a 8% white fill, the chevron turns white and nudges down 1.5px. Pressed, the facts open under the line (440ms, drawer curve), each row after a hairline, the chevron turns over (320ms) and the key keeps a 6% fill while they are open.
- The keys become "Run now" and "Edit", in the same places. The first key is always the next thing to do with the task: "Run now"; "Running…" while it runs; a white "Run again" after a failed run; a white "Resume" with a small filled play mark before it while paused. It turns under the pointer, so the second click of a double click, a held Enter and a press within 400ms of it turning are ignored: a double click on Resume never starts a run.

Live:
- Paused, the knob slides left and goes grey (#8c8c8c on a sunk track) and the line reads "Paused" in soft words after two soft bars. In the facts the later runs fold away and the next run reads "When you resume it".
- Run now: the line reads "Reading Billing" under a moving band of light, after an open soft ring. Done, it reads "Ran just now, 14 invoices", a check drawn before it and a 28px "View" key at the far end of the line, away from the chevron. The dates don't move: a run by hand is not a run on the clock.
- After a Monday run: "Ran Mon 2 Mar, 14 invoices", and the next runs read Mon 9, 16 and 23 Mar.
- Failed: a red "!" on a red disc (#ff8a7e at 17%) and "Last run failed: Billing didn't answer", the reason soft. The first key reads "Run again".
- Cancel instead of Schedule: the facts and the keys fold away and the line says "Not scheduled".

Keyboard and screen reader:
- The facts are a description list named "Task". The Details key says whether it is expanded and names the list it opens. The switch is a switch, checked while it runs on schedule.
- When Schedule leaves, focus goes to the task's name, never the page.
- One status line says each change once: "Scheduled. First run Mon 2 Mar.", "Paused. It won't run until you resume it.", "Running now, reading Billing.", "Ran just now. 14 invoices.", "Last run failed: Billing didn't answer".

Narrow (the card's own width, not the window's): a no-break space keeps "(your time)" in one piece when the line wraps. Under 340px of room the label column is 80px; under 260px the keys stand one over the other.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the head, each row and then the keys follow 36ms apart.
- Words that change rise 5px into place (320ms). Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed); what leaves fades in 140ms, before its room closes. A press dips a key at once; the switch shrinks to 0.97.
- ${lightOf('Scheduled', { from: "the card's foot, where Schedule was" })}
- With prefers-reduced-motion everything changes at once and the running words are plain soft text; the switch's name still waits 400ms for a resting mouse.

The rule never broken: the person always sees when it runs next and what it can touch, and can pause it in one press.`,
  },
};

export const SLUGS = Object.keys(SOURCES);

const KIT_CSS = readFileSync(path.join(process.cwd(), 'src/parts/kit/kit.css'), 'utf8');
const KIT_UI = readFileSync(path.join(process.cwd(), 'src/parts/kit/ui.tsx'), 'utf8');
/** The kit's pieces, each under its `/* @kit <name> *\/` line. What stands before the first one is the values. */
const PIECE_LINE = /^\/\* @kit ([a-z-]+) \*\/\n/gm;
const KIT_VALUES = KIT_CSS.slice(0, KIT_CSS.search(PIECE_LINE));
export const KIT = Object.fromEntries(
  [...(KIT_VALUES.match(/:root \{[\s\S]*?\n\}/)?.[0] ?? '').matchAll(/^\s*(--kit-[a-z0-9-]+):\s*([^;]+);/gm)].map(
    ([, name, value]) => [name, value.replace(/\s+/g, ' ').trim()],
  ),
);
// A kit value that has to move, like the tooltip's wait, is registered so a transition can carry it.
const KIT_REGISTERED = Object.fromEntries(
  [...KIT_VALUES.matchAll(/^@property (--kit-[a-z0-9-]+) \{[^}]*\}/gm)].map(([block, name]) => [name, block]),
);
const PIECES = new Map(
  [...KIT_CSS.matchAll(PIECE_LINE)].map((found, at, all) => [
    found[1],
    KIT_CSS.slice(found.index + found[0].length, all[at + 1]?.index ?? KIT_CSS.length).trim(),
  ]),
);
/** What each React piece draws with, beyond its own name. */
const PIECES_OF: Record<string, string[]> = {
  Button: ['button', 'spinner', 'sr'],
  buttonLook: ['button'],
  IconButton: ['icon-button', 'tip'],
  ToolRow: ['tip'],
  TextLink: ['link'],
  LinkButton: ['link'],
  Chip: ['chip'],
  Option: ['option'],
  OptionGroup: ['option'],
  Pill: ['pill'],
  Segmented: ['segmented'],
  Tabs: ['tabs'],
  TabPanel: ['tabs'],
  Field: ['field', 'shake'],
  Checkbox: ['control', 'checkbox', 'shake'],
  Switch: ['control', 'switch', 'shake'],
  RadioGroup: ['control', 'radio', 'shake', 'sr'],
  Radio: ['control', 'radio'],
  useShake: ['shake'],
  ClearMirror: ['clear'],
  useClearMirror: ['clear'],
  Menu: ['menu', 'button', 'icon-button', 'tip'],
  Popover: ['popover', 'button', 'icon-button', 'tip', 'sr'],
  Disclosure: ['disclosure'],
  CopyButton: ['copy', 'button', 'icon-button', 'tip', 'sr'],
  Meter: ['meter'],
  Spinner: ['spinner', 'sr'],
  Loader: ['loader'],
  CornerGlow: ['corner-glow'],
  Shimmer: ['shimmer'],
  Skeleton: ['skeleton'],
  SkeletonReveal: ['skeleton', 'sr'],
  RollingNumber: ['roll', 'sr'],
  Dialog: ['dialog', 'icon-button', 'tip'],
  Toaster: ['toast', 'button', 'icon-button', 'sr'],
  toast: ['toast', 'button', 'icon-button', 'sr'],
  SortableList: ['sort', 'icon-button', 'sr'],
  PickedBar: ['picked', 'roll', 'icon-button', 'tip', 'sr'],
  Finished: ['finished', 'light'],
  Card: ['card'],
};
const UI_IMPORT = /import \{([^}]+)\} from '@\/parts\/kit\/ui';/;

/** The kit pieces a part is drawn with: the React pieces it imports, and kit classes it names itself. */
function piecesFor(codes: string[]) {
  const used = new Set<string>();
  for (const code of codes) {
    for (const name of code.match(UI_IMPORT)?.[1].split(',') ?? []) {
      for (const piece of PIECES_OF[name.replace(/^\s*type\s+/, '').trim()] ?? []) used.add(piece);
    }
    // A class, never a value: --kit-chip is the chip colour, not the chip piece.
    for (const [, name] of code.matchAll(/(?<![\w-])kit-([a-z-]+)/g)) {
      const piece = name === 'tools' ? 'tip' : name;
      if (PIECES.has(piece)) used.add(piece);
    }
  }
  return [...PIECES.keys()].filter((piece) => used.has(piece));
}

/** A copied part must work on its own, so its CSS tab opens with the shared kit values and pieces it reads. */
function withKit(css: string, pieces: string[]) {
  const shared = pieces.map((piece) => PIECES.get(piece) ?? '');
  const names = new Set([...shared, css].join('\n').match(/--kit-[a-z0-9-]+/g) ?? []);
  // A value made from other values brings them too, so --kit-red-words comes with --kit-red.
  for (const name of names) for (const inner of KIT[name]?.match(/--kit-[a-z0-9-]+/g) ?? []) names.add(inner);
  const values = [...names].filter((name) => name in KIT);
  const registered = [...names].filter((name) => name in KIT_REGISTERED);
  if (!values.length && !registered.length && !shared.length) return css;
  const blocks = [
    ...(values.length ? [`:root {\n${values.map((name) => `  ${name}: ${KIT[name]};`).join('\n')}\n}`] : []),
    ...registered.map((name) => KIT_REGISTERED[name]),
    ...shared,
  ];
  return `/* Shared by every part: keep one copy in your app. */\n${blocks.join('\n\n')}\n\n/* The part. */\n${css}`;
}

const KIT_ICONS = /import \{([^}]+)\} from '@\/parts\/kit\/icons';/;
const KIT_ICONS_FILE = readFileSync(path.join(process.cwd(), 'src/parts/kit/icons.tsx'), 'utf8');

/**
 * The kit's React pieces and its icons: two files every part that uses them shares, whole, so each is saved once.
 * A page names where its coloured code is fetched (the routes in src/app/code) rather than carrying it.
 */
export const SHARED_FILES = {
  kit: { label: 'Kit', src: '/code/kit.json', code: KIT_UI },
  icons: { label: 'Icons', src: '/code/icons.json', code: KIT_ICONS_FILE },
};

export const sharedRuns = (file: keyof typeof SHARED_FILES) => colour(SHARED_FILES[file].code, 'tsx');

export async function readPart(slug: string) {
  const source = SOURCES[slug];
  if (!source) return null;
  const folder = path.join(process.cwd(), 'src/parts', source.folder);
  const codes = source.files.map(({ file }) => readFileSync(path.join(folder, file), 'utf8'));
  const pieces = piecesFor(codes);
  const files = source.files.map(({ label, file }, at) =>
    file.endsWith('.css')
      ? { label, lang: 'css' as const, code: withKit(codes[at], pieces) }
      : {
          label,
          lang: 'tsx' as const,
          code: codes[at]
            .replace("from '@/parts/kit/icons'", "from './icons'")
            .replace("from '@/parts/kit/ui'", "from './ui'"),
        },
  );
  const shared = [
    ...(codes.some((code) => UI_IMPORT.test(code)) ? [SHARED_FILES.kit] : []),
    ...(codes.some((code) => KIT_ICONS.test(code)) ? [SHARED_FILES.icons] : []),
  ];
  return {
    files: [
      ...(await Promise.all(files.map(async ({ label, lang, code }) => ({ label, runs: await colour(code, lang) })))),
      ...shared.map(({ label, src }) => ({ label, src })),
    ],
    prompt: source.prompt,
  };
}
