/* What makes an avatar look alive: gaze, fidgets, bounce and blink. The avatar is in avatar.ts. */
import { expect, test as base } from '../src/testing.ts';

const test = base.extend({
  /** the page, and where each part is now: how far it has moved from its place, and how much it has turned */
  lively: async ({ open }, use) => {
    const page = await open('lively.html');
    const part = (selector) =>
      page.evaluate((s) => {
        const element = document.querySelector('lively-avatar').shadowRoot.querySelector(s);
        const [tx, ty, turn, , , ox, oy] = element
          .getAttribute('transform')
          .match(/-?[\d.]+(e-?\d+)?/g)
          .map(Number);
        return { x: tx + ox, y: ty + oy, turn };
      }, selector);
    const call = (method, ...args) =>
      page.evaluate(([m, a]) => void document.querySelector('lively-avatar')[m](...a), [method, args]);
    /** runs in steps and gives where the part was at each one */
    const follow = async (selector, ms, step = 50) => {
      const seen = [];
      for (let t = 0; t < ms; t += step) {
        await page.clock.runFor(step);
        seen.push(await part(selector));
      }
      return seen;
    };
    await use({ page, part, call, follow, run: (ms) => page.clock.runFor(ms) });
  },
});

test('it looks at the cursor, and around when it has been still for a while', async ({ lively }) => {
  await lively.page.mouse.move(900, 250);
  await lively.run(1000);
  expect((await lively.part('.eye')).x).toBeGreaterThan(9);
  await lively.page.mouse.move(450, 20);
  await lively.run(1000);
  expect((await lively.part('.eye')).y).toBeLessThan(-9);
  await lively.run(6000);
  expect(Math.abs((await lively.part('.eye')).y)).toBeLessThan(7);
});

test('while listening it looks at its text box; in the other states, ahead', async ({ lively }) => {
  await lively.page.locator('#box').fill('hello');
  await lively.run(1000);
  expect((await lively.part('.eye')).x).toBeLessThan(-9);
  await lively.page.mouse.move(900, 250);
  await lively.call('state', 'working');
  await lively.run(1500);
  expect((await lively.part('.eye')).x).toBeCloseTo(0, 1);
});

test('when idle it performs its fidgets by itself, without repeating the last one', async ({ lively }) => {
  const seen = await lively.follow('#body', 20000, 100);
  const order = seen
    .map(({ y, turn }) => (turn > 5 ? 'nod' : y < -5 ? 'lift' : ''))
    .filter((name, i, all) => name && name !== all[i - 1] && !all[i - 1]);
  expect(order.length).toBeGreaterThan(2);
  order.forEach((name, i) => expect(name).not.toBe(order[i - 1]));
});

test('it does not fidget while working, and a state change cuts a fidget', async ({ lively }) => {
  for (let i = 0; i < 60 && (await lively.part('#body')).turn < 5 && (await lively.part('#body')).y > -5; i++)
    await lively.run(100);
  await lively.call('state', 'working');
  await lively.run(400);
  for (const { y, turn } of await lively.follow('#body', 12000, 200)) {
    expect(Math.abs(y)).toBeLessThan(0.1);
    expect(Math.abs(turn)).toBeLessThan(0.1);
  }
});

test('a gesture that is asked for cuts the fidget and does not jump', async ({ lively }) => {
  for (let i = 0; i < 60 && (await lively.part('#body')).turn < 5 && (await lively.part('#body')).y > -5; i++)
    await lively.run(50);
  const before = await lively.part('#body');
  await lively.call('gesture', 'spring');
  await lively.run(16);
  const after = await lively.part('#body');
  expect(Math.abs(after.turn - before.turn)).toBeLessThan(3);
  expect(Math.abs(after.y - before.y)).toBeLessThan(3);
  await lively.run(380);
  expect((await lively.part('#body')).x).toBeGreaterThan(45);
});

test('with ease: bounce, a step goes too far and comes back', async ({ lively }) => {
  await lively.call('gesture', 'spring');
  const xs = (await lively.follow('#body', 400, 16)).map(({ x }) => x);
  expect(Math.max(...xs)).toBeGreaterThan(53);
  expect(Math.max(...xs)).toBeLessThan(60);
});

test('blink closes the eyes once or twice in each period, not always at the same moment', async ({ lively }) => {
  const periods = await lively.page.evaluate(() => {
    const eye = window.blink(4);
    return Array.from({ length: 30 }, (_, n) => {
      const closed = [];
      for (let t = 0; t < 4; t += 0.01) if (eye(n * 4 + t) < 1 && eye(n * 4 + t - 0.01) === 1) closed.push(t);
      return closed;
    });
  });
  expect(new Set(periods.map(({ length }) => length))).toEqual(new Set([1, 2]));
  const first = periods.map(([t]) => t);
  expect(Math.max(...first) - Math.min(...first)).toBeGreaterThan(1.5);
});

test('with reduced motion it neither looks nor fidgets', async ({ open }) => {
  const page = await open('lively.html', { reducedMotion: true });
  const parts = () =>
    page.evaluate(() =>
      ['.eye', '#body'].map((s) =>
        document.querySelector('lively-avatar').shadowRoot.querySelector(s).getAttribute('transform'),
      ),
    );
  const before = await parts();
  await page.mouse.move(900, 250);
  await page.clock.runFor(8000);
  expect(await parts()).toEqual(before);
});
