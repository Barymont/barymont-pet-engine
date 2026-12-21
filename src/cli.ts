#!/usr/bin/env node
/* npx @barymont/pet-engine create <name> [drawing.svg]: an avatar that already works, or with your drawing. Inside a project,
   only its files; anywhere else, a project for it.
   npx @barymont/pet-engine preview <avatar>: a page with each animation (preview.ts).
   npx @barymont/pet-engine check <drawing>: what will get in the way of animating it. */
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { checkDrawing, type DrawingReport } from './check-drawing.js';
import { preview } from './preview.js';

const HELP = `Usage:
  pet-engine create <name> [drawing.svg]   a new avatar, with your drawing if you have one. Inside a
                                           project, it adds only the avatar's files to it
      --standalone                         always in a project of its own
  pet-engine preview <avatar>              see each animation, and the changes as you save them: its
                                           folder or its file. It writes nothing
      --background <colour>                what it will have behind
  pet-engine check <drawing>               is this drawing ready to be animated? An .svg, or the .ts or .js
                                           that exports it`;
const PACKAGE = fileURLToPath(import.meta.url).replace(/(dist|src)[\\/][^\\/]+$/, '');
// names an element cannot have (they were taken before custom elements existed)
const RESERVED = [
  'annotation-xml',
  'color-profile',
  'font-face',
  'font-face-src',
  'font-face-uri',
  'font-face-format',
  'font-face-name',
  'missing-glyph',
];

/** The SVG of a file, or the one exported by a module, such as drawing.ts. */
async function readDrawing(file: string): Promise<string> {
  if (!/\.[mc]?[jt]s$/.test(file)) return readFile(file, 'utf8');
  const module = (await import(pathToFileURL(resolve(file)).href).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw error;
    throw new Error(`Node ${process.versions.node} cannot read .ts files: use Node 22.18 or later, or give the .svg.`);
  })) as Record<string, unknown>;
  const drawing = Object.values(module).find((value) => typeof value === 'string' && value.includes('<svg'));
  if (typeof drawing !== 'string') throw new Error(`${file} does not export a drawing: a string with an <svg>.`);
  return drawing;
}

function print({ parts, problems, advice }: DrawingReport): void {
  if (parts.length) console.log(`Parts: ${parts.join(', ')}`);
  for (const problem of problems) console.log(`✗ ${problem}`);
  for (const text of advice) console.log(`· ${text}`);
  if (!problems.length) console.log('✓ Ready to be animated.');
}

/** The avatar of a drawing: the whole breathes, and what looks like eyes blinks and looks. */
function avatarFrom(parts: readonly string[], tag: string, name: string): string {
  const key = (id: string) => (/^[A-Za-z_]\w*$/.test(id) ? id : `'${id}'`);
  // only one of each, and the eyes without their pupils
  const pupils = parts.find((id) => /pupil|iris/i.test(id));
  const eyes = parts.filter((id) => /eye|ojo/i.test(id) && id !== pupils && !/brow|ceja/i.test(id));
  const [body] = parts;
  const move = [
    `${key(body)}: { y: wave(-2, 2, 3) }`,
    ...eyes.filter((id) => id !== body).map((id) => `${key(id)}: { scaleY: blink() }`),
  ].join(', ');
  const looks = pupils ?? eyes.find((id) => id !== body);
  return `import { ${eyes.some((id) => id !== body) ? 'blink, ' : ''}defineAvatar, wave } from '@barymont/pet-engine';
import { drawing } from './drawing.ts';

export const ${name} = defineAvatar({
  tag: '${tag}',
  drawing,
  // what turns from a joint needs its point: { select: '#arm', origin: [84, 60] }
  parts: {
${parts.map((id) => `    ${key(id)}: '#${id}',`).join('\n')}
  },
  // now, how each part is in each one
  states: {
    idle: { ${move} },
    listening: { ${move.replace('y: wave(-2, 2, 3)', 'rotate: 5')} },
    working: { ${move.replace('y: wave(-2, 2, 3)', 'rotate: wave(-4, 4, 1)')} },
    sleeping: { ${[`${key(body)}: { y: 4 }`, ...eyes.filter((id) => id !== body).map((id) => `${key(id)}: { scaleY: 0.1 }`)].join(', ')} },
  },
  gestures: {
    jump: [
      { ms: 150, ${key(body)}: { y: 6 } },
      { ms: 250, ${key(body)}: { y: -25 } },
      { ms: 400, ease: 'bounce', ${key(body)}: { y: 0 } },
    ],
  },
${looks ? `  gaze: { ${key(looks)}: 4 },\n` : ''}});
`;
}

interface Project {
  /** the folder of its package.json */
  root: string;
  dependencies: Record<string, string>;
  typescript: boolean;
  /** what installs a package in it */
  install: string;
}

const LOCKFILES: [manager: string, lockfile: RegExp][] = [
  ['pnpm', /^pnpm-lock\.yaml$/],
  ['yarn', /^yarn\.lock$/],
  ['bun', /^bun\.lockb?$/],
  ['npm', /^package-lock\.json$/],
];

/** This folder and the ones above it, nearest first. */
function upFrom(folder: string): string[] {
  const parent = dirname(folder);
  return parent === folder ? [folder] : [folder, ...upFrom(parent)];
}

/** The package manager of the project: the lockfile nearest to here (in a monorepo, it is above), or what runs this. */
async function packageManager(): Promise<string> {
  for (const folder of upFrom(resolve('.'))) {
    const files: string[] = await readdir(folder).catch(() => []);
    const found = LOCKFILES.find(([, lockfile]) => files.some((file) => lockfile.test(file)));
    if (found) return found[0];
  }
  const running = process.env.npm_config_user_agent?.split('/')[0];
  return LOCKFILES.some(([manager]) => manager === running) ? running! : 'npm';
}

/** The project this folder is in, if there is one: its package.json may be in a folder above. */
async function currentProject(): Promise<Project | undefined> {
  for (const root of upFrom(resolve('.'))) {
    const files: string[] = await readdir(root).catch(() => []);
    if (!files.includes('package.json')) continue;
    const { dependencies, devDependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as Record<
      string,
      Record<string, string> | undefined
    >;
    const all = { ...devDependencies, ...dependencies };
    const manager = await packageManager();
    return {
      root,
      dependencies: all,
      typescript: 'typescript' in all || files.includes('tsconfig.json'),
      install: manager === 'npm' ? 'npm install' : `${manager} add`,
    };
  }
  return undefined;
}

/** Only the avatar, in the project that is already here. */
async function addTo(project: Project, folder: string, code: { avatar: string; drawing: string }, names: Names) {
  const { tag, component } = names;
  const [extension, imported] = project.typescript ? ['ts', './drawing'] : ['js', './drawing.js'];
  // the component needs React 19
  const react = project.dependencies.react;
  const hasReact = react !== undefined && Number(/\d+/.exec(react)?.[0] ?? 19) >= 19;
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, `avatar.${extension}`), code.avatar.replace('./drawing.ts', imported));
  await writeFile(join(folder, `drawing.${extension}`), code.drawing);
  if (hasReact) {
    const avatar = project.typescript ? './avatar' : './avatar.js';
    await writeFile(
      join(folder, `index.${extension}x`),
      `'use client';
import { createAvatarComponent } from '@barymont/pet-engine/react';

export const ${component} = createAvatarComponent(() => import('${avatar}').then((module) => module.${component}));
`,
    );
  }
  const place = relative('.', folder).replaceAll('\\', '/');
  const from = `./${basename(folder)}`;
  const use = hasReact
    ? `import { ${component} } from '${from}';\n  <${component} state="idle" size={160} />`
    : `import '${from}/avatar${project.typescript ? '' : '.js'}';\n  <${tag} state="idle"></${tag}>`;
  const install = '@barymont/pet-engine' in project.dependencies ? '' : `\n  ${project.install} @barymont/pet-engine`;
  console.log(`
Created <${tag}> in ${place}. Now:
${install}
  npx @barymont/pet-engine preview ${place}

And to use it, from a file in ${dirname(place) === '.' ? 'this folder' : dirname(place)}:

  ${use}

Vue, Svelte, Next.js and others: https://github.com/Barymont/barymont-pet-engine/blob/main/docs/frameworks.md`);
}

interface Names {
  tag: string;
  component: string;
}

async function create(name: string, file: string | undefined, standalone: boolean): Promise<void> {
  const slug = basename(name);
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`"${slug}" is not a good name: use lower-case letters, numbers and hyphens, such as my-avatar.`);
  }
  if (RESERVED.includes(slug))
    throw new Error(`"${slug}" is a name that browsers keep for themselves: choose another.`);
  // an element's name needs a hyphen
  const tag = slug.includes('-') ? slug : `${slug}-avatar`;
  const component = slug.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());
  const project = standalone ? undefined : await currentProject();
  // with a name alone, where the project has its components; with a path, there
  const places = project && slug === name ? ['src/components', 'components', 'src'] : [];
  const place = places.map((path) => join(project!.root, path)).find((path) => existsSync(path)) ?? '.';
  const folder = resolve(place, name);
  const svg = file === undefined ? undefined : await readDrawing(file);
  const report = svg === undefined ? undefined : checkDrawing(svg);
  if (report?.problems.length) {
    print(report);
    throw new Error('Fix the drawing first, and then create the avatar.');
  }
  const there = await readdir(folder).catch(() => []);
  if (there.length) throw new Error(`${folder} already exists and is not empty.`);

  const { version } = JSON.parse(await readFile(join(PACKAGE, 'package.json'), 'utf8')) as { version: string };
  const named = (text: string) =>
    text
      .replaceAll('my-avatar', tag)
      .replaceAll('MyAvatar', component)
      .replaceAll('my-project', slug)
      .replaceAll('ENGINE_VERSION', version);
  const template = async (path: string) => named(await readFile(join(PACKAGE, 'template', path), 'utf8'));
  const code = { avatar: await template('avatar.ts'), drawing: await template('drawing.ts') };
  if (svg !== undefined && report) {
    const drawing = svg.replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '').trim();
    code.drawing = `export const drawing = \`${drawing.replace(/[\\`]|\$\{/g, '\\$&')}\`;\n`;
    code.avatar = avatarFrom(report.parts, tag, component);
    print(report);
  }
  if (project) return addTo(project, folder, code, { tag, component });

  await cp(join(PACKAGE, 'template'), folder, { recursive: true });
  // npm does not publish files called .gitignore
  await rename(join(folder, 'gitignore'), join(folder, '.gitignore'));
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    await writeFile(path, named(await readFile(path, 'utf8')));
  }
  await writeFile(join(folder, 'avatar.ts'), code.avatar);
  await writeFile(join(folder, 'drawing.ts'), code.drawing);
  const manager = await packageManager();
  const go = /\s/.test(name) ? JSON.stringify(name) : name;
  console.log(`\nCreated <${tag}> in ${folder}. Now:\n\n  cd ${go}\n  ${manager} install\n  ${manager} run dev`);
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { standalone: { type: 'boolean' }, background: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  });
  const [command, first, second] = positionals;
  if (command === 'create' && first) await create(first, second, values.standalone ?? false);
  else if (command === 'preview' && first) {
    const address = await preview(first, join(PACKAGE, 'dist'), values.background);
    console.log(`${address}\n\nIt changes as you save. Ctrl+C to close it.`);
  } else if (command === 'check' && first) {
    const report = checkDrawing(await readDrawing(first));
    print(report);
    if (report.problems.length) process.exitCode = 1;
  } else {
    console.log(HELP);
    if (command && command !== 'help') process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
