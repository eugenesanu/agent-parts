# Take the wheel

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent works on a screen you can watch, its pointer on it. One key takes the wheel: the screen is yours until you hand it back, and the agent picks up from where you left it.

**Use when:** An agent uses a browser or an app for someone: it books, fills in forms, clicks through a site. Some steps are not its to take, such as a password, a payment or a choice only the person can make.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/take-the-wheel.json`
- The files it adds: `components/agent-parts/take-wheel.tsx` and `take-wheel.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/take-the-wheel/

## What it does

- Shows the screen the agent works on, with the address of the page over it and the agent’s pointer on it, named.
- Says the step in hand in one line under the screen, with a band of light for as long as it works.
- Takes no clicks while the agent drives, so a stray press never fights its pointer.
- Stops at what the agent must not do and says why: “It never types your password.” The key turns white.
- Take over: the agent’s pointer goes, a ring stands round the screen, and clicks and keys land on the page.
- Keeps the key in one place. It turns from Take over into Hand back, so nobody looks for the way out.
- Handed back, the agent reads the page as you left it and carries on from there.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "take the wheel" card for an AI agent product.

An agent uses a browser for someone: it books a courier, fills in a form, clicks through a site. The person can watch, and some steps are not the agent's to take: a password, a payment, a choice only they can make. The usual way shows a live screen and a small pause icon, and a click on the screen fights the agent's pointer. Give the screen one owner at a time, and one key that passes it over and back.

- One dark card, 440px wide at most, radius 20, padding 20. Head: what the agent is doing in white, 15px semibold ("Booking a courier"), and a 24px pill in the corner: "Agent driving", "Needs you", "You’re driving", then green "Done". The pill is grey with white words in every state but the last.
- While the agent drives, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms, also when it needs the person. With reduced motion it stands still.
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

Never let the agent's pointer and the person's work the same screen at the same time.
