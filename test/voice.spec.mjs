/* speak(): the mouth (here, the eyes of box-avatar) follows a text or a sound. */
import { expect, test } from '../src/testing.ts';

const eyes = (page) =>
  page.evaluate(() => {
    const transform = document.querySelector('box-avatar').shadowRoot.querySelector('.eye').getAttribute('transform');
    return Number(/scale\(\S+ (\S+)\)/.exec(transform)[1]);
  });
/** The most it opens while this time goes by. */
async function widest(page, ms) {
  let most = 0;
  for (let t = 0; t < ms; t += 50) {
    await page.clock.runFor(50);
    most = Math.max(most, await eyes(page));
  }
  return most;
}
const speak = (page, text) => page.evaluate((what) => document.querySelector('box-avatar').speak(what), text);

test('with text, it moves its mouth for a while and then closes it', async ({ open }) => {
  const page = await open('avatar.html');
  expect(await widest(page, 300)).toBe(1);
  await speak(page, 'Good morning');
  expect(await widest(page, 600)).toBeGreaterThan(1.5);
  await page.clock.runFor(700);
  expect(await widest(page, 300)).toBe(1);
});

test('a long text does not leave it talking alone, and null stops it at once', async ({ open }) => {
  const page = await open('avatar.html');
  await speak(page, 'a'.repeat(5000));
  await page.clock.runFor(3600);
  expect(await widest(page, 300)).toBe(1);
  await speak(page, 'a'.repeat(5000));
  await speak(page, null);
  await page.clock.runFor(300);
  expect(await widest(page, 300)).toBe(1);
});

test('it does not fall asleep while it speaks, and asleep it does not move its mouth', async ({ open }) => {
  const page = await open('avatar.html');
  await page.evaluate(() => document.querySelector('box-avatar').setAttribute('sleep-after', '1000'));
  await speak(page, 'a'.repeat(5000)); // three seconds
  await page.clock.runFor(2500);
  const state = () => page.evaluate(() => document.querySelector('box-avatar').current);
  expect(await state()).toBe('idle');
  await page.clock.runFor(3000);
  expect(await state()).toBe('sleeping');
  await speak(page, 'hello there');
  expect(await widest(page, 500)).toBeLessThan(0.1);
});

test('with a sound, it follows how loud it is', async ({ open, browserName }) => {
  test.skip(browserName !== 'chromium', 'the image has no sound in the others');
  const page = await open('avatar.html');
  await page.mouse.click(5, 5); // browsers play no sound until the page is touched
  await page.evaluate(async () => {
    // a second of silence and another of a tone, as a file
    const rate = 8000;
    const bytes = new DataView(new ArrayBuffer(44 + rate * 4));
    const text = (at, word) => [...word].forEach((letter, i) => bytes.setUint8(at + i, letter.charCodeAt(0)));
    text(0, 'RIFF');
    bytes.setUint32(4, 36 + rate * 4, true);
    text(8, 'WAVEfmt ');
    [16, 0x00010001, rate, rate * 2, 0x00100002].forEach((value, i) => bytes.setUint32(16 + i * 4, value, true));
    text(36, 'data');
    bytes.setUint32(40, rate * 4, true);
    for (let i = rate; i < rate * 2; i++) bytes.setInt16(44 + i * 2, 20000 * Math.sin(i / 3), true);
    const audio = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })));
    window.audio = audio;
    await audio.play();
    document.querySelector('box-avatar').speak(audio);
  });
  const playedTo = (seconds) =>
    expect.poll(() => page.evaluate(() => window.audio.currentTime)).toBeGreaterThan(seconds);
  await playedTo(0.4);
  await page.clock.runFor(400);
  expect(await eyes(page)).toBeLessThan(1.1);
  await playedTo(1.3);
  await page.clock.runFor(400);
  expect(await eyes(page)).toBeGreaterThan(2.5);
  await expect.poll(() => page.evaluate(() => window.audio.ended)).toBe(true);
  await page.clock.runFor(400);
  expect(await eyes(page)).toBe(1);
});
