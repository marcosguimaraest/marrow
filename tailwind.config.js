/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{svelte,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0d3721',
        'primary-container': '#264e36',
        'primary-fixed': '#c0edcc',
        'primary-fixed-dim': '#a5d1b1',
        'on-primary': '#ffffff',
        'on-primary-container': '#93bea0',
        'on-primary-fixed': '#002110',

        secondary: '#9b4511',
        'secondary-container': '#fe9258',
        'secondary-fixed': '#ffdbcb',
        'secondary-fixed-dim': '#ffb692',
        'on-secondary': '#ffffff',
        'on-secondary-fixed': '#341100',

        tertiary: '#422c00',
        'tertiary-container': '#5e4100',
        'tertiary-fixed': '#ffdeaa',
        'tertiary-fixed-dim': '#fdbb3b',
        'on-tertiary': '#ffffff',
        'on-tertiary-container': '#e8a928',

        surface: '#fcf9f0',
        'surface-dim': '#dddad1',
        'surface-bright': '#fcf9f0',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f6f3ea',
        'surface-container': '#f1eee5',
        'surface-container-high': '#ebe8df',
        'surface-container-highest': '#e5e2da',
        background: '#fcf9f0',

        'on-surface': '#1c1c17',
        'on-surface-variant': '#414942',
        'on-background': '#1c1c17',

        outline: '#717972',
        'outline-variant': '#c1c8c0',
        error: '#ba1a1a',
      },
      fontFamily: {
        headline: ['Epilogue', 'sans-serif'],
        body: ['Space Grotesk', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        brutal: '4px 4px 0px 0px #1c1c17',
        'brutal-sm': '2px 2px 0px 0px #1c1c17',
        'brutal-lg': '6px 6px 0px 0px #1c1c17',
        'brutal-hover': '1px 1px 0px 0px #1c1c17',
      },
    },
  },
  plugins: [],
};
