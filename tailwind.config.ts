import type { Config } from 'tailwindcss';

// The page is dark, so text-gray-700 is a light grey. 200 and 400 are the reset's border and placeholder colours.
const gray = {
  200: '#272727',
  400: '#5c5c5c',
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
        DEFAULT: '250ms',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        gray,
        page: '#121212',
        stage: '#131313',
        ink: '#ffffff',
        soft: 'rgba(202,202,202,0.7)',
        faint: '#7d7d7d',
        chip: 'rgba(255,255,255,0.07)',
        'chip-on': 'rgba(255,255,255,0.14)',
        hair: 'rgba(255,255,255,0.06)',
      },
    },
  },
};

export default config;
