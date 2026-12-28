import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// The SDK (src/sdk.js) and every file it reaches, which other sites load as they are.
const SDK = ['card.js', 'codec.js', 'config.js', 'i18n.js', 'logo.js', 'render.js', 'sdk.js', 'style.css'];
const sdk = {
  name: 'sdk',
  generateBundle() {
    for (const file of SDK) this.emitFile({ type: 'asset', fileName: `src/${file}`, source: readFileSync(`src/${file}`) });
  },
};

// Cloudflare names the branch it builds. Anything but a named branch other than main is the real site.
const { WORKERS_CI_BRANCH: branch, PREVIEW } = process.env;
const isPreview = Boolean(PREVIEW || (branch && branch !== 'main'));

export default defineConfig({
  define: { __PREVIEW__: isPreview },
  // the site works in any folder
  base: './',
  plugins: [svelte({
    // "#" is the site's home here, a wrong icon does make its button invalid, and what a page or dialog is given
    // never changes: it is made anew instead
    onwarn: (warning, warn) => { if (!['a11y_invalid_attribute', 'a11y_role_supports_aria_props_implicit', 'state_referenced_locally'].includes(warning.code)) warn(warning); },
  }), sdk],
  build: {
    assetsDir: 'app',
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: ['index.html', 'emoji/index.html'],
      // what is loaded later keeps its name, so a page opened before an update still finds it
      output: {
        chunkFileNames: 'app/[name].js',
        assetFileNames: ({ names }) => (names.includes('style.css') ? 'app/[name][extname]' : 'app/[name]-[hash][extname]'),
      },
    },
  },
});
