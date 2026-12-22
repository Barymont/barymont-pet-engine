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
  expect(await mistake({ gestures: { nod: [] } })).toBe('bad-avatar: the gesture "nod" has no steps');
});

test('every gesture answers: one that fails does not stop the next, and removing the avatar cuts them', async ({
  avatar,
}) => {
  const { page, run, gesture, ended } = avatar;
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.evaluate(() => {
    const avatar = window.defineCustomAvatar({
      tag: 'clumsy-avatar',
      stateEvent: 'clumsy-state',
      initialState: 'idle',
      names: { states: ['idle'], expressions: [] },
      states: { idle: 'idle', listening: 'idle' },
      template: '<style>:host{display:block;width:10px;height:10px}</style>',
      create: (_, __, options) => {
        options.onChange('idle');
        return {
          state() {},
          current: 'idle',
          paused: false,
          watch() {},
          keystroke() {},
          expression() {},
          pause() {},
          resume() {},
          destroy() {},
        };
      },
      gestures: {
        calmStates: ['idle'],
        scenes: {
          trip: {
            needsCalm: false,
            perform: () => {
              throw new Error('tripped');
            },
          },
          bow: { needsCalm: false, perform: (_, __, done) => (done(), () => {}) },
        },
      },
    });
    window.clumsy = avatar;
    const element = document.createElement('clumsy-avatar');
    document.body.append(element);
    window.answers = [];
    for (const name of ['trip', 'bow'])
      void element.gesture(name).then((answer) => window.answers.push([name, answer]));
  });
  await run(100);
  expect(await page.evaluate(() => window.answers)).toEqual([
    ['trip', false],
    ['bow', true],
  ]);
  expect(errors.join()).toContain('clumsy-avatar: the gesture "trip" failed');
  // what defineCustomAvatar returns is what defineAvatar returns
  expect(await page.evaluate(() => window.clumsy)).toEqual({
    tag: 'clumsy-avatar',
    stateEvent: 'clumsy-state',
    calmState: 'idle',
    states: ['idle'],
    expressions: [],
    gestures: ['trip', 'bow'],
  });

  await gesture('nod');
  await run(100);
  await page.evaluate(() => document.querySelector('box-avatar').remove());
  expect(await ended()).toBe(false);
});

test('a gesture asked of an avatar that does not start (hidden) answers false after 4 s', async ({ avatar }) => {
  const { page, run } = avatar;
  await page.evaluate(() => {
    const panel = Object.assign(document.createElement('div'), { style: 'display: none' });
    const hidden = document.createElement('lively-avatar');
    document.body.append(panel);
    panel.append(hidden);
    window.answer = 'none';
    void hidden.gesture('nod').then((answer) => (window.answer = answer));
  });
  await run(3000);
  expect(await page.evaluate(() => window.answer)).toBe('none');
  await run(1500);
  expect(await page.evaluate(() => window.answer)).toBe(false);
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
  await use('working', 'smile', 'nod', '[not a selector');
  await expect.poll(() => warnings).toContain('lively-avatar: nothing on the page matches input="[not a selector"');
  expect(await page.evaluate(() => document.querySelectorAll('lively-avatar')[0].current)).toBe('working');
  warnings.length = 0;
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

test('onFrame: its own code on every frame, one for each avatar, not while paused, and once when it fails', async ({
  avatar,
}) => {
  const { page, run } = avatar;
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const frame = (index) =>
    page.evaluate((i) => {
      const svg = document.querySelectorAll('ticking-avatar')[i].shadowRoot.querySelector('svg');
      return JSON.parse(svg.dataset.frame);
    }, index);
  const add = () => page.evaluate(() => document.body.append(document.createElement('ticking-avatar')));
  await add();
  await run(1000);
  const first = await frame(0);
  expect(first).toMatchObject({ state: 'idle', still: false, voice: 0 });
  expect(first.t).toBeGreaterThan(0.9);
  expect(first.frames).toBeGreaterThan(20);
  await add();
  await run(200);
  expect((await frame(1)).frames).toBeLessThan((await frame(0)).frames);

  await page.evaluate(() => document.querySelector('ticking-avatar').pause());
  const paused = (await frame(0)).frames;
  await run(500);
  expect((await frame(0)).frames).toBe(paused);

  await page.evaluate(() => document.querySelectorAll('ticking-avatar')[1].state('broken'));
  await run(500);
  expect((await frame(1)).state).toBe('broken');
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('ticking-avatar: onFrame failed, and it is not called again');
});

test('onFrame that fails when it is prepared: it says so once, and the poses go on', async ({ avatar }) => {
  const { page, run } = avatar;
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.evaluate(() => {
    window.defineAvatar({
      tag: 'typo-avatar',
      drawing: '<svg viewBox="0 0 10 10"><g id="body"><rect width="10" height="10"/></g></svg>',
      parts: { body: '#body' },
      states: { idle: {}, working: { body: { x: 5 } } },
      onFrame: (svg) => svg.querySelector('#nothing').getTotalLength(),
    });
    document.body.append(document.createElement('typo-avatar'));
    document.querySelector('typo-avatar').state('working');
  });
  await run(1000);
  const place = await page.evaluate(() =>
    document.querySelector('typo-avatar').shadowRoot.querySelector('#body').getAttribute('transform'),
  );
  expect(place).toContain('translate(10 5)');
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('typo-avatar: onFrame failed, and it is not called again');
});

test('onFrame with reduced motion: once on every change, still', async ({ avatar }) => {
  const { page, run } = avatar;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.body.append(document.createElement('ticking-avatar')));
  const frame = () =>
    page.evaluate(() =>
      JSON.parse(document.querySelector('ticking-avatar').shadowRoot.querySelector('svg').dataset.frame),
    );
  await run(1000);
  const before = await frame();
  expect(before).toMatchObject({ state: 'idle', t: 0, elapsed: 0, still: true });
  await page.evaluate(() => document.querySelector('ticking-avatar').state('working'));
  await run(1000);
  expect(await frame()).toMatchObject({ state: 'working', t: 0, still: true, frames: before.frames + 1 });
});

test('two avatars with the same name give a warning, and the same one loaded twice does not', async ({ page }) => {
  const warnings = [];
  page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));
  await page.goto('/same-name.html');
  await expect.poll(() => page.evaluate(() => Boolean(customElements.get('loaded-twice')))).toBe(true);
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain('there is already another <twin-avatar> on this page');
});
