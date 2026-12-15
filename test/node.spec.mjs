/* What runs in Node and not in the browser: rendering on a server, checking a drawing and the pet-engine command (dist,
   so it needs a build). */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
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

/** Runs the command and gives what it prints and its exit code. */
const run = (cwd, ...args) =>
  new Promise((resolve) => {
    execFile('node', [new URL('../dist/cli.js', import.meta.url).pathname, ...args], { cwd }, (error, out, err) =>
      resolve({ code: error?.code ?? 0, text: out + err }),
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
