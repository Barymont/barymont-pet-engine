/* npx @barymont/pet-engine preview <avatar>: the catalog page of an avatar that lives in a project, without writing a file
   in it and without its bundler. The browser loads the avatar's own modules: here they only lose their types. */
import { watch } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import type { AddressInfo } from 'node:net';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const FIRST_PORT = 5200;
const EXTENSIONS = ['', '.ts', '.js', '.mts', '.mjs'];
const SOURCE = /\.m?[jt]s$/;

const isFile = (path: string) =>
  stat(path).then(
    (found) => found.isFile(),
    () => false,
  );
async function firstFile(paths: readonly string[]): Promise<string | undefined> {
  for (const path of paths) if (SOURCE.test(path) && (await isFile(path))) return path;
  return undefined;
}

// shortcut: only relative imports and the engine's. An avatar that imports another package (GSAP) needs its own page
const page = (avatar: string, background?: string) => `<!doctype html>
<html lang="en">
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Avatar preview</title>
<link rel="icon" href="data:," />
<script type="importmap">{ "imports": { "@barymont/pet-engine": "/engine/index.js" } }</script>
<body></body>
<script type="module">
  const show = (problem) => {
    document.body.append(Object.assign(document.createElement('pre'), { textContent: problem, style: 'padding: 16px; white-space: pre-wrap' }));
  };
  addEventListener('error', (event) => show(event.message));
  new EventSource('/changes').onmessage = () => location.reload();
  try {
    const { mountCatalogPage } = await import('/engine/catalog-page.js');
    const found = Object.entries(await import(${JSON.stringify(avatar)})).find(([, value]) => value?.tag && value.states);
    if (!found) throw new Error('This file does not export an avatar made with defineAvatar.');
    document.title = found[0];
    mountCatalogPage({ ...found[1], title: found[0], background: ${JSON.stringify(background)?.replaceAll('<', '\\u003c')} });
  } catch (error) {
    show(error.message);
  }
</script>
</html>`;

/** Serves the page and gives its address. `engine` is the folder with the engine's built modules. */
export async function preview(path: string, engine: string, background?: string): Promise<string> {
  // the only one there is says that taking the types out is experimental in Node
  process.removeAllListeners('warning');
  const given = resolve(path);
  const avatar = await firstFile([given, join(given, 'avatar.ts'), join(given, 'avatar.js')]);
  if (avatar === undefined)
    throw new Error(`There is no avatar in ${given}: give the folder with its avatar.ts, or the file.`);
  const fromHere = relative(process.cwd(), avatar);
  // on another drive (Windows), relative gives an absolute path
  const inProject = fromHere !== '..' && !fromHere.startsWith(`..${sep}`) && !isAbsolute(fromHere);
  const root = inProject ? process.cwd() : dirname(avatar);
  // what is served has to be really inside these, also after following links
  const folders = { engine: await realpath(engine), project: await realpath(root) };
  const address = `/project/${relative(root, avatar).split(sep).map(encodeURIComponent).join('/')}`;

  const pages = new Set<ServerResponse>();
  let timer: NodeJS.Timeout | undefined;
  watch(dirname(avatar), { recursive: true }, (_, changed) => {
    // only what the page uses: not the editor's own files, nor node_modules
    if (changed && (!/\.(m?[jt]s|svg)$/.test(changed) || changed.includes('node_modules'))) return;
    clearTimeout(timer);
    timer = setTimeout(() => pages.forEach((open) => open.write('data: changed\n\n')), 50);
  });

  const server = createServer((request, response) => {
    const send = (status: number, type: string, body: string) =>
      response.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
    const answer = async () => {
      // another web could reach this server through a name that points to this machine, and read the project
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? ''))
        return send(403, 'text/plain', 'Only from localhost');
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      if (pathname === '/') return send(200, 'text/html', page(address, background));
      if (pathname === '/changes') {
        response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }).write('\n');
        pages.add(response);
        response.on('close', () => pages.delete(response));
        return;
      }
      // and another web could load the project's files with <script src>: only this page may load them
      const site = request.headers['sec-fetch-site'];
      if (site !== undefined && site !== 'same-origin' && site !== 'none')
        return send(403, 'text/plain', 'Only this page');
      let parts: string[];
      try {
        parts = pathname.split('/').map(decodeURIComponent);
      } catch {
        return send(404, 'text/plain', 'Not found');
      }
      const [, place, ...rest] = parts;
      const folder = place === 'engine' || place === 'project' ? folders[place] : undefined;
      const inside = (path: string) => folder !== undefined && path.startsWith(folder + sep);
      const wanted = folder === undefined ? undefined : resolve(folder, ...rest);
      if (wanted === undefined || !inside(wanted)) return send(404, 'text/plain', 'Not found');
      const file = await firstFile(EXTENSIONS.map((extension) => wanted + extension));
      if (file === undefined || !inside(await realpath(file))) return send(404, 'text/plain', 'Not found');
      const code = await readFile(file, 'utf8');
      send(200, 'text/javascript', file.endsWith('ts') ? stripTypeScriptTypes(code) : code);
    };
    // a module that cannot be read says why in the page
    answer().catch((error: unknown) =>
      send(
        200,
        'text/javascript',
        `throw new Error(${JSON.stringify(error instanceof Error ? error.message : error)});`,
      ),
    );
  });
  const listen = (port: number) =>
    new Promise<void>((done, fail) => {
      server.once('error', fail);
      // not 'localhost': some systems only give its IPv6 address
      server.listen(port, '127.0.0.1', () => {
        server.off('error', fail);
        done();
      });
    });
  for (let port = FIRST_PORT; !server.listening; port++) {
    await listen(port).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EADDRINUSE' || port > FIRST_PORT + 50) throw error;
    });
  }
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}
