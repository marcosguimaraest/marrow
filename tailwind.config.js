/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{svelte,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Base surfaces
        surface: '#fcf9f0',
        'surface-dim': '#dcdad1',
        'surface-bright': '#fcf9f0',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f6f3eb',
        'surface-container': '#f1eee5',
        'surface-container-high': '#ebe8df',
        'surface-container-highest': '#e5e2da',
        background: '#fcf9f0',

        'on-surface': '#1c1c17',
        'on-surface-variant': '#414942',
        'on-background': '#1c1c17',

        // Forest Pine Greens (Primary)
        'forest-dark': '#13542e',
        'forest-container': '#1c6b3c',
        'forest-light': '#93bea0',
        primary: '#13542e',
        'primary-container': '#1c6b3c',
        'primary-fixed': '#c0edcc',
        'primary-fixed-dim': '#a5d1b1',
        'on-primary': '#ffffff',
        'on-primary-container': '#93bea0',
        'on-primary-fixed': '#002110',

        // Terracotta / Burnt Orange (Secondary)
        terracotta: '#c04b12',
        'terracotta-dark': '#8a3106',
        'terracotta-container': '#fe9258',
        secondary: '#c04b12',
        'secondary-container': '#fe9258',
        'secondary-fixed': '#ffdbcb',
        'secondary-fixed-dim': '#ffb692',
        'on-secondary': '#ffffff',
        'on-secondary-fixed': '#341100',

        // Amber Gold / Washi Tape (Tertiary)
        'amber-gold': '#f2a900',
        'amber-container': '#5e4100',
        tertiary: '#422c00',
        'tertiary-container': '#5e4100',
        'tertiary-fixed': '#ffdeaa',
        'tertiary-fixed-dim': '#fdbb3b',
        'on-tertiary': '#ffffff',
        'on-tertiary-container': '#f2a900',

        // Inks & Outlines
        'ink-black': '#181816',
        'paper-border': '#717972',
        'paper-border-variant': '#c1c8c0',
        outline: '#717972',
        'outline-variant': '#c1c8c0',
        error: '#ba1a1a',
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "'Clash Display'", '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ["'Clash Display'", "'Plus Jakarta Sans'", 'sans-serif'],
        headline: ["'Clash Display'", 'sans-serif'],
        body: ["'Plus Jakarta Sans'", 'sans-serif'],
        jakarta: ["'Plus Jakarta Sans'", 'sans-serif'],
        clash: ["'Clash Display'", 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        marrow: '14px',
      },
      boxShadow: {
        brutal: '2.5px 2.5px 0px 0px #1c1c17',
        'brutal-sm': '1.5px 1.5px 0px 0px #1c1c17',
        'brutal-lg': '4px 4px 0px 0px #1c1c17',
        'brutal-xl': '5px 5px 0px 0px #1c1c17',
        'brutal-forest': '3.5px 3.5px 0px 0px #0d3721',
        'brutal-terracotta': '3px 3px 0px 0px #9b4511',
      },
    },
  },
  plugins: [],
};
