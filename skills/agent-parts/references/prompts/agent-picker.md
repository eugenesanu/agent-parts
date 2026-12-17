# Agent picker

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

Pick the model, how hard it works, and the model its sub-agents run on, from one key in the prompt box.

**Use when:** A product lets people choose the model, and big tasks go faster when a head agent hands parts of them to sub-agents.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/agent-picker.json`
- The files it adds: `components/agent-parts/agent-picker.tsx` and `agent-picker.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/agent-picker/

## What it does

- Shows the whole pick on one quiet key: the model, its effort and, when sub-agents are on, their model.
- Lists the models with one line on what each is good at. The picked one carries a check; a key from 1 to 9 picks one.
- Draws effort as a row of bars that light up to the picked level.
- One Sub-agents row: Off, or the model they run on, which can differ from the head’s.
- Opens the effort and sub-agent lists beside the models, on the side with room, or over them on a phone.
- The new pick rises into the key; the buttons at the far end never move.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "agent picker" key for the prompt box of an AI agent product.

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
- The key and the two rows that open a list: one press counts once. Ignore the second click of a double click, a held Enter, and a press within 400ms of the last one or of the key changing. A pick is taken at once.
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

Never put a second mark on a row: its number or its check, not both.
