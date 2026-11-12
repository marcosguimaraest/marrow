// @vitest-environment node
// Build tooling runs in Node, outside the browser-only Svelte tsconfig.
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import YAML from 'yaml';
import { createTailwindConfig } from '../tailwind.config.js';
import { marrowDesignSystem } from '../postcss.config.js';

const source = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');
const temporaryDirectories = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function changedSource() {
  const tokens = YAML.parse(source.split(/^---\r?$/m)[1]);
  tokens.colors.surface = '#abcdef';
  tokens.typography['headline-md'].fontFamily = 'Fixture Display';
  tokens.typography['headline-md'].fontSize = '29px';
  tokens.typography['headline-md'].lineHeight = '37px';
  tokens.rounded.marrow = '19px';
  tokens.spacing.gutter = '23px';
  tokens.shadows = { ...tokens.shadows, brutal: '7px 7px 0px var(--color-ink-black)' };
  return `---\n${YAML.stringify(tokens)}---\n# Fixture`;
}

describe('DESIGN.md build pipeline', () => {
  it('uses edited typography, radiuses, colors, spacing, and shadows in generated utilities and CSS variables', async () => {
    const config = createTailwindConfig(changedSource());
    config.content = [{ raw: 'bg-surface font-headline-md text-headline-md rounded-marrow p-gutter shadow-brutal', extension: 'html' }];
    const { css } = await postcss([tailwindcss(config)]).process('@tailwind base; @tailwind utilities;', { from: undefined });

    expect(css).toContain('--color-surface: #abcdef');
    expect(css).toContain('--radius-marrow: 19px');
    expect(css).toContain('--shadow-brutal: 7px 7px 0px var(--color-ink-black)');
    expect(css).toContain('Fixture Display');
    expect(css).toContain('font-size: 29px');
    expect(css).toContain('line-height: 37px');
    expect(css).toContain('border-radius: 19px');
    expect(css).toContain('padding: 23px');
    expect(css).toContain('.shadow-brutal');
  });

  it('registers the design source dependency and reloads it in the same PostCSS process', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'marrow-design-'));
    temporaryDirectories.push(directory);
    const designPath = path.join(directory, 'DESIGN.md');
    writeFileSync(designPath, source);
    const processor = postcss([marrowDesignSystem(designPath)]);
    const input = '@tailwind base; @tailwind utilities;';
    const first = await processor.process(input, { from: path.join(directory, 'fixture.css') });
    expect(first.css).toContain('--color-surface: #ffffff');
    expect(first.messages).toContainEqual(expect.objectContaining({ type: 'dependency', file: designPath }));

    writeFileSync(designPath, changedSource());
    const second = await processor.process(input, { from: path.join(directory, 'fixture.css') });
    expect(second.css).toContain('--color-surface: #abcdef');
    expect(second.css).toContain('--radius-marrow: 19px');

    writeFileSync(designPath, changedSource().replace('press-offset: 2px', 'press-offset: 6px'));
    const third = await processor.process(input, { from: path.join(directory, 'fixture.css') });
    expect(third.css).toContain('--motion-press-offset: 6px');
  });

  it('fails clearly when the canonical source has no usable frontmatter', () => {
    expect(() => createTailwindConfig('# Missing tokens')).toThrow(/DESIGN\.md/);
    expect(() => createTailwindConfig('---\ncolors: {}\n---\n')).toThrow(/typography|DESIGN\.md/);
  });
});
