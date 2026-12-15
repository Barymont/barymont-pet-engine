#!/usr/bin/env node
/* npx @barymont/pet-engine create <name> [drawing.svg]: a project with an avatar that already works, or with your drawing.
   npx @barymont/pet-engine check <drawing>: what will get in the way of animating it. */
import { cp, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkDrawing, type DrawingReport } from './check-drawing.js';

const HELP = `Usage:
  pet-engine create <name> [drawing.svg]   a new avatar, with your drawing if you have one
  pet-engine check <drawing>               is this drawing ready to be animated? An .svg, or the .ts or .js
                                           that exports it`;
const PACKAGE = fileURLToPath(import.meta.url).replace(/(dist|src)[\\/][^\\/]+$/, '');

/** The SVG of a file, or the one exported by a module, such as drawing.ts. */
async function readDrawing(file: string): Promise<string> {
  if (!/\.[mc]?[jt]s$/.test(file)) return readFile(file, 'utf8');
  const module = (await import(pathToFileURL(resolve(file)).href)) as Record<string, unknown>;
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

async function create(name: string, file?: string): Promise<void> {
  const slug = basename(name);
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`"${slug}" is not a good name: use lower-case letters, numbers and hyphens, such as my-avatar.`);
  }
  // an element's name needs a hyphen
  const tag = slug.includes('-') ? slug : `${slug}-avatar`;
  const component = slug.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());
  const folder = resolve(name);
  const svg = file === undefined ? undefined : await readDrawing(file);
  const report = svg === undefined ? undefined : checkDrawing(svg);
  if (report?.problems.length) {
    print(report);
    throw new Error('Fix the drawing first, and then create the avatar.');
  }
  const there = await readdir(folder).catch(() => []);
  if (there.length) throw new Error(`${folder} already exists and is not empty.`);

  await mkdir(folder, { recursive: true });
  await cp(join(PACKAGE, 'template'), folder, { recursive: true });
  // npm does not publish files called .gitignore
  await rename(join(folder, 'gitignore'), join(folder, '.gitignore'));
  const { version } = JSON.parse(await readFile(join(PACKAGE, 'package.json'), 'utf8')) as { version: string };
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const text = await readFile(path, 'utf8');
    await writeFile(
      path,
      text
        .replaceAll('my-avatar', tag)
        .replaceAll('MyAvatar', component)
        .replaceAll('my-project', slug)
        .replaceAll('ENGINE_VERSION', version),
    );
  }
  if (svg !== undefined && report) {
    const drawing = svg.replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '').trim();
    await writeFile(
      join(folder, 'drawing.ts'),
      `export const drawing = \`${drawing.replace(/[\\`]|\$\{/g, '\\$&')}\`;\n`,
    );
    await writeFile(join(folder, 'avatar.ts'), avatarFrom(report.parts, tag, component));
    print(report);
  }
  console.log(`\nCreated <${tag}> in ${folder}. Now:\n\n  cd ${name}\n  npm install\n  npm run dev`);
}

const [command, first, second] = process.argv.slice(2);
try {
  if (command === 'create' && first) await create(first, second);
  else if (command === 'check' && first) {
    const report = checkDrawing(await readDrawing(first));
    print(report);
    if (report.problems.length) process.exitCode = 1;
  } else {
    console.log(HELP);
    if (command && command !== 'help' && command !== '--help') process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
