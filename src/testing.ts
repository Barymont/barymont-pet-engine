/* Testing and recording an avatar (@barymont/pet-engine/testing), with @playwright/test. Needs @playwright/test and vite (and,
   for recordAnimations, sharp) in the avatar's devDependencies.

     // playwright.config.ts
     export default avatarTestConfig({ root: 'demo', port: 5198 });
     // test/avatar.spec.mjs
     import { test, catalogTests } from '@barymont/pet-engine/testing';
     catalogTests({ states, expressions, gestures });
     test('…', async ({ open }) => { const page = await open('?capture=state:idle'); … });

   The traps it already solves:
   - The clock is installed and stopped (pauseAt) before goto: with it only installed, real time runs between steps.
   - With the clock stopped the browser does not repaint by itself, and the size and visibility observers do not find
     out: open takes a screenshot after loading. Do the same after hiding or showing an avatar.
   - The Vite server: see serve.ts.
   - Never await a gesture's promise inside evaluate: if it waits for time, it hangs. Write it in window and read later.
   - Math.random goes with a fixed seed, and performance.now follows the stopped clock (see stopTime): every frame is
     the same on every run, so the recordings come out identical and the screenshots can be compared. */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chromium,
  defineConfig,
  expect,
  test as base,
  type Browser,
  type Page,
  type PlaywrightTestConfig,
} from '@playwright/test';
import { startServer, type ServerOptions } from './serve.js';

export { expect };

/** Makes every load of the page's animations the same, before goto:
 *  - Math.random, a seeded generator (mulberry32). A change that adds or removes a call to it changes every number
 *    after it.
 *  - Playwright's clock, installed and stopped at 1000 (pauseAt): it only advances with runFor.
 *  - performance.now from 0 and requestAnimationFrame every 16 ms, both tied to the stopped Date.now: Playwright's own
 *    take their origin from the real time at install, which moves a millisecond or two between runs; the animations
 *    then update on other milliseconds and every frame comes out a little different. */
export async function stopTime(page: Page, seed = 1): Promise<void> {
  await page.addInitScript((initial) => {
    let a = initial;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  // after the clock's own script, to replace its performance.now and requestAnimationFrame
  await page.addInitScript(() => {
    const start = Date.now();
    performance.now = () => Date.now() - start;
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(performance.now()), 16 - (performance.now() % 16));
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
}

export interface OpenOptions {
  reducedMotion?: boolean;
  /** ms to advance after loading, with a screenshot after (default 0) */
  settleMs?: number;
}

export interface AvatarFixtures {
  /** opens a page of the avatar's server with the clock stopped, already painted. When the test ends, it fails if the
   *  page threw any error */
  open: (route?: string, options?: OpenOptions) => Promise<Page>;
}

export const test = base.extend<AvatarFixtures>({
  open: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await stopTime(page);
    await use(async (route = '', { reducedMotion = false, settleMs = 0 } = {}) => {
      if (reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await page.screenshot();
      if (settleMs) {
        await page.clock.runFor(settleMs);
        await page.screenshot();
      }
      return page;
    });
    expect(errors, 'errors on the page').toEqual([]);
  },
});

/** Paints the page until the avatar in the capture box has started and is not paused. With the clock stopped, the avatar
 *  only finds out it is visible when the browser paints, and under load that can take more than one paint: without
 *  this, the clock could advance before the avatar runs and the capture would come out of step. */
export async function untilRunning(page: Page): Promise<void> {
  for (let i = 0; i < 50; i++) {
    await page.screenshot();
    const running = await page.evaluate(() => {
      const avatar = document.querySelector('#capture > *') as (Element & { paused?: boolean }) | null;
      return avatar?.paused === false && document.readyState === 'complete';
    });
    if (running) return;
  }
  throw new Error('the avatar in #capture did not start');
}

/** Throws with the message if the condition is false (for checks inside helpers). */
export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

// Chromium painting the same way every time: otherwise the raster threads change a few antialiasing pixels between runs
const SAME_PAINT = ['--num-raster-threads=1', '--disable-partial-raster', '--disable-gpu-rasterization'];

// serve.ts next to this file: .ts when the engine runs from its sources, .js from dist (not new URL(…, import.meta.url):
// Vite's build takes it for an asset and rewrites it)
const HERE = fileURLToPath(import.meta.url);
const SERVE = join(dirname(HERE), `serve${extname(HERE)}`);

/** The Playwright configuration of an avatar: its pages served by Vite (serve.ts), Chromium, and tests in testDir. */
export function avatarTestConfig(
  options: ServerOptions & {
    testDir?: string;
    /** to run every test in each one, instead of only in Chromium. Screenshots are compared only in Chromium */
    browsers?: readonly ('chromium' | 'firefox' | 'webkit')[];
  },
): PlaywrightTestConfig {
  const { testDir = 'test', browsers, ...server } = options;
  return defineConfig({
    testDir,
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    reporter: process.env.CI ? 'github' : 'list',
    // one screenshot per name, without the platform: they are only made in Playwright's Docker image (fonts, antialiasing)
    snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
    use: {
      baseURL: `http://localhost:${server.port}/`,
      actionTimeout: 15000,
      navigationTimeout: 15000,
      launchOptions: { args: SAME_PAINT },
    },
    projects: browsers?.map((name) => ({
      name,
      use: { browserName: name, launchOptions: name === 'chromium' ? { args: SAME_PAINT } : {} },
      ignoreSnapshots: name !== 'chromium',
    })),
    webServer: {
      command: `node "${SERVE}"`,
      env: { AVATAR_SERVER: JSON.stringify(server) },
      url: `http://localhost:${server.port}/`,
      reuseExistingServer: false,
    },
  });
}

export interface Catalog {
  states: readonly string[];
  expressions: readonly string[];
  gestures: readonly string[];
}

/** A test for each state, expression and gesture of the catalog: in the catalog page's capture mode
 *  (?capture=kind:name), the #capture box looks like its saved screenshot <testDir>/screenshots/<kind>-<name>.png
 *  `snapshotAt` ms after settling (gestures and expressions start at 800 ms: by then they are halfway), and it runs for
 *  `ms` without errors. Call it at the top level of a spec file. After a change on purpose, `--update-snapshots`. */
export function catalogTests(catalog: Catalog, { ms = 5000, snapshotAt = 1000, page: path = '' } = {}): void {
  for (const [kind, names] of [
    ['state', catalog.states],
    ['expression', catalog.expressions],
    ['gesture', catalog.gestures],
  ] as const) {
    for (const name of names) {
      test(`${kind} ${name} runs without errors`, async ({ open }) => {
        const page = await open(`${path}?capture=${kind}:${name}`);
        await untilRunning(page);
        await page.clock.runFor(1000 + snapshotAt);
        await expect(page.locator('#capture')).toHaveScreenshot(`${kind}-${name}.png`);
        await page.clock.runFor(Math.max(0, ms - snapshotAt));
      });
    }
  }
}

export interface ClipOptions extends Catalog, ServerOptions {
  /** the catalog page, from root (default: index.html) */
  page?: string;
  /** only these names (empty: all) */
  only?: readonly string[];
}
interface Clip {
  kind: 'state' | 'expression' | 'gesture';
  name: string;
}

const clipsOf = ({ states, expressions, gestures, only = [] }: ClipOptions): Clip[] =>
  [
    ...states.map((name) => ({ kind: 'state' as const, name })),
    ...expressions.map((name) => ({ kind: 'expression' as const, name })),
    ...gestures.map((name) => ({ kind: 'gesture' as const, name })),
  ].filter(({ name }) => only.length === 0 || only.includes(name));

function throwFirst(errors: readonly string[]): void {
  if (errors.length) throw new Error(errors[0]);
}

/** Opens the capture mode of an animation with the clock stopped, when the avatar has just started. The
 *  errors of the page go to `errors`. */
async function openClip(
  browser: Browser,
  { port, page: path = '' }: ClipOptions,
  { kind, name }: Clip,
  errors: string[],
  { reducedMotion = 'no-preference', scale = 1 }: { reducedMotion?: 'reduce' | 'no-preference'; scale?: number } = {},
): Promise<Page> {
  const page = await browser.newPage({ deviceScaleFactor: scale, reducedMotion });
  await stopTime(page);
  // without a test around, this is the only way to find out
  page.on('pageerror', (error) => errors.push(`${kind} ${name}: ${error.message}`));
  await page.goto(`http://localhost:${port}/${path}?capture=${kind}:${name}`);
  await untilRunning(page).catch((error: unknown) => {
    throwFirst(errors);
    throw error;
  });
  return page;
}

/** Runs it with the page's server and a browser, and closes both also when something fails (a browser that is not
 *  installed), so that the process does not stay open. */
async function withBrowser(options: ClipOptions, run: (browser: Browser) => Promise<void>): Promise<void> {
  const server = await startServer(options);
  try {
    const browser = await chromium.launch({ args: SAME_PAINT });
    try {
      await run(browser);
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

/** A folder's URL, with its slash at the end: without it, what goes inside would go next to it. */
const folderOf = (url: URL) => (url.href.endsWith('/') ? url : new URL(`${url.href}/`));

export interface RecordOptions extends ClipOptions {
  /** where they go: <kind>-<name>.webp */
  outDir: URL;
  /** seconds of each kind of clip (default 3, 1.6 and 4.4) */
  seconds?: { state: number; expression: number; gesture: number };
  fps?: number;
}

/** Records an animated WebP of each state, expression and gesture of the catalog page's capture mode (the #capture box), frame by
 *  frame with the clock stopped. They are not identical byte for byte between recordings. */
export async function recordAnimations(options: RecordOptions): Promise<void> {
  // loaded here so that who does not record does not need it
  const { default: sharp } = await import('sharp');
  const fps = options.fps ?? 15;
  const seconds = options.seconds ?? { state: 3, expression: 1.6, gesture: 4.4 };

  const outDir = folderOf(options.outDir);
  await mkdir(outDir, { recursive: true });

  await withBrowser(options, async (browser) => {
    for (const clip of clipsOf(options)) {
      const { kind, name } = clip;
      const errors: string[] = [];
      const page = await openClip(browser, options, clip, errors);
      await page.clock.runFor(1000);
      await page.waitForSelector('body[data-ready="yes"]');
      const frame = page.locator('#capture');
      const shots: Buffer[] = [];
      for (let i = 0; i < Math.round(seconds[kind] * fps); i++) {
        shots.push(await frame.screenshot());
        await page.clock.runFor(1000 / fps);
      }
      throwFirst(errors);

      const webp = await sharp(shots, { join: { animated: true } })
        .webp({ loop: 0, delay: shots.map(() => Math.round(1000 / fps)), smartSubsample: true })
        .toBuffer();
      await writeFile(new URL(`${kind}-${name}.webp`, outDir), webp);
      console.log(`${kind}-${name}.webp`);
      await page.close();
    }
  });
}

export interface StillOptions extends ClipOptions {
  /** where they go: <state>.svg */
  outDir: URL;
}

/** Saves each state, still, as an SVG image that needs nothing else: to show while the avatar loads, in an email or in a
 *  long list. It is what who asks for reduced motion sees. For avatars made with defineAvatar. */
export async function recordStills(options: StillOptions): Promise<void> {
  const outDir = folderOf(options.outDir);
  await mkdir(outDir, { recursive: true });

  await withBrowser(options, async (browser) => {
    for (const clip of clipsOf({ ...options, expressions: [], gestures: [] })) {
      const errors: string[] = [];
      const page = await openClip(browser, options, clip, errors, { reducedMotion: 'reduce' });
      throwFirst(errors);
      const svg = await page.evaluate(() => {
        const root = document.querySelector('#capture > *')!.shadowRoot!;
        const copy = root.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
        const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        style.textContent = root.adoptedStyleSheets
          .flatMap((sheet) => [...sheet.cssRules])
          .map((rule) => rule.cssText)
          .filter((css) => !css.startsWith(':host'))
          .join('');
        copy.prepend(style);
        return new XMLSerializer().serializeToString(copy);
      });
      await writeFile(new URL(`${clip.name}.svg`, outDir), svg);
      console.log(`${clip.name}.svg`);
      await page.close();
    }
  });
}

export interface ContactSheetOptions extends ClipOptions {
  /** the PNG it writes */
  outFile: string | URL;
  /** ms after the animation starts, one column for each (default: 100, 400, 800, 1300, 2000, 3000) */
  moments?: readonly number[];
  /** what it will have behind (any CSS background), if it is not the page's */
  background?: string;
  /** the width of each picture in px (default: 180, and 320 with `only`, to judge the drawing) */
  size?: number;
  /** as it is drawn for who asks for reduced motion: still, and without gestures */
  reducedMotion?: boolean;
}

/** Draws all the animations in one image: a row for each one and a column for each moment, and the second one again at
 *  48 px. To check them at a glance while making an avatar. */
export async function contactSheet(options: ContactSheetOptions): Promise<void> {
  const moments = options.moments ?? [100, 400, 800, 1300, 2000, 3000];
  const size = options.size ?? (options.only?.length ? 320 : 180);
  await withBrowser(options, async (browser) => {
    const rows: string[] = [];
    for (const clip of clipsOf(options)) {
      const errors: string[] = [];
      const page = await openClip(browser, options, clip, errors, {
        reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference',
        // the picture is 280 px wide
        scale: Math.ceil(size / 280),
      });
      if (options.background) {
        await page.addStyleTag({ content: `#capture { background: ${options.background} !important }` });
      }
      // the capture mode asks for expressions and gestures 800 ms after the avatar starts (see catalog-page.ts)
      if (clip.kind !== 'state') await page.clock.runFor(800);
      const shots: string[] = [];
      let now = 0;
      for (const moment of moments) {
        await page.clock.runFor(moment - now);
        now = moment;
        const png = await page.locator('#capture').screenshot();
        shots.push(`data:image/png;base64,${png.toString('base64')}`);
      }
      throwFirst(errors);
      const cells = shots.map((src) => `<td><img src="${src}"></td>`).join('');
      const small = `<td><img class="small" src="${shots[1] ?? shots[0]}"></td>`;
      rows.push(`<tr><th>${clip.kind}<br>${clip.name}</th>${cells}${small}</tr>`);
      await page.close();
    }
    const sheet = await browser.newPage();
    await sheet.setContent(`<style>
        table { border-spacing: 4px; font: 14px sans-serif; background: #ccc }
        img { display: block; width: ${size}px }
        .small { width: 58px; margin: auto }
      </style>
      <table><tr><th></th>${moments.map((ms) => `<th>${ms} ms</th>`).join('')}<th>48 px</th></tr>${rows.join('')}</table>`);
    await sheet
      .locator('table')
      .screenshot({ path: options.outFile instanceof URL ? fileURLToPath(options.outFile) : options.outFile });
  });
}
