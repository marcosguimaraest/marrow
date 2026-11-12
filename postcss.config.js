import fs from 'node:fs';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { createTailwindConfig, designSourcePath } from './tailwind.config.js';

/** @param {string} [sourcePath] @returns {import('postcss').Plugin} */
export function marrowDesignSystem(sourcePath = designSourcePath) {
  return {
    postcssPlugin: 'marrow-design-system',
    async Once(root, { result }) {
      result.messages.push({ type: 'dependency', plugin: 'marrow-design-system', file: sourcePath, parent: result.opts.from });
      const config = createTailwindConfig(fs.readFileSync(sourcePath, 'utf8'));
      const processed = await postcss([tailwindcss(config)]).process(root, { from: result.opts.from, map: false });
      result.messages.push(...processed.messages);
    },
  };
}

export default {
  plugins: [marrowDesignSystem(), autoprefixer()],
};
