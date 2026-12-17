# Tool permissions

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Each tool the agent can use is set to Allow, Ask or Off. When it asks, the answer can change the panel right where you see it.

**Use when:** An agent works with tools that read, change or send things, and people need a say in which it may use alone.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/tool-permissions.json`
- The files it adds: `components/agent-parts/tool-permissions.tsx` and `tool-permissions.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/tool-permissions/

## What it does

- Groups the tools by what they touch: looking up, changing, talking to people.
- Gives every tool the same three-way switch, so the panel reads down one column.
- Opens the agent's request under the list, with the thing it wants to send, so no switch moves.
- Makes Allow once the light key, the safe pick, and keeps Always allow one step away.
- Confirms Allow once with one wave of colour from the key, as the request folds away.
- Shows what Always allow changed: the row's switch slides and the row lights up for a moment.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "tool permissions" panel for an AI agent product.

A person sets what an agent may do on its own, tool by tool. Each tool is Allow, Ask or Off. When the agent wants to use a tool set to Ask, the request opens right in the panel, and "Always allow" changes that tool's row where the person can see it.

- One dark card. Title "What the agent may do", and a quiet pill in the corner that counts what the agent may do alone ("2 of 6 allowed"). While the agent waits for an answer the pill turns amber and reads "Asking you". Amber is the one accent, kept for that.
- The tools in three groups, each under a small grey name: Look things up (Search the web, Read orders), Change things (Edit an order, Issue a refund), Talk to people (Email a customer, Post in team chat).
- Each row: a small icon on a soft rounded square, the tool's name, a grey line on its reach under it ("Up to €500", "#support channel"), and at the right a three-way switch: Allow, Ask, Off. The switch is a sunk track with one raised piece that slides under the level in force. A tool that is off has its icon go grey.
- The request opens at the foot of the card, under the list and behind a hairline, so no switch moves when it comes or when it is answered. It starts like the tool's own row: the tool's icon, bare with no square behind it, and what the agent wants in a few words ("Email Anna Keller"). Under that, the thing itself in grey (the email's first lines) in a sunk, slightly darker field. Both wrap and are never cut, and a long web address breaks where it must: the person reads all of what they allow. No label or dot over it: the amber pill already says the agent is asking.
- Three answers in one row: "Deny" as a quiet text button at the left, and at the right two small raised keys, "Always allow" (dark) and "Allow once" (light, the safe pick). Where the three do not fit, the two keys share the row and Deny stands centred under them.
- Each request is answered once. The second click of a double click, a held Enter, any press within 400ms of the last one or of a new request coming up, and any press while the app still works on the answer are ignored, so nobody allows a request they have not read.
- Always allow: the request folds away, the email row's switch slides from Ask to Allow, the row lights up softly for a moment, and the pill counts one more ("3 of 6 allowed"). Allow once and Deny only fold the request away; nothing in the panel changes.
- Allowed once, one wide wave of colour confirms it, once, behind the words; until then nothing is coloured by it: #6f9bff, #a58bff, #ff8fc8, #ffb47a and back, left to right, a repeating strip twice the card's width that starts with its blue at the card's left edge and slides right by 60% of the card. One swell at 50%, never rings: the rim of a circle centred 380px under the card's foot, where Allow once was, soft for 85px ahead of its crest and 170px behind. In 1.8s, on CSS ease-out, the crest climbs from 85px under that foot to 170px over it, and from 40% of the way it fades to nothing. With reduced motion there is no wave. Always allow has its lit row instead, and Deny has none.

Motion:
- The request makes its own room on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms), then rises 6px into it. Leaving, it fades in 140ms while the room closes in 320ms.
- The switch's raised piece slides in 320ms on a curve that is quick off the mark and lands softly (cubic-bezier(0.23, 1, 0.32, 1)). It moves its own width plus the gap, so it lands exactly under the next word.
- A row changed by Always allow lights up in 200ms and fades back over 900ms.
- The corner's words rise 6px when they change.
- A press answers at once: a key gives 3%, the switch's words and the text button give 3%. Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.
