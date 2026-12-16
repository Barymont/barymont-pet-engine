/* defineAvatar: what it draws for each pose. The avatar, with round numbers, is in avatar.ts. */
import { expect, test as base } from '../src/testing.ts';

const test = base.extend({
  /** the page with the avatar, and `part`: how a part is now (its movement, its turn, its size and its opacity) */
  avatar: async ({ open }, use) => {
    const page = await open('avatar.html');
    const part = (selector) =>
      page.evaluate((s) => {
        const element = document.querySelector('box-avatar').shadowRoot.querySelector(s);
        const numbers = (element.getAttribute('transform') ?? '').match(/-?[\d.]+(e-?\d+)?/g)?.map(Number) ?? [];
        const own = s === '#hat' ? numbers.splice(0, 1)[0] : undefined;
        const [tx, ty, turn, sx, sy, ox, oy] = numbers;
        const round = (n) => Math.round(n * 10) / 10 + 0;
        return {
          x: round(tx + ox),
          y: round(ty + oy),
          turn: round(turn),
          sx: round(sx),
          sy: round(sy),
          own,
          opacity: element.getAttribute('opacity'),
        };
      }, selector);
    const run = (ms) => page.clock.runFor(ms);
    const call = (method, ...args) =>
      page.evaluate(([m, a]) => void document.querySelector('box-avatar')[m](...a), [method, args]);
    const state = () => page.evaluate(() => document.querySelector('box-avatar').current);
    const gesture = (name) =>
      page.evaluate((n) => {
        window.ended = 'no';
        void document
          .querySelector('box-avatar')
          .gesture(n)
          .then((completed) => (window.ended = completed));
      }, name);
    const ended = () => page.evaluate(() => window.ended);
    await use({ page, part, run, call, state, gesture, ended });
  },
});

test('goes to the pose of the state little by little, with its variables, and comes back', async ({ avatar }) => {
  const hue = () =>
    avatar.page.evaluate(() =>
      document.querySelector('box-avatar').shadowRoot.querySelector('svg').style.getPropertyValue('--hue'),
    );
  expect(await avatar.part('#body')).toMatchObject({ x: 0, y: 0, sx: 1, opacity: '1' });
  expect(await hue()).toBe('100');
  await avatar.call('state', 'working');
  await avatar.run(170);
  const { x } = await avatar.part('#body');
  expect(x).toBeGreaterThan(5);
  expect(x).toBeLessThan(35);
  await avatar.run(400);
  expect(await avatar.part('#body')).toMatchObject({ x: 40, opacity: '0.5' });
  expect(await hue()).toBe('200');
  await avatar.call('state', 'idle');
  await avatar.run(500);
  expect(await avatar.part('#body')).toMatchObject({ x: 0, opacity: '1' });
});

test('values that change with time, and parts that keep turning', async ({ avatar }) => {
  await avatar.call('state', 'moving');
  await avatar.run(5000);
  expect((await avatar.part('#body')).x).toBeCloseTo(50, 0);
  await avatar.call('state', 'turning');
  await avatar.run(1000);
  const before = (await avatar.part('#hat')).turn;
  await avatar.run(1000);
  expect((await avatar.part('#hat')).turn - before).toBeGreaterThan(85);
  expect((await avatar.part('#hat')).own).toBe(10);
});

test('an expression goes on top of the state for a moment', async ({ avatar }) => {
  await avatar.call('state', 'working');
  await avatar.call('expression', 'surprised', 1000);
  await avatar.run(900);
  expect(await avatar.part('.eye')).toMatchObject({ sx: 2, sy: 2 });
  expect((await avatar.part('#body')).x).toBe(40);
  await avatar.run(600);
  expect(await avatar.part('.eye')).toMatchObject({ sx: 1, sy: 1 });
});

test('a state that lasts goes back to idle by itself', async ({ avatar }) => {
  await avatar.call('state', 'done');
  await avatar.run(900);
  expect(await avatar.state()).toBe('done');
  await avatar.run(200);
  expect(await avatar.state()).toBe('idle');
});

test('a gesture goes through its steps, keeps what they do not mention and finishes', async ({ avatar }) => {
  await avatar.gesture('nod');
  await avatar.run(300);
  expect(await avatar.part('#body')).toMatchObject({ turn: 20 });
  expect((await avatar.part('#body')).x).toBeGreaterThan(0);
  expect(await avatar.ended()).toBe('no');
  await avatar.run(400);
  expect(await avatar.ended()).toBe(true);
  expect(await avatar.part('#body')).toMatchObject({ x: 0, turn: 0 });
});

test('a state change cuts a gesture and leaves no trace of it', async ({ avatar }) => {
  await avatar.gesture('nod');
  await avatar.run(300);
  await avatar.call('state', 'listening');
  await avatar.run(500);
  expect(await avatar.ended()).toBe(false);
  expect(await avatar.part('#body')).toMatchObject({ x: 0, y: 10, turn: 0 });
});

test('a gesture with anytime is performed while working, and changing state does not cut it', async ({ avatar }) => {
  await avatar.call('state', 'working');
  await avatar.run(500);
  await avatar.gesture('hop');
  await avatar.run(200);
  expect((await avatar.part('#body')).y).toBeLessThan(-2);
  await avatar.call('state', 'idle');
  await avatar.run(300);
  expect(await avatar.ended()).toBe(true);
});

test('typing: listening, the jump of each key, and idle on emptying the box', async ({ avatar }) => {
  const box = avatar.page.locator('#box');
  await box.fill('a');
  expect(await avatar.state()).toBe('listening');
  await avatar.run(500);
  expect((await avatar.part('#body')).y).toBe(10);
  await box.fill('ab');
  await avatar.run(20);
  expect((await avatar.part('#body')).y).toBeGreaterThan(25);
  await avatar.run(500);
  expect((await avatar.part('#body')).y).toBe(10);
  await box.fill('');
  expect(await avatar.state()).toBe('idle');
});

test('falls asleep and a click wakes it up, only because it has a sleeping state', async ({ avatar }) => {
  await avatar.run(20100);
  expect(await avatar.state()).toBe('sleeping');
  await avatar.page.locator('box-avatar').dispatchEvent('click');
  expect(await avatar.state()).toBe('idle');
});

test('paused, it does not move; on resuming, it carries on', async ({ avatar }) => {
  await avatar.call('state', 'moving');
  await avatar.run(2000);
  await avatar.call('pause');
  const { x } = await avatar.part('#body');
  await avatar.run(3000);
  expect((await avatar.part('#body')).x).toBe(x);
  await avatar.call('resume');
  await avatar.run(1000);
  expect((await avatar.part('#body')).x).toBeCloseTo(x + 10, 0);
});

test('with reduced motion, each change goes straight to its pose and nothing moves', async ({ open }) => {
  const page = await open('avatar.html', { reducedMotion: true });
  const body = () =>
    page.evaluate(() =>
      document.querySelector('box-avatar').shadowRoot.querySelector('#body').getAttribute('transform'),
    );
  await page.evaluate(() => document.querySelector('box-avatar').state('working'));
  expect(await body()).toContain('translate(90 50)');
  await page.evaluate(() => document.querySelector('box-avatar').state('moving'));
  const still = await body();
  await page.clock.runFor(2000);
  expect(await body()).toBe(still);
});

test('mistakes in the definition say what is wrong', async ({ avatar }) => {
  const mistake = (change) =>
    avatar.page.evaluate((c) => {
      const good = { tag: 'bad-avatar', drawing: '<svg></svg>', parts: { body: '#body' }, states: { idle: {} } };
      try {
        window.defineAvatar({ ...good, ...c });
      } catch (error) {
        return error.message;
      }
      return 'nothing';
    }, change);
  expect(await mistake({ states: { idle: { bodi: { x: 1 } } } })).toBe('bad-avatar: there is no part called "bodi"');
  expect(await mistake({ states: { idle: { vars: { hue: 1 } } } })).toBe(
    'bad-avatar: the variable "hue" needs its value in rest.vars',
  );
  expect(await mistake({ gaze: { eyes: 3 } })).toBe('bad-avatar: there is no part called "eyes"');
  expect(await mistake({ fidgets: ['nod'] })).toBe('bad-avatar: there is no gesture called "nod"');
  expect(await mistake({ states: { working: {} } })).toBe('bad-avatar: it needs a state called "idle"');
  expect(await mistake({ lasts: { done: 100 } })).toBe('bad-avatar: there is no state called "done"');
  expect(await mistake({ states: { idle: { body: { rotation: 20 } } } })).toContain(
    'bad-avatar: "rotation" (part "body") is not something that can change. These are: x, y, rotate,',
  );
  expect(await mistake({ parts: { vars: '#body' } })).toBe('bad-avatar: a part cannot be called "vars"');
});

test('a wrong name while using it gives a warning, and the right ones do not', async ({ avatar }) => {
  const { page } = avatar;
  const warnings = [];
  page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));
  const use = (state, expression, gesture, input) =>
    page.evaluate(
      ([state, expression, gesture, input]) => {
        const box = Object.assign(document.createElement('textarea'), { id: 'box' });
        const avatar = document.createElement('lively-avatar');
        avatar.setAttribute('input', input);
        document.body.append(box, avatar);
        avatar.state = state;
        avatar.expression(expression);
        void avatar.gesture(gesture);
        document.querySelector('box-avatar').expression('surprised');
      },
      [state, expression, gesture, input],
    );
  await use('working', 'smile', 'nod', '#box');
  await expect.poll(() => warnings).toEqual(['lively-avatar: there is no expression called "smile". It has: none']);
  warnings.length = 0;
  await use('wrking', 'smile', 'nodd', '#nothing');
  await expect
    .poll(() => warnings)
    .toEqual([
      'lively-avatar: nothing on the page matches input="#nothing"',
      'lively-avatar: there is no state called "wrking". It has: idle, listening, working, sleeping',
      'lively-avatar: there is no expression called "smile". It has: none',
      'lively-avatar: there is no gesture called "nodd". It has: nod, lift, spring',
    ]);
});

test('reduced motion turned on while it is open: it stops, finishes its gesture, and starts again', async ({
  avatar,
}) => {
  const { page, run, part, call, gesture, ended } = avatar;
  await call('state', 'moving');
  await run(1000);
  await call('state', 'idle');
  await gesture('nod');
  await run(100);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // the browser tells the page in real time
  await expect.poll(ended).toBe(true);
  expect(await part('#body')).toMatchObject({ x: 0, turn: 0 });
  await call('state', 'moving');
  await run(2000);
  expect((await part('#body')).x).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const moved = async () => {
    await run(500);
    return (await part('#body')).x;
  };
  await expect.poll(moved).toBeGreaterThan(5);
});

test('two avatars with the same name give a warning, and the same one loaded twice does not', async ({ page }) => {
  const warnings = [];
  page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));
  await page.goto('/same-name.html');
  await expect.poll(() => page.evaluate(() => Boolean(customElements.get('loaded-twice')))).toBe(true);
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain('there is already another <twin-avatar> on this page');
});
