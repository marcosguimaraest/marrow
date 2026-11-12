import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import plugin from 'tailwindcss/plugin.js';

export const designSourcePath = fileURLToPath(new URL('./DESIGN.md', import.meta.url));

/**
 * @typedef {{ fontFamily: string, fontSize: string, fontWeight: string, lineHeight: string, letterSpacing?: string }} TypographyToken
 * @typedef {{ colors: Record<string, string>, typography: Record<string, TypographyToken>, rounded: Record<string, string>, spacing: Record<string, string>, shadows: Record<string, string>, borders: Record<string, string>, motion: Record<string, string> }} DesignTokens
 */

/** @param {string} markdown @returns {DesignTokens} */
function parseDesignTokens(markdown) {
  const frontmatter = markdown.match(/^---\r?\n([\s\S]+?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) throw new Error('DESIGN.md must contain YAML design tokens.');
  const tokens = YAML.parse(frontmatter[1]);
  for (const section of ['colors', 'typography', 'rounded', 'spacing', 'shadows', 'borders', 'motion']) {
    if (!tokens?.[section] || typeof tokens[section] !== 'object' || Object.keys(tokens[section]).length === 0) {
      throw new Error(`DESIGN.md must define ${section} tokens.`);
    }
  }
  return tokens;
}

/**
 * The PostCSS entry point calls this for each rebuild, so DESIGN.md is never
 * hidden behind Tailwind's module-config cache during development.
 * @param {string} [markdown]
 * @returns {import('tailwindcss').Config}
 */
export function createTailwindConfig(markdown = fs.readFileSync(designSourcePath, 'utf8')) {
  const tokens = parseDesignTokens(markdown);
  /** @type {Record<string, string[]>} */
  const fontFamily = {};
  /** @type {Record<string, [string, { lineHeight: string, fontWeight: string, letterSpacing?: string }]>} */
  const fontSize = {};
  /** @type {Record<string, string>} */
  const variables = {};

  for (const [section, prefix] of Object.entries({ colors: 'color', rounded: 'radius', spacing: 'spacing', shadows: 'shadow', borders: 'border', motion: 'motion' })) {
    for (const [name, value] of Object.entries(tokens[/** @type {keyof Omit<DesignTokens, 'typography'>} */ (section)])) {
      variables[`--${prefix}-${name.toLowerCase()}`] = value;
    }
  }

  for (const [name, token] of Object.entries(tokens.typography)) {
    fontFamily[name] = [token.fontFamily, 'sans-serif'];
    fontSize[name] = [token.fontSize, {
      lineHeight: token.lineHeight,
      fontWeight: token.fontWeight,
      ...(token.letterSpacing ? { letterSpacing: token.letterSpacing } : {}),
    }];
    variables[`--font-${name}`] = `${JSON.stringify(token.fontFamily)}, sans-serif`;
    variables[`--text-${name}`] = token.fontSize;
    variables[`--leading-${name}`] = token.lineHeight;
    variables[`--weight-${name}`] = token.fontWeight;
    if (token.letterSpacing) variables[`--tracking-${name}`] = token.letterSpacing;
  }

  Object.assign(fontFamily, {
    clash: fontFamily['headline-md'],
    jakarta: fontFamily['body-md'],
    headline: fontFamily['headline-md'],
    display: fontFamily['headline-md'],
    body: fontFamily['body-md'],
    sans: fontFamily['body-md'],
  });

  return {
    content: ['./index.html', './src/**/*.{svelte,js,ts,jsx,tsx}'],
    theme: {
      // CSS-only tokens must also invalidate Tailwind's configuration hash.
      marrowVariables: variables,
      extend: {
        colors: {
          ...tokens.colors,
          'amber-container': tokens.colors['tertiary-container'],
          'paper-border-variant': tokens.colors['outline-variant'],
        },
        fontFamily,
        fontSize,
        borderRadius: tokens.rounded,
        spacing: tokens.spacing,
        boxShadow: tokens.shadows,
        transitionTimingFunction: { marrow: tokens.motion['ease-marrow'] },
      },
    },
    plugins: [plugin(({ addBase }) => addBase({ ':root': variables }))],
  };
}

export default createTailwindConfig();
