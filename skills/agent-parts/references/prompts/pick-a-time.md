# Pick a time

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent found the times that suit everyone. Pick a day, pick a time, and one key books it; the card then becomes the meeting. The time zone never leaves the card.

**Use when:** The agent sets up a meeting across people’s calendars and the person should choose the time, not find an invite already sent.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/pick-a-time.json`
- The files it adds: `components/agent-parts/pick-time.tsx` and `pick-time.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/pick-a-time/

## What it does

- Shows only the times that suit everyone, a day at a time, with the days of the week in a strip and the week arrows in the corner.
- Keeps the time zone in the line under the title in every state, so a time is never read in the wrong zone.
- A day when nothing suits everyone still opens, and says so, rather than looking switched off.
- Keeps the room the busiest day needs, so changing day never moves the key under the times.
- The picked time takes a lighter paint, and Book names it: “Book 11:00”. Pressed again, the time is unpicked.
- Book pressed before a time is picked says “Pick a time first” and goes to the times. It is never greyed out.
- Booked, the times fold away and the meeting stays as facts, with a green Booked pill, Change and Add to calendar.
- Confirms it in colour: as the card becomes the meeting, one wide wave of blue, violet, pink and peach rises across it and sinks.
- If the time is taken by someone else first, one red line says so and the times come back without it.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "Pick a time" card for an AI agent chat: the agent found the times that suit everyone, and the person books one.

The person asked for 30 minutes with Dana this week. The usual way is a list of times in a sentence ("Tue 11:00, Tue 14:00 or Thu 10:00?"), with no time zone, and an agent that books the first one the person mentions. Here the free times sit on a day strip, the time zone never leaves the card, and nothing is booked until the person presses Book.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62), faint white 50%.
- Once a time is picked and only Book is left, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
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
- Booked, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, where Book was, soft for 85px ahead of its crest and 170px behind. In 1.8s, on CSS ease-out, the crest climbs from 85px under that foot to 170px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave. Taken by someone else, there is none.
- With prefers-reduced-motion everything changes at once: the check appears whole and a taken time simply goes. Names still wait 400ms for a resting mouse.

The rule never broken: the time zone is always on screen, and nothing is booked until the person presses Book.
