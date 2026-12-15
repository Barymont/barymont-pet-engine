import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const src = fileURLToPath(new URL('../src', import.meta.url));

export default defineConfig({
  // only because the example lives in the engine's repo: it uses its sources. An avatar in its own repo does not need this
  resolve: {
    alias: [
      { find: /^@barymont\/pet-engine$/, replacement: `${src}/index.ts` },
      { find: /^@barymont\/pet-engine\/(.+)$/, replacement: `${src}/$1` },
    ],
  },
});
