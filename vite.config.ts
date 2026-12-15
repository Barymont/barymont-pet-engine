import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: {
        index: 'src/index.ts',
        react: 'src/react.tsx',
        gsap: 'src/gsap.ts',
        'catalog-page': 'src/catalog-page.ts',
        testing: 'src/testing.ts',
        serve: 'src/serve.ts',
        cli: 'src/cli.ts',
      },
      formats: ['es'],
    },
    rollupOptions: {
      // testing and serve run in Node, with the pet's own vite, @playwright/test and sharp
      external: ['react', 'react/jsx-runtime', 'vite', '@playwright/test', 'sharp', /^node:/],
      output: {
        // for frameworks that render on the server, such as Next
        banner: ({ name }) => (name === 'react' ? "'use client';" : ''),
      },
    },
  },
});
