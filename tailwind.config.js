import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadDesignTokens() {
  const designMdPath = path.resolve(__dirname, 'DESIGN.md');
  if (!fs.existsSync(designMdPath)) {
    return { colors: {}, rounded: {}, typography: {}, spacing: {} };
  }
  const content = fs.readFileSync(designMdPath, 'utf8');
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]+?)\r?\n---/);
  if (!frontmatterMatch) {
    return { colors: {}, rounded: {}, typography: {}, spacing: {} };
  }
  return YAML.parse(frontmatterMatch[1]) || {};
}

const designTokens = loadDesignTokens();

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{svelte,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ...designTokens.colors,
        // Fallbacks / aliases if any
        'amber-container': designTokens.colors?.['tertiary-container'] || '#5e4100',
        'paper-border-variant': designTokens.colors?.['outline-variant'] || '#cbd5e1',
      },
      fontFamily: {
        clash: ["'Clash Display'", '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        jakarta: ["'Plus Jakarta Sans'", '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ["'Plus Jakarta Sans'", "'Clash Display'", '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ["'Clash Display'", "'Plus Jakarta Sans'", 'sans-serif'],
        headline: ["'Clash Display'", 'sans-serif'],
        body: ["'Plus Jakarta Sans'", 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        ...designTokens.rounded,
        marrow: '14px',
      },
      fontSize: {
        'label-sm': ['10px', { lineHeight: '14px', letterSpacing: '0.08em', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.05em', fontWeight: '600' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0.04em', fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'body-md': ['15px', { lineHeight: '22px', fontWeight: '400' }],
        'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
        'headline-sm': ['20px', { lineHeight: '26px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '30px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'headline-lg': ['36px', { lineHeight: '42px', letterSpacing: '-0.015em', fontWeight: '700' }],
        'headline-xl': ['48px', { lineHeight: '54px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'metric-display': ['44px', { lineHeight: '48px', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      boxShadow: {
        brutal: '2.5px 2.5px 0px 0px #181816',
        'brutal-sm': '1.5px 1.5px 0px 0px #181816',
        'brutal-lg': '4px 4px 0px 0px #181816',
        'brutal-xl': '5px 5px 0px 0px #181816',
        'brutal-forest': '3.5px 3.5px 0px 0px #13542e',
        'brutal-terracotta': '3px 3px 0px 0px #c04b12',
      },
      spacing: {
        ...designTokens.spacing,
      },
    },
  },
  plugins: [],
};
