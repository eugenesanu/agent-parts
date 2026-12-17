# AGENTS.md

Rules for anyone, person or agent, who changes Agent Parts. `CLAUDE.md` points here, so every agent reads the same rules.

## Design values (strict)

A size, line height, corner, timing or kit colour in a part, a flow or the site comes from the kit's `--kit-*` values in `src/parts/kit/kit.css`, never a typed number. The kit is the one place these live: change a value there and every part follows.

- **Type**: `--kit-type-tiny` 11, `small` 12, `note` 12.5, `detail` 13, `control` 13.5, `row` 14, `title` 15 (and `touch` 16, for text fields on touch screens only), with the lines `--kit-line-tiny` 16, `detail` 18, `row` 20, `read` 22, `title` 24, `--kit-track-title`, `--kit-mono` and `--kit-serif`.
- **Corners**: `--kit-radius-card` 20, `panel` 14, `key` 12, `field` 10, `pill` 8, `tag` 6. A corner inside a track or a list is the outer one less the gap, so the steps land on one another.
- **Timing**: `--kit-hover` 150, `--kit-fade` 140, `--kit-quick` 200, `--kit-change` 320, `--kit-arrive` 440, `--kit-room-wait` 80, `--kit-stagger` 36 (twice it for a slower list), the press values and the kit's curves. A delay that waits for another move to end is written as that move (`var(--kit-fade)`, `calc(150ms + var(--kit-fade))`). A key presses like a kit key: `transform var(--kit-press-time) ease-out`, and `--kit-press-time: 75ms` with its `--kit-press-*` scale while `:active`.
- **Colour**: no new colour tokens. A colour is a kit colour (`var(--kit-text)`, `var(--kit-hair)`…), picked by its role and not only its number, or a part's own accent, declared once at the top of its CSS file. A part's top variables stay, as the hook a reader overrides, and read the kit: `--pl-text: var(--kit-text)`.
- **These stay numbers**: spacing (padding, gap, margin), heights, widths and icon sizes; circles (50%) and capsules (999px); marks under 11px and text inside an SVG; loops and timings of 480ms or more; 0ms and 1ms steps; reduced-motion and still blocks; white and black at low strength inside gradients and shadows; and a part's own one-off move, listed in the check with its reason.
- **A new token** only when a value repeats in three or more parts with the same role. It goes in the first `:root` of kit.css as a plain value. Never rename or remove one: a project that keeps an older kit.css would lose the whole declaration that names it.
- **JS timers**: a constant that waits for a CSS move, or plays one (`LEAVE_MS`, `FOLD_MS`, a sort glide), holds the move's length, and its entry in the check's `JS_TWINS` names the kit value it follows.
- **Site**: Tailwind's theme reads the kit (`text-row`, `rounded-card`, `duration-quick`, `text-soft`). Headings above the kit's steps use the theme's ladder: `lead` 17, `subhead` 20, `heading` 24, `big` 30, `display` 36 and `hero`, each with its line, tracking `title` up to 24px and `display` above. No arbitrary `text-[…]`, `leading-[…]`, `rounded-[…]`, `tracking-[…]`, `duration-[…]` or `ease-[…]`.

- **Work under way**: words that name it ("Connecting", "Reading Billing") are the kit's `<Shimmer>`, and a light round a tile is its `<Loader>`, both in `src/parts/kit/ui.tsx`. A part never draws its own band or its own light. Words that also arrive run both: `animation: xx-in var(--kit-change) backwards, var(--kit-shimmer-run)`. The voice's colours are `--kit-hue-blue`, `violet`, `pink` and `peach`.
- **The corner glow**: the kit's `<CornerGlow>` goes on a card in two states only: the agent works in it on its own, or it has made something ready that waits for one press (Send, Pay, Schedule). The press puts it out (`on={false}`), and once it is done the light confirms it: the two are never on together. It is out too when the agent is stuck and asks, and when the person has taken over. One on a screen. A part never paints its own glow. The site's own cards wear it too, round the top right corner while the pointer rests on them: that is `<CardGlow>` in `src/site/card-glow.tsx`, and a new kind of card uses it.
- **A chat reads from the top down.** Its first words stand at the top of the scene, the next follow under them, and the box stays at the foot: nobody reads from the bottom up. Once the chat is full the newest stays in view and the older words go up and fade. The six demos with a box under a chat do it in their `-thread` rules: copy one.

`scripts/kit-check.mjs` holds this rule: it runs in `npm run lint` and before every build, and fails on a typed value or a JS timer that has left its CSS. A deliberate exception goes in its `KIT_EXCEPTIONS` list, with its reason. `node scripts/kit-check.mjs --report` lists everything without failing.

## Keys and fields (strict)

Three faults kept coming back in part after part. The kit holds the cure for each, in `src/parts/kit/ui.tsx`, so a part never writes its own.

- **One press, one answer.** A key that pays, sends, approves, undoes or changes what it stands for goes through `usePress(meaning)`, with `onKeyDown={holdOnce}` on it or on the card. It drops the second click of a double click, a held Enter, a press within `PRESS_AGAIN` of the keys changing, and a press while the promise the handler gave back is still open.
- **Enter that picks a word.** A field that sends on Enter returns early on `composing(event)`, or Japanese, Chinese and Korean messages leave half written. It also ignores `event.repeat`.
- **Text fields at 16px on touch.** Every text field takes `font-size: var(--kit-type-touch)` under `@media (pointer: coarse)`, with its mirror or placeholder, or an iPhone zooms the page when it is tapped.

## Nothing moves by itself (strict)

What a person is about to press stays where it is. Room that will be needed is held from the start, a new thing opens below the keys and never above them, and a row opened by hand does not shut another one above it. A card may fold once its work is done, or because the person asked. Text a person approves wraps and is never cut.

## Lint

- **A part passes a new Next.js project's lint**, so it stays green for whoever installs it. The files that do not yet are in `scripts/lint-debt.mjs`, and the install line turns lint off in them. Fix one and take it off the list; never add one.
- **Three rules warn for now**, and become errors once the code they name is fixed: a handler's answer that is dropped (`eslint.config.mjs`), hidden text with no `top` or `left`, and a text field under 16px on touch (`WARNED` in `scripts/kit-check.mjs`). New code adds none.

## The skill

`skills/agent-parts` is the agent skill people install from this repo. `SKILL.md` and `references/audit.md` are written by hand. `references/parts.md` and `references/prompts/` are written by `npm run skill` from the shelves, the parts' words and their prompts, and they stay in the repo: after a change to any of those, run it and commit what it writes. It also runs before the dev server starts. `npm run lint` fails when those files no longer match the site, or when a file written by hand names a part that is gone.

## Before a push

`npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run smoke` (against the dev server) all pass. GitHub runs the first three on every push.
