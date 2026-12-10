import type { Config } from 'tailwindcss';

// Sizes, lines, corners, timings and colours come from kit.css, so text-row, rounded-card, duration-quick or
// text-soft is the kit's own value.
const kit = (name: string) => `var(--kit-${name})`;

// The page is dark, so text-gray-700 is a light grey. 200 and 400 are the reset's border and placeholder colours; a
// placeholder is faint words.
const gray = {
  200: '#272727',
  400: kit('faint'),
  700: '#cacaca',
};

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
    extend: {
      transitionDuration: {
        // A bare transition on the site is a link or a tab lighting up under the pointer.
        DEFAULT: kit('hover'),
        hover: kit('hover'),
        fade: kit('fade'),
        quick: kit('quick'),
        change: kit('change'),
        arrive: kit('arrive'),
        // The kit's press: in at 75ms while held (active:[--kit-press-time:75ms]), out at the kit's own length.
        press: kit('press-time'),
      },
      transitionTimingFunction: {
        quint: kit('quint'),
        // The kit's press runs on CSS's own ease-out; Tailwind's ease-out class is another curve.
        press: 'ease-out',
      },
      // A size alone, with no line: a class that sets only the size keeps the line it inherits.
      fontSize: {
        tiny: kit('type-tiny'),
        small: kit('type-small'),
        note: kit('type-note'),
        detail: kit('type-detail'),
        control: kit('type-control'),
        row: kit('type-row'),
        title: kit('type-title'),
        // Code inside running text, a step under the words around it.
        code: '0.86em',
        // The site's own display type, past the kit's steps: each about 1.2 times the one before.
        lead: '17px',
        subhead: '20px',
        heading: '24px',
        big: '30px',
        display: '36px',
        // On a phone the size follows the width, so the longest line (under 9.9em) fits between the page's sides. It
        // stops at 44px, waits there, then grows with the window to 64px.
        hero: 'clamp(24px, min((100vw - 44px) / 9.9, max(44px, 6.2vw)), 64px)',
      },
      lineHeight: {
        tiny: kit('line-tiny'),
        detail: kit('line-detail'),
        row: kit('line-row'),
        read: kit('line-read'),
        title: kit('line-title'),
        body: '26px',
        lead: '28px',
        heading: '30px',
        big: '36px',
        display: '44px',
        hero: '1.04',
      },
      letterSpacing: {
        title: kit('track-title'),
        display: '-0.03em',
        caps: '0.09em',
      },
      borderRadius: {
        card: kit('radius-card'),
        panel: kit('radius-panel'),
        key: kit('radius-key'),
        field: kit('radius-field'),
        pill: kit('radius-pill'),
        tag: kit('radius-tag'),
        // The site's big tiles with a drawing in them: the bento cards and the shelf tiles.
        tile: '28px',
      },
      boxShadow: {
        focus: `0 0 0 2px ${kit('focus')}`,
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        gray,
        stage: kit('page'),
        page: kit('page'),
        surface: kit('surface'),
        ink: kit('text'),
        soft: kit('soft'),
        faint: kit('faint'),
        tint: kit('tint'),
        chip: kit('chip'),
        'chip-on': kit('key-hover'),
        hair: kit('hair'),
      },
    },
  },
};

export default config;
