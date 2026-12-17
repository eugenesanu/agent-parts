# Hand over to a person

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Inside a chat, the agent offers a person for what it should not decide alone, passes on a short brief, and steps back while they talk.

**Use when:** A chat agent reaches a call it should not make alone, like who owns a team, and a person from your side should step in and talk.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/hand-over.json`
- The files it adds: `components/agent-parts/hand-over.tsx` and `hand-over.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/hand-over/

## What it does

- Asks once, with two equal keys: bring in a person, or keep going.
- Opens into who is coming and the brief they get, three short lines you read and edit before it goes, so nobody asks you again.
- Keeps working on what it can while the person is on the way, and says so in one quiet line.
- Gives the person their name and mark in the chat, keeps your replies to them in the same card, and steps back to a strip with Hand back.
- Says when the brief did not go, and turns Send into Try again.
- Takes the job back with one line on what the person did.
- Says plainly when nobody is online and when the team will reply, and leaves it for them.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build "hand over to a person" for an AI agent's chat: the agent reaches something it should not decide alone and offers to bring in a person from your side.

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

Never let one press of the key undo what it just did.
