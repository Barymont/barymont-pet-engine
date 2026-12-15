/* The Vite server of an avatar's pages for tests and recordings. Playwright's webServer starts this file with its options in
   AVATAR_SERVER (see avatarTestConfig); recordAnimations calls startServer.

   Without HMR and with React pre-bundled: otherwise the first load of a React page reloads it, and with the clock
   stopped that reload never ends. The engine is not pre-bundled: with file: Vite would keep serving an old copy. */
import { resolve } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';

export interface ServerOptions {
  /** the folder with the avatar's pages, e.g. 'demo' */
  root: string;
  port: number;
  /** dependencies Vite pre-bundles (default: React's, for the React pages) */
  preBundle?: string[];
}

export async function startServer({ root, port, preBundle }: ServerOptions): Promise<ViteDevServer> {
  const server = await createServer({
    root,
    // its own cache: sharing it with a dev server that is open leaves that one's page blank (504)
    cacheDir: resolve(`node_modules/.vite-pet-engine-${port}`),
    server: { port, strictPort: true, hmr: false },
    logLevel: 'error',
    optimizeDeps: {
      include: preBundle ?? ['react', 'react-dom/client', 'react/jsx-runtime'],
      exclude: ['@barymont/pet-engine'],
    },
  });
  await server.listen();
  return server;
}

if (process.env.AVATAR_SERVER) await startServer(JSON.parse(process.env.AVATAR_SERVER) as ServerOptions);
