/* What runs in Node and not in the browser: rendering on a server, checking a drawing and the pet-engine command (dist,
   so it needs a build). */
import { execFile, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { checkDrawing } from '../src/check-drawing.ts';
import { defineAvatar, defineCustomAvatar } from '../src/index.ts';
import { createAvatarComponent } from '../src/react.tsx';
import { expect, test } from '../src/testing.ts';

const SVG = `<?xml version="1.0"?><svg viewBox="0 0 10 10" width="10">
  <defs><linearGradient id="paint"><stop/></linearGradient><clipPath id="clip"><rect id="inside"/></clipPath></defs>
  <g id="body"><circle id="eyes" cx="3"/><circle id="pupils" cx="3"/><path id="left-arm" transform="scale(-1 1)"/><path id="Vector_2" d="M0 0 \${x}"/></g>
</svg>`;

const CLI = new URL('../dist/cli.js', import.meta.url).pathname;
/** Runs the command and gives what it prints and its exit code. */
const run = (cwd, ...args) => runWith({}, cwd, ...args);
/** The same, with these environment variables. */
const runWith = (env, cwd, ...args) =>
  new Promise((resolve) => {
    execFile(
      'node',
      [CLI, ...args],
      { cwd, env: { ...process.env, npm_config_user_agent: '', ...env } },
      (error, out, err) => resolve({ code: error?.code ?? 0, text: out + err }),
    );
  });
const folder = () => mkdtemp(join(tmpdir(), 'pet-engine-'));

test('on a server: the avatar only says what it can do, and React renders its place', () => {
  const avatar = defineAvatar({ tag: 'node-avatar', drawing: '<svg></svg>', parts: {}, states: { idle: {} } });
  expect(avatar.states).toEqual(['idle']);
  expect(() => defineCustomAvatar({ tag: 'custom-avatar' })).not.toThrow();
  const Avatar = createAvatarComponent(() => Promise.resolve(avatar));
  const html = renderToString(createElement(Avatar, { state: 'idle', size: 64, stillPose: '/still.svg' }));
  expect(html).toContain('width:64px');
  expect(html).toContain('/still.svg');
});

test('checkDrawing: the parts, without what is only defined or has no name', () => {
  const { parts, problems, advice } = checkDrawing(SVG);
  expect(parts).toEqual(['body', 'eyes', 'pupils', 'left-arm']);
  expect(problems).toEqual([]);
  expect(advice.join()).toMatch(/Vector_2.*left-arm.*transform.*origin/);
});

test('checkDrawing: what has to be fixed', () => {
  const problems = (svg) => checkDrawing(svg).problems.join(' ');
  expect(problems('<p>hello</p>')).toContain('no <svg>');
  expect(problems('<svg><g id="a"/></svg>')).toContain('viewBox');
  expect(problems('<svg viewBox="0 0 1 1"><g id="Group 12"/><path/></svg>')).toContain('No part has a name');
  expect(problems('<svg viewBox="0 0 1 1"><g id="eye"/><g id="eye"/></svg>')).toContain('Repeated ids: "eye"');
  expect(problems('<svg viewBox="0 0 1 1"><g id="left arm"/></svg>')).toContain('"left arm"');
  expect(problems('<svg viewBox="0 0 1 1" onload="x()"><g id="eye"/></svg>')).toContain('scripts');
  expect(problems('<svg viewBox="0 0 1 1"><script>1</script><g id="eye"/></svg>')).toContain('scripts');
});

test('checkDrawing: what has two sides can be a class instead of an id', () => {
  const { advice } = checkDrawing(
    '<svg viewBox="0 0 1 1"><g id="head"><path class="eye"/><path class="pupil big"/></g></svg>',
  );
  expect(advice.join()).not.toMatch(/eyes|pupils/);
});

test('create: a project with the names it was asked for, and it does not write over another', async () => {
  const cwd = await folder();
  expect(await run(cwd, 'create', 'otter')).toMatchObject({ code: 0 });
  const read = (file) => readFile(join(cwd, 'otter', file), 'utf8');
  expect(await read('avatar.ts')).toMatch(/export const Otter = defineAvatar\(\{\s+tag: 'otter-avatar'/);
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  expect(JSON.parse(await read('package.json'))).toMatchObject({
    name: 'otter',
    dependencies: { '@barymont/pet-engine': `^${version}` },
  });
  expect(await readdir(join(cwd, 'otter'))).toContain('.gitignore');
  const again = await run(cwd, 'create', 'otter');
  expect(again.code).toBe(1);
  expect(again.text).toContain('not empty');
  expect((await run(cwd, 'create', 'My Otter')).code).toBe(1);
});

test('create with a drawing: its parts, and the drawing as it was', async () => {
  const cwd = await folder();
  await writeFile(join(cwd, 'crab.svg'), SVG);
  expect(await run(cwd, 'create', 'crab', 'crab.svg')).toMatchObject({ code: 0 });
  const avatar = await readFile(join(cwd, 'crab', 'avatar.ts'), 'utf8');
  expect(avatar).toContain(`'left-arm': '#left-arm'`);
  expect(avatar).toContain('eyes: { scaleY: blink() }');
  expect(avatar).toContain('gaze: { pupils: 4 }');
  const drawing = await readFile(join(cwd, 'crab', 'drawing.ts'), 'utf8');
  expect(drawing).toContain('\\${x}');
  expect(drawing).not.toContain('<?xml');
});

test('check: an exit code for CI, and create refuses a drawing that has to be fixed', async () => {
  const cwd = await folder();
  await writeFile(join(cwd, 'good.svg'), SVG);
  await writeFile(join(cwd, 'bad.svg'), '<svg><path/></svg>');
  expect(await run(cwd, 'check', 'good.svg')).toMatchObject({ code: 0 });
  expect(await run(cwd, 'check', 'bad.svg')).toMatchObject({ code: 1 });
  await writeFile(
    join(cwd, 'drawing.ts'),
    `const id: string = 'eye'; export const art = \`<svg><g id="\${id}"/></svg>\`;`,
  );
  const module = await run(cwd, 'check', 'drawing.ts');
  expect(module.text).toMatch(/Parts: eye[^]*viewBox/);
  await writeFile(join(cwd, 'empty.ts'), 'export const art = 1;');
  expect((await run(cwd, 'check', 'empty.ts')).text).toContain('does not export a drawing');
  expect(await run(cwd, 'create', 'x', 'bad.svg')).toMatchObject({ code: 1 });
  expect(await readdir(cwd)).toHaveLength(4);
});

/** A folder with the package.json of a project, and other files if asked. */
async function project(dependencies, files = {}) {
  const cwd = await folder();
  await writeFile(join(cwd, 'package.json'), JSON.stringify({ name: 'web', dependencies }));
  await mkdir(join(cwd, 'src'));
  for (const [name, text] of Object.entries(files)) await writeFile(join(cwd, name), text);
  return cwd;
}
const files = async (cwd) =>
  (await readdir(cwd, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(cwd.length + 1))
    .sort();

test('create inside a project with React and TypeScript: only the avatar and its component', async () => {
  const cwd = await project({ react: '^19.0.0' }, { 'tsconfig.json': '{}', 'pnpm-lock.yaml': '' });
  const { code, text } = await run(cwd, 'create', 'otter');
  expect(code).toBe(0);
  expect(await files(cwd)).toEqual([
    'package.json',
    'pnpm-lock.yaml',
    'src/otter/avatar.ts',
    'src/otter/drawing.ts',
    'src/otter/index.tsx',
    'tsconfig.json',
  ]);
  expect(text).toContain('pnpm add @barymont/pet-engine');
  expect(text).toContain("import { Otter } from './otter';");
  expect(await readFile(join(cwd, 'src/otter/avatar.ts'), 'utf8')).toContain("from './drawing';");
  expect(await readFile(join(cwd, 'src/otter/index.tsx'), 'utf8')).toContain(
    'export const Otter = createAvatarComponent(',
  );
  expect((await run(cwd, 'create', 'otter')).text).toContain('not empty');
});

test('create inside a project without React or TypeScript: JavaScript, and where it is asked', async () => {
  const cwd = await project({ '@barymont/pet-engine': '^0.1.0', react: '^18.0.0' }, { 'crab.svg': SVG });
  const { text } = await run(cwd, 'create', 'web/crab', 'crab.svg');
  expect(await files(cwd)).toEqual(['crab.svg', 'package.json', 'web/crab/avatar.js', 'web/crab/drawing.js']);
  expect(text).not.toContain('npm install');
  expect(text).toContain("import './crab/avatar.js';");
  expect(text).toContain('<crab-avatar state="idle"></crab-avatar>');
  expect(await readFile(join(cwd, 'web/crab/avatar.js'), 'utf8')).toContain("from './drawing.js';");
});

test('create inside a project: with its components, or where it is asked', async () => {
  const cwd = await project({});
  const created = async (...args) => /in (\S+)\. Now/.exec((await run(cwd, 'create', ...args)).text)[1];
  expect(await created('in-source')).toBe('src/in-source');
  await mkdir(join(cwd, 'components'));
  expect(await created('in-components')).toBe('components/in-components');
  await mkdir(join(cwd, 'src/components'));
  expect(await created('in-both')).toBe('src/components/in-both');
  expect(await created('src/chat/my-place')).toBe('src/chat/my-place');
  expect(await created('./here')).toBe('here');
});

test('create from a folder inside a project: the project is the one above, and so is its lockfile', async () => {
  const cwd = await project({}, { 'yarn.lock': '' });
  await mkdir(join(cwd, 'src/pages'));
  const { text } = await runWith({ npm_config_user_agent: 'pnpm/10.0.0' }, join(cwd, 'src/pages'), 'create', 'otter');
  expect(await files(cwd)).toEqual(['package.json', 'src/otter/avatar.js', 'src/otter/drawing.js', 'yarn.lock']);
  expect(text).toContain('yarn add @barymont/pet-engine');
  expect((await run(cwd, 'create', 'font-face')).text).toContain('browsers keep for themselves');
});

test('create --standalone: a project of its own, even inside another', async () => {
  const cwd = await project({});
  expect((await run(cwd, 'create', 'otter', '--standalone')).text).toContain('npm run dev');
  expect(await readdir(join(cwd, 'otter'))).toContain('package.json');
});

test('preview: each animation, the changes as they are saved, and nothing written in the project', async ({ page }) => {
  const cwd = await project({}, { 'tsconfig.json': '{}', 'secret.txt': 'secret' });
  const outside = await folder();
  await writeFile(join(outside, 'secret.js'), 'secret');
  await symlink(outside, join(cwd, 'link'));
  await run(cwd, 'create', 'otter');
  const before = await files(cwd);
  const server = spawn('node', [CLI, 'preview', 'src/otter', '--background', 'rgb(1, 2, 3)'], { cwd });
  try {
    const address = await new Promise((resolve, fail) => {
      server.stdout.on('data', (text) => resolve(/http:\S+/.exec(text)[0]));
      server.stderr.on('data', (text) => fail(new Error(text)));
    });
    await page.goto(address);
    await page.getByRole('button', { name: 'working' }).click();
    await expect(page.locator('output')).toHaveText('State: working');
    await expect(page.locator('.stage')).toHaveCSS('background-color', 'rgb(1, 2, 3)');
    expect(await files(cwd)).toEqual(before);

    const path = join(cwd, 'src/otter/avatar.ts');
    const code = await readFile(path, 'utf8');
    await writeFile(path, code.replace('working: {', 'diving: {'));
    await expect(page.getByRole('button', { name: 'diving' })).toBeVisible();
    await writeFile(path, code.replace("body: '#body'", "body: '#nothing', body2: '#nothing'"));
    await expect(page.locator('pre')).toContainText('nothing in the drawing matches "#nothing"');

    // only the modules of the project, and only from this machine
    const status = (path, host = new URL(address).host, headers = {}) =>
      new Promise((resolve) =>
        request(`${address}/`, { path, headers: { host, ...headers } }, (response) =>
          resolve(response.resume().statusCode),
        ).end(),
      );
    expect(await status('/project/src/otter/drawing')).toBe(200);
    expect(await status('/project/secret.txt')).toBe(404);
    expect(await status('/project/..%2F..%2Fetc%2Fhosts')).toBe(404);
    expect(await status('/project/src/otter/drawing', 'other.example')).toBe(403);
    expect(await status('/project/link/secret.js')).toBe(404);
    expect(await status('/project/%E0%A4%A')).toBe(404);
    // a <script src> on another web
    expect(await status('/project/src/otter/drawing', undefined, { 'sec-fetch-site': 'cross-site' })).toBe(403);
  } finally {
    server.kill();
  }
  expect((await run(cwd, 'preview', 'src')).text).toContain('There is no avatar in');
});
