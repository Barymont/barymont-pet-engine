/* The engine with the test avatar (fixture.ts), in Chromium with the clock stopped (see src/testing.ts). Never await a
   gesture promise inside evaluate: with the clock stopped it would hang; the result is written in window and read later. */
import { tmpdir } from 'node:os';
import { access, readFile, unlink } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { assert, catalogTests, contactSheet, expect, recordAnimations, test } from '../src/testing.ts';

const CATALOG = {
  states: ['idle', 'listening', 'sleeping', 'busy', 'happy'],
  expressions: ['smile'],
  gestures: ['wave', 'ping'],
};

// an avatar in #stage with these attributes (and a textarea#box before it, if asked)
async function make(page, attributes = {}, { tag = 'test-avatar', box = false, hidden = false } = {}) {
  await page.evaluate(
    ([tag, attributes, box, hidden]) => {
      const stage = document.getElementById('stage');
      stage.style.display = hidden ? 'none' : '';
      if (box) document.body.append(Object.assign(document.createElement('textarea'), { id: 'box' }));
      const avatar = document.createElement(tag);
      avatar.id = 'avatar';
      for (const [name, value] of Object.entries(attributes)) avatar.setAttribute(name, value);
      stage.append(avatar);
    },
    [tag, attributes, box, hidden],
  );
  await page.screenshot();
}
const avatar = (page, expression) =>
  page.evaluate(`(() => { const avatar = document.getElementById('avatar'); return ${expression}; })()`);
const current = (page) => avatar(page, 'avatar.current');
const log = (page) => page.evaluate(() => window.log.slice());
const count = async (page, entry) => (await log(page)).filter((e) => e === entry).length;
const hasPart = (page, id) => avatar(page, `Boolean(avatar.shadowRoot.getElementById('${id}'))`);
const gesture = (page, name) =>
  avatar(
    page,
    `(window.results ??= [], avatar.gesture('${name}').then((r) => window.results.push(['${name}', r])), true)`,
  );
const results = (page) => page.evaluate(() => window.results ?? []);
const stage = (page, display) =>
  page.evaluate((display) => {
    document.getElementById('stage').style.display = display;
  }, display);
const type = (page, text) =>
  page.evaluate((text) => {
    const box = document.getElementById('box');
    box.value = text;
    box.dispatchEvent(new Event('input'));
  }, text);
const activity = (page) => page.evaluate(() => window.dispatchEvent(new Event('pointerdown')));

/* ---------- element ---------- */
test('starts in the state of the attribute, or in initialState', async ({ open }) => {
  const page = await open();
  await make(page, { state: 'listening' });
  assert((await log(page)).includes('create:listening:'), `log: ${await log(page)}`);
  assert((await current(page)) === 'listening', `is ${await current(page)}`);
  await page.evaluate(() => document.getElementById('avatar').remove());
  await make(page);
  assert((await current(page)) === 'idle', `without attribute: ${await current(page)}`);
});

test('the state attribute, state() and the property go together, and so does the event', async ({ open }) => {
  const page = await open();
  await make(page);
  await avatar(
    page,
    "(window.events = [], avatar.addEventListener('test-state', (e) => window.events.push(e.detail)), true)",
  );
  await avatar(page, "avatar.setAttribute('state', 'busy')");
  assert((await current(page)) === 'busy', `attribute: ${await current(page)}`);
  await avatar(page, "avatar.state('busy')");
  assert((await count(page, 'state:busy')) === 2, 'state() did not repeat the state it was already in');
  await avatar(page, "avatar.setAttribute('state', 'busy')");
  assert((await count(page, 'state:busy')) === 2, 'the attribute repeated the state it was already in');
  await avatar(page, "(avatar.state = 'listening', true)");
  assert(
    (await avatar(page, "avatar.getAttribute('state')")) === 'listening',
    'assigning the property did not change the attribute',
  );
  await avatar(page, "(avatar.shadowRoot.getElementById('body').dispatchEvent(new MouseEvent('click')), true)");
  assert(
    (await avatar(page, "avatar.getAttribute('state')")) === 'happy',
    'a change the avatar makes by itself did not reach the attribute',
  );
  const events = await page.evaluate(() => window.events);
  assert(JSON.stringify(events) === '["busy","busy","listening","happy"]', `events: ${JSON.stringify(events)}`);
});

test('waits until it has size, and then applies what was asked before', async ({ open }) => {
  const page = await open();
  await make(page, {}, { hidden: true, box: true });
  await avatar(page, "(avatar.listen(document.getElementById('box')), avatar.pause(), true)");
  assert((await log(page)).length === 0, `started without size: ${await log(page)}`);
  await stage(page, '');
  await page.screenshot();
  await page.clock.runFor(100);
  const entries = await log(page);
  assert(
    entries[0] === 'create:idle:' && entries.includes('watch:box') && entries.includes('pause'),
    `log: ${entries}`,
  );
  assert((await avatar(page, 'avatar.paused')) === true, 'the pause asked before did not apply');
});

test('pauses when not visible and resumes when visible again; a manual pause wins', async ({ open }) => {
  const page = await open();
  await make(page);
  await stage(page, 'none');
  await page.screenshot();
  assert((await avatar(page, 'avatar.paused')) === true, 'did not pause when hidden');
  await stage(page, '');
  await page.screenshot();
  assert((await avatar(page, 'avatar.paused')) === false, 'did not resume when visible');
  await avatar(page, 'avatar.pause()');
  await stage(page, 'none');
  await page.screenshot();
  await stage(page, '');
  await page.screenshot();
  assert((await avatar(page, 'avatar.paused')) === true, 'becoming visible undid the manual pause');
  await avatar(page, 'avatar.resume()');
  assert((await avatar(page, 'avatar.paused')) === false, 'resume() did not resume');
});

test('removed from the page: destroys, stops listening and does not fall asleep', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '1000' }, { box: true });
  await avatar(page, "avatar.listen(document.getElementById('box'))");
  await page.evaluate(() => document.getElementById('avatar').remove());
  assert((await log(page)).includes('destroy'), 'did not destroy the renderer');
  await type(page, 'h');
  await page.clock.runFor(2000);
  const entries = await log(page);
  assert(!entries.includes('state:listening') && !entries.includes('state:sleeping'), `still acting: ${entries}`);
});

test('state() before it starts is kept, and removing the attribute leaves it where it is', async ({ open }) => {
  const page = await open();
  await make(page, {}, { hidden: true });
  await avatar(page, "avatar.state('busy')");
  await stage(page, '');
  await page.screenshot();
  assert((await current(page)) === 'busy', `is ${await current(page)}`);
  await avatar(page, "avatar.removeAttribute('state')");
  assert((await current(page)) === 'busy', `after removing the attribute: ${await current(page)}`);
});

test('unlisten: typing in that box no longer makes it listen', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '0' }, { box: true });
  await avatar(
    page,
    "(avatar.listen(document.getElementById('box')), avatar.unlisten(document.getElementById('box')))",
  );
  await type(page, 'h');
  assert((await current(page)) === 'idle', `is ${await current(page)}`);
  await avatar(page, "avatar.listen(document.getElementById('box'))");
  await type(page, 'hi');
  assert((await current(page)) === 'listening', `listening again: ${await current(page)}`);
});

test('a click while asleep wakes it (states.wake), without the renderer reacting to it', async ({ open }) => {
  const page = await open();
  await make(page, { state: 'sleeping', 'sleep-after': '0' });
  await avatar(
    page,
    "(avatar.shadowRoot.getElementById('body').dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })), true)",
  );
  assert((await current(page)) === 'idle', `after the click: ${await current(page)}`);
  await avatar(
    page,
    "(avatar.shadowRoot.getElementById('body').dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })), true)",
  );
  assert((await current(page)) === 'happy', `awake, the click is the renderer's: ${await current(page)}`);
  await page.evaluate(() => document.getElementById('avatar').remove());
  await make(page, { state: 'sleeping', 'sleep-after': '0' }, { tag: 'insomniac-avatar' });
  await avatar(page, '(avatar.click(), true)');
  assert((await current(page)) === 'sleeping', `without wake: ${await current(page)}`);
});

test('decorative for screen readers by default; with aria-label, an image with that name', async ({ open }) => {
  const page = await open();
  await make(page);
  const a11y = () => avatar(page, "[avatar.getAttribute('aria-hidden'), avatar.getAttribute('role')].join()");
  assert((await a11y()) === 'true,', `by default: ${await a11y()}`);
  await avatar(page, "avatar.setAttribute('aria-label', 'Test')");
  assert((await a11y()) === ',img', `with aria-label: ${await a11y()}`);
  await avatar(page, "avatar.removeAttribute('aria-label')");
  assert((await a11y()) === 'true,', `without it again: ${await a11y()}`);
  await page.evaluate(() => document.getElementById('avatar').remove());
  await make(page, { 'aria-hidden': 'false', role: 'presentation' });
  assert((await a11y()) === 'false,presentation', `what the page puts is touched: ${await a11y()}`);
});

/* ---------- gestures ---------- */
test('gestures go in a queue', async ({ open }) => {
  const page = await open();
  await make(page);
  await gesture(page, 'wave');
  await gesture(page, 'ping');
  await page.clock.runFor(500);
  assert((await hasPart(page, 'wave')) && !(await hasPart(page, 'ping')), 'the second did not wait for the first');
  await page.clock.runFor(800);
  assert(
    !(await hasPart(page, 'wave')) && (await hasPart(page, 'ping')),
    'the second did not start when the first ended',
  );
  await page.clock.runFor(1000);
  assert(
    JSON.stringify(await results(page)) === '[["wave",true],["ping",true]]',
    `results: ${JSON.stringify(await results(page))}`,
  );
});

test('a gesture that needs calm waits for it up to 4 s', async ({ open }) => {
  const page = await open();
  await make(page, { state: 'busy' });
  await gesture(page, 'wave');
  await page.clock.runFor(3000);
  assert(!(await hasPart(page, 'wave')), 'did not wait for calm');
  await avatar(page, "avatar.setAttribute('state', 'idle')");
  await page.clock.runFor(100);
  assert(await hasPart(page, 'wave'), 'did not start when calm came');
  await page.clock.runFor(1000);
  assert(JSON.stringify(await results(page)) === '[["wave",true]]', `results: ${JSON.stringify(await results(page))}`);
});

test('without calm in 4 s, it is not done and answers false', async ({ open }) => {
  const page = await open();
  await make(page, { state: 'busy' });
  await gesture(page, 'wave');
  await page.clock.runFor(4500);
  assert(!(await hasPart(page, 'wave')), 'it was done without calm');
  assert(JSON.stringify(await results(page)) === '[["wave",false]]', `results: ${JSON.stringify(await results(page))}`);
});

test('a state change cuts the gesture that needs calm, and not the other one', async ({ open }) => {
  const page = await open();
  await make(page);
  await gesture(page, 'wave');
  await page.clock.runFor(300);
  await avatar(page, "avatar.setAttribute('state', 'busy')");
  assert(!(await hasPart(page, 'wave')), 'the cut gesture left its drawing');
  await gesture(page, 'ping');
  await page.clock.runFor(300);
  await avatar(page, "avatar.setAttribute('state', 'happy')");
  assert(await hasPart(page, 'ping'), 'cut the gesture that does not need calm');
  await page.clock.runFor(1000);
  assert(
    JSON.stringify(await results(page)) === '[["wave",false],["ping",true]]',
    `results: ${JSON.stringify(await results(page))}`,
  );
});

test('an unknown gesture answers false', async ({ open }) => {
  const page = await open();
  await make(page);
  await gesture(page, 'nope');
  await page.clock.runFor(100);
  assert(JSON.stringify(await results(page)) === '[["nope",false]]', `results: ${JSON.stringify(await results(page))}`);
});

test('with reduced motion gestures are not done', async ({ open }) => {
  const page = await open('', { reducedMotion: true });
  await make(page);
  await gesture(page, 'ping');
  await page.clock.runFor(100);
  assert(!(await hasPart(page, 'ping')), 'it was done');
  assert(JSON.stringify(await results(page)) === '[["ping",false]]', `results: ${JSON.stringify(await results(page))}`);
});

/* ---------- sleep ---------- */
test('falls asleep after sleep-after, and activity puts it off', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '5000' });
  await page.clock.runFor(4000);
  await activity(page);
  await page.clock.runFor(4500);
  assert((await current(page)) === 'idle', `fell asleep despite the activity: ${await current(page)}`);
  await page.clock.runFor(1000);
  assert((await current(page)) === 'sleeping', `did not fall asleep: ${await current(page)}`);
});

test('busy and paused do not count, and counting starts again after', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '5000' });
  await avatar(page, 'avatar.busy(true)');
  await page.clock.runFor(6000);
  await avatar(page, 'avatar.busy(false)');
  await page.clock.runFor(4500);
  assert((await current(page)) === 'idle', `asleep after being busy: ${await current(page)}`);
  await avatar(page, 'avatar.pause()');
  await page.clock.runFor(6000);
  await avatar(page, 'avatar.resume()');
  await page.clock.runFor(4500);
  assert((await current(page)) === 'idle', `asleep after the pause: ${await current(page)}`);
  await page.clock.runFor(1000);
  assert((await current(page)) === 'sleeping', `did not fall asleep: ${await current(page)}`);
});

test('never asleep with sleep-after="0" or without a sleeping state; 20 s by default', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '0' });
  await page.clock.runFor(25000);
  assert((await current(page)) === 'idle', `sleep-after 0: ${await current(page)}`);
  await page.evaluate(() => document.getElementById('avatar').remove());
  await make(page, {}, { tag: 'insomniac-avatar' });
  await page.clock.runFor(25000);
  assert((await current(page)) === 'idle', `without sleeping: ${await current(page)}`);
  await page.evaluate(() => document.getElementById('avatar').remove());
  await make(page);
  await page.clock.runFor(19500);
  assert((await current(page)) === 'idle', `asleep before 20 s: ${await current(page)}`);
  await page.clock.runFor(1000);
  assert((await current(page)) === 'sleeping', `not asleep at 20 s: ${await current(page)}`);
});

test('the renderer knows when the last activity was', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '0' });
  const start = await page.evaluate(() => window.lastActivity());
  await page.clock.runFor(2000);
  assert((await page.evaluate(() => window.lastActivity())) === start, 'it changed without activity');
  await activity(page);
  const after = await page.evaluate(() => window.lastActivity());
  assert(after - start >= 1900, `it moved ${after - start} ms instead of ~2000`);
});

/* ---------- text boxes ---------- */
test('typing in a box from listen(): listening and keystrokes; emptying it, idle', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '0' }, { box: true });
  await avatar(page, "avatar.listen(document.getElementById('box'))");
  assert((await log(page)).includes('watch:box'), 'did not tell the renderer which box to look at');
  await type(page, 'h');
  assert((await current(page)) === 'listening', `typing: ${await current(page)}`);
  await type(page, 'ho');
  assert((await count(page, 'keystroke')) === 1, 'the second keystroke did not reach the renderer');
  assert((await count(page, 'state:listening')) === 1, 'started listening again');
  await type(page, '  ');
  assert((await current(page)) === 'idle', `emptied: ${await current(page)}`);
});

test('does not listen busy, paused or asleep', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '5000' }, { box: true });
  await avatar(page, "avatar.listen(document.getElementById('box'))");
  await avatar(page, 'avatar.busy(true)');
  await type(page, 'h');
  assert((await current(page)) === 'idle', `busy: ${await current(page)}`);
  await avatar(page, '(avatar.busy(false), avatar.pause())');
  await type(page, 'ho');
  assert((await current(page)) === 'idle', `paused: ${await current(page)}`);
  await avatar(page, 'avatar.resume()');
  await type(page, '');
  await page.clock.runFor(5500);
  await type(page, 'h');
  assert((await current(page)) === 'sleeping', `asleep: ${await current(page)}`);
});

test('the input attribute: looks at its box from the start and listens to it', async ({ open }) => {
  const page = await open();
  await make(page, { 'sleep-after': '0', input: '#box' }, { box: true });
  assert((await log(page))[0] === 'create:idle:box', `log: ${await log(page)}`);
  await type(page, 'h');
  assert((await current(page)) === 'listening', `typing: ${await current(page)}`);
});

/* ---------- React ---------- */
test('React mounts the avatar with its state, size and sleep-after, and follows the state prop', async ({ open }) => {
  const page = await open('react.html');
  await page.clock.runFor(500);
  await page.waitForSelector('test-avatar', { state: 'attached' }); // its import() takes real time
  await page.screenshot();
  const element = await page.evaluate(() => {
    const avatar = document.querySelector('test-avatar');
    return (
      avatar && {
        state: avatar.getAttribute('state'),
        sleepAfter: avatar.getAttribute('sleep-after'),
        width: avatar.style.width,
      }
    );
  });
  assert(
    JSON.stringify(element) === '{"state":"idle","sleepAfter":"0","width":"120px"}',
    `element: ${JSON.stringify(element)}`,
  );
  await page.evaluate(() => window.setAvatarState('busy'));
  // React paints in real time, not with the stopped clock
  await expect.poll(() => page.evaluate(() => document.querySelector('test-avatar').current)).toBe('busy');
});

test('React: a new size or sleepAfter changes the same avatar, without making another', async ({ open }) => {
  const page = await open('react.html');
  await page.clock.runFor(500);
  await page.waitForSelector('test-avatar', { state: 'attached' });
  await page.evaluate(() => {
    window.first = document.querySelector('test-avatar');
    window.setSize(200);
    window.setSleepAfter(5000);
  });
  const now = () =>
    page.evaluate(() => {
      const avatar = document.querySelector('test-avatar');
      return {
        same: avatar === window.first,
        width: avatar.style.width,
        sleepAfter: avatar.getAttribute('sleep-after'),
      };
    });
  // React paints in real time, not with the stopped clock
  await expect.poll(now).toEqual({ same: true, width: '200px', sleepAfter: '5000' });
});

test('React: if the engine does not load, every gesture answers false', async ({ open }) => {
  const page = await open('react.html?fail-load');
  await page.evaluate(() => {
    window.answers = [];
    void window.avatar.gesture('wave').then((answer) => window.answers.push(answer));
  });
  await page.clock.runFor(500);
  await expect.poll(() => page.evaluate(() => window.answers)).toEqual([false]);
  await page.evaluate(() => void window.avatar.gesture('ping').then((answer) => window.answers.push(answer)));
  await expect.poll(() => page.evaluate(() => window.answers)).toEqual([false, false]);
});

test('React: gestures and expressions from the ref', async ({ open }) => {
  const page = await open('react.html');
  await page.clock.runFor(500);
  await page.waitForSelector('test-avatar', { state: 'attached' });
  await page.screenshot();
  await page.evaluate(() => {
    window.avatar.gesture('wave').then((r) => {
      window.result = r;
    });
    window.avatar.expression('smile');
  });
  await page.clock.runFor(1500);
  assert((await page.evaluate(() => window.result)) === true, 'the gesture did not finish');
  assert((await log(page)).includes('expression:smile'), 'the expression did not arrive');
});

test('React performs a gesture requested before the engine loads', async ({ open }) => {
  const page = await open('react.html?gesture-on-open');
  await page.clock.runFor(500);
  await page.waitForSelector('test-avatar', { state: 'attached' });
  await page.screenshot();
  await page.clock.runFor(1500);
  assert((await page.evaluate(() => window.result)) === true, `result: ${await page.evaluate(() => window.result)}`);
});

test('React unmounted before loading: the pending gesture answers false', async ({ open }) => {
  const page = await open('react.html?slow-load');
  await page.evaluate(() => {
    window.avatar.gesture('wave').then((r) => {
      window.result = r;
    });
    window.unmount();
  });
  await page.clock.runFor(1500);
  assert((await page.evaluate(() => window.result)) === false, `result: ${await page.evaluate(() => window.result)}`);
  assert(
    await page.evaluate(() => document.querySelector('test-avatar') === null),
    'mounted the avatar after unmounting',
  );
});

test('React: decorative without label; with label, the avatar and the still pose have that name', async ({ open }) => {
  const page = await open('react.html?slow-load&label=Test');
  const still = await page.evaluate(() => {
    const img = document.querySelector('img');
    return [img.alt, img.getAttribute('role'), img.parentElement.getAttribute('aria-hidden')].join();
  });
  assert(still === 'Test,img,', `still pose: ${still}`);
  await page.clock.runFor(1500);
  await page.waitForSelector('test-avatar', { state: 'attached' }); // its module loads in real time
  const element = await page.evaluate(() => {
    const avatar = document.querySelector('test-avatar');
    return [avatar.getAttribute('aria-label'), avatar.getAttribute('role'), avatar.getAttribute('aria-hidden')].join();
  });
  assert(element === 'Test,img,', `avatar: ${element}`);
});

test('React: without label, decorative', async ({ open }) => {
  const page = await open('react.html');
  assert(
    (await page.evaluate(() => document.querySelector('#root > span').getAttribute('aria-hidden'))) === 'true',
    'not decorative without label',
  );
});

test('React with reduced motion: still pose, no engine, and the gesture answers false', async ({ open }) => {
  const page = await open('react.html', { reducedMotion: true });
  await page.evaluate(() => {
    window.avatar.gesture('wave').then((r) => {
      window.result = r;
    });
  });
  await page.clock.runFor(500);
  assert((await page.evaluate(() => window.result)) === false, 'the gesture did not answer false');
  assert(
    await page.evaluate(() => window.log === undefined && document.querySelector('test-avatar') === null),
    'loaded the engine',
  );
  assert(
    await page.evaluate(() => document.querySelector('img[src="/still.svg"]') !== null),
    'does not show the still pose',
  );
});
/* ---------- tools for avatars ---------- */
catalogTests(CATALOG, { page: 'catalog.html', ms: 2000 });

test('the catalog page: a button for each animation, and the box listens', async ({ open }) => {
  const page = await open('catalog.html');
  assert((await page.locator('main button').count()) === 8, `buttons: ${await page.locator('main button').count()}`);
  await page.getByRole('button', { name: 'busy' }).click();
  assert(
    (await page.evaluate(() => document.getElementById('avatar').current)) === 'busy',
    'the state button did not change it',
  );
  assert(
    (await page.getByRole('button', { name: 'busy' }).getAttribute('aria-pressed')) === 'true',
    'the button is not pressed',
  );
  await page.getByRole('button', { name: 'idle' }).click();
  await page.locator('#textBox').fill('h');
  assert(
    (await page.evaluate(() => document.getElementById('avatar').current)) === 'listening',
    'the box does not listen',
  );
});

test('capture mode: only one avatar, in calm, and the gesture after 800 ms', async ({ open }) => {
  const page = await open('catalog.html?capture=gesture:wave');
  const shape = await page.evaluate(() =>
    [
      document.querySelectorAll('test-avatar').length,
      document.querySelector('main') === null,
      document.querySelector('#capture test-avatar').getAttribute('sleep-after'),
    ].join(),
  );
  assert(shape === '1,true,0', `page: ${shape}`);
  await page.clock.runFor(700);
  assert((await page.evaluate(() => document.body.dataset.ready)) === undefined, 'did not wait 800 ms');
  await page.clock.runFor(200);
  assert((await page.evaluate(() => document.body.dataset.ready)) === 'yes', 'not ready');
  assert(
    await page.evaluate(() =>
      Boolean(document.querySelector('#capture test-avatar').shadowRoot.getElementById('wave')),
    ),
    'did not do the gesture',
  );
});

test('recordAnimations records a WebP from the capture mode', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'it opens its own Chromium');
  // without the slash at the end, as people write it
  const outDir = pathToFileURL(`${tmpdir()}/pet-engine-record-${process.pid}`);
  await recordAnimations({
    ...CATALOG,
    root: 'test',
    page: 'catalog.html',
    port: 5196,
    outDir,
    only: ['ping'],
    seconds: { state: 1, expression: 1, gesture: 1 }, // the square goes away halfway
  });
  const { pages, loop, format } = await sharp(await readFile(new URL(`${outDir.href}/gesture-ping.webp`))).metadata();
  expect({ format, loop, moves: pages > 1 }).toEqual({ format: 'webp', loop: 0, moves: true });
});

test('the background of the catalog page is behind the avatar in both modes', async ({ open }) => {
  const behind = (page, selector) =>
    page.evaluate((s) => getComputedStyle(document.querySelector(s)).backgroundColor, selector);
  expect(await behind(await open('catalog.html?background=navy'), '.stage')).toBe('rgb(0, 0, 128)');
  expect(await behind(await open('catalog.html?background=navy&capture=state:idle'), '#capture')).toBe(
    'rgb(0, 0, 128)',
  );
});

test('contactSheet fails with the error of the page, and draws nothing', async ({ browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'it opens its own Chromium');
  const outFile = testInfo.outputPath('sheet.png');
  const options = { ...CATALOG, root: 'test', port: 5194, page: 'catalog.html', outFile, moments: [100] };
  await contactSheet({ ...options, only: ['idle'] });
  await unlink(outFile);
  await expect(contactSheet({ ...options, page: 'broken.html' })).rejects.toThrow(
    'state idle: broken-avatar: "#glow" (part "light") matches a <linearGradient>',
  );
  await expect(access(outFile)).rejects.toThrow();
});

test('React with reduced motion and no still pose: the avatar, and it follows the setting', async ({ open }) => {
  const page = await open('react.html?no-still', { reducedMotion: true });
  await page.waitForSelector('test-avatar', { state: 'attached' });
  const withPose = await open('react.html', { reducedMotion: true });
  await expect(withPose.locator('img')).toHaveCount(1);
  await withPose.emulateMedia({ reducedMotion: 'no-preference' });
  await withPose.waitForSelector('test-avatar', { state: 'attached' });
  await expect(withPose.locator('img')).toHaveCount(0);
  await withPose.emulateMedia({ reducedMotion: 'reduce' });
  await expect(withPose.locator('img')).toHaveCount(1);
  await expect(withPose.locator('test-avatar')).toHaveCount(0);
});

test('Math.random has a seed: the same numbers on every load', async ({ open }) => {
  const page = await open();
  const numbers = () => page.evaluate(() => [Math.random(), Math.random(), Math.random()]);
  const first = await numbers();
  await page.reload();
  const again = await numbers();
  assert(JSON.stringify(first) === JSON.stringify(again), `${first.join()} / ${again.join()}`);
  assert(new Set(first).size === 3 && first.every((n) => n >= 0 && n < 1), `not random: ${first.join()}`);
});
