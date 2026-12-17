# Fill from a file

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Drop a file on a form and the agent fills it in. Every value points at the words it came from, and what it could not find or is unsure of waits for you.

**Use when:** An agent fills a form from a document someone already has: an invoice, a quote, an ID, a payslip. A person signs it off before it is used.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/fill-from-a-file.json`
- The files it adds: `components/agent-parts/form-fill.tsx` and `form-fill.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/fill-from-a-file/

## What it does

- Takes a file dropped anywhere on the card, or chosen. Held over the card, the place to drop it lights up.
- Shows the file beside the form while the agent reads it. A fine line goes down the page, and each value is typed into its field as the line passes the words it came from.
- Every value keeps a dotted line under its words on the page. Point at a field and its words are painted, in white on a dark mark; point at words and their field lights. A press on the words goes to the field.
- A value to check gets an amber edge and says why under it, with one key: “Looks right”. The line then says you checked it, in the same room, and a press on its mark puts the check back.
- A field the file does not have stays empty, with a dashed edge and one line: “Not in the file. Add it yourself.”
- A mark beside each label says where the value came from, not by colour alone: a ring for the file, an amber ring with a point to check, a dashed ring for not found, a filled dot for you.
- The main key counts what is left (“See the 2 left”) and goes to the next one with each press. When nothing is left it sends.
- Added, the card folds into one row that names the supplier. A press opens the file and the form again.
- The page takes any real text: your own markup, or the text layer of a PDF renderer. A value finds its words by quoting them.
- On a narrow card the file stands over the form, as a strip that scrolls to the words.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build "fill from a file" for an AI agent product: a person drops a document on a form (an invoice on a new supplier form), the agent fills the form from it, and the person checks it before it is sent.

The usual way is a button that fills every field at once and leaves a form that looks finished. Nobody can tell which values the agent read, which it guessed and which it never found, so the person either trusts all of it or checks all of it against the file by hand. Keep the file beside the form, tie every value to its words, and leave what the agent was unsure of, or could not find, for the person.

- One dark card with large round corners, up to 820px wide. At the top what the form is in white ("New supplier"), what it is for under it in grey ("Bank and tax details, to pay them"), and in the corner a quiet grey pill once there is a file: "Reading" with a soft band of light crossing it while the agent reads, then the file's name with a small file icon ("Invoice OK-1182.pdf").
- While the agent reads, and again once no field waits for the person and only the last key is left, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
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
- Added, once the app has answered: the whole card folds into one row, 68px tall with its padding: a green check (#6ee7a0) that draws itself in 320ms, "Supplier added" in medium and its name in soft ("Okapi Print Studio Ltd"), and a faint chevron at the right end. What was in the card fades in 140ms while its room closes in 320ms on cubic-bezier(0.32, 0.72, 0, 1), and the keys go with it. The row is one key, 44px tall: a press opens the file and the form under a hairline (440ms, 320ms to close) and the chevron turns over. The keyboard goes to the row. The fields take no more typing.
- Quiet text is still text: the faintest type on the card stands at 4.5 to 1 against what it is on. Every key shows a ring when the keyboard is on it.
- On a card narrower than 620px, size it by the width of the card with a container query, not by the screen: the file stands over the form as a strip 232px tall that scrolls, and under 460px every field takes a whole row. Fields use 16px type there and on any touch screen, so a phone does not zoom in.

Motion:
- What arrives eases out: fast off the mark, a long soft landing (cubic-bezier(0.23, 1, 0.32, 1)). Nothing bounces.
- The card rises in 6px. The page fades in with a 6px rise as the file lands.
- The line glides to the next words in 620ms. Each value is typed in a little over half a second at most. The paint sweeps across its words in 480ms, the next line of the same words 110ms after.
- A reason opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms). Answered, its words fade in 140ms, then the line in their place comes in over 320ms.
- Added, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 1500px under the card's foot, soft for 60px ahead of its crest and 120px behind. In 1.8s, on CSS ease-out, the crest climbs from 60px under that foot to 120px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave.
- Hover effects only on devices that hover. With prefers-reduced-motion everything changes at once and the page jumps instead of gliding.
