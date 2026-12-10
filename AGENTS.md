# AGENTS.md

Rules for anyone, person or agent, who changes Agent Parts. `CLAUDE.md` points here, so every agent reads the same rules.

## Design values (strict)

A size, line height, corner, timing or kit colour in a part, a flow or the site comes from the kit's `--kit-*` values in `src/parts/kit/kit.css`, never a typed number. The kit is the one place these live: change a value there and every part follows.

- **Type**: `--kit-type-tiny` 11, `small` 12, `note` 12.5, `detail` 13, `control` 13.5, `row` 14, `title` 15, with the lines `--kit-line-tiny` 16, `detail` 18, `row` 20, `read` 22, `title` 24, `--kit-track-title`, `--kit-mono` and `--kit-serif`.
- **Corners**: `--kit-radius-card` 20, `panel` 14, `key` 12, `field` 10, `pill` 8, `tag` 6. A corner inside a track or a list is the outer one less the gap, so the steps land on one another.
- **Timing**: `--kit-hover` 150, `--kit-fade` 140, `--kit-quick` 200, `--kit-change` 320, `--kit-arrive` 440, `--kit-room-wait` 80, `--kit-stagger` 36 (twice it for a slower list), the press values and the kit's curves. A delay that waits for another move to end is written as that move (`var(--kit-fade)`, `calc(150ms + var(--kit-fade))`). A key presses like a kit key: `transform var(--kit-press-time) ease-out`, and `--kit-press-time: 75ms` with its `--kit-press-*` scale while `:active`.
- **Colour**: no new colour tokens. A colour is a kit colour (`var(--kit-text)`, `var(--kit-hair)`…), picked by its role and not only its number, or a part's own accent, declared once at the top of its CSS file. A part's top variables stay, as the hook a reader overrides, and read the kit: `--pl-text: var(--kit-text)`.
- **These stay numbers**: spacing (padding, gap, margin), heights, widths and icon sizes; circles (50%) and capsules (999px); marks under 11px and text inside an SVG; loops and timings of 480ms or more; 0ms and 1ms steps; reduced-motion and still blocks; white and black at low strength inside gradients and shadows; and a part's own one-off move, listed in the check with its reason.
- **A new token** only when a value repeats in three or more parts with the same role. It goes in the first `:root` of kit.css as a plain value. Never rename or remove one: a project that keeps an older kit.css would lose the whole declaration that names it.
- **JS timers**: a constant that waits for a CSS move, or plays one (`LEAVE_MS`, `FOLD_MS`, a sort glide), holds the move's length, and its entry in the check's `JS_TWINS` names the kit value it follows.
- **Site**: Tailwind's theme reads the kit (`text-row`, `rounded-card`, `duration-quick`, `text-soft`). Headings above the kit's steps use the theme's ladder: `lead` 17, `subhead` 20, `heading` 24, `big` 30, `display` 36 and `hero`, each with its line, tracking `title` up to 24px and `display` above. No arbitrary `text-[…]`, `leading-[…]`, `rounded-[…]`, `tracking-[…]`, `duration-[…]` or `ease-[…]`.

`scripts/kit-check.mjs` holds this rule: it runs in `npm run lint` and before every build, and fails on a typed value or a JS timer that has left its CSS. A deliberate exception goes in its `KIT_EXCEPTIONS` list, with its reason. `node scripts/kit-check.mjs --report` lists everything without failing.

## Before a push

`npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run smoke` (against the dev server) all pass.
