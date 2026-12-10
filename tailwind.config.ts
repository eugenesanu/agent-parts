import type { Config } from 'tailwindcss';

// The page is dark, so text-gray-700 is a light grey. 200 and 400 are the reset's border and placeholder colours.
const gray = {
  200: '#272727',
  400: '#5c5c5c',
  700: '#cacaca',
};

// Sizes, lines, corners and timings come from kit.css, so text-row, rounded-card or duration-quick is the kit's own value.
const kit = (name: string) => `var(--kit-${name})`;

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
        DEFAULT: '250ms',
        hover: kit('hover'),
        fade: kit('fade'),
        quick: kit('quick'),
        change: kit('change'),
        arrive: kit('arrive'),
      },
      transitionTimingFunction: {
        quint: kit('quint'),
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
      },
      lineHeight: {
        tiny: kit('line-tiny'),
        detail: kit('line-detail'),
        row: kit('line-row'),
        read: kit('line-read'),
        title: kit('line-title'),
      },
      letterSpacing: {
        title: kit('track-title'),
      },
      borderRadius: {
        card: kit('radius-card'),
        panel: kit('radius-panel'),
        key: kit('radius-key'),
        field: kit('radius-field'),
        pill: kit('radius-pill'),
        tag: kit('radius-tag'),
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        gray,
        page: kit('page'),
        stage: '#131313',
        ink: '#ffffff',
        soft: 'rgba(202,202,202,0.7)',
        faint: '#7d7d7d',
        chip: kit('chip'),
        'chip-on': 'rgba(255,255,255,0.14)',
        hair: 'rgba(255,255,255,0.06)',
      },
    },
  },
};

export default config;
