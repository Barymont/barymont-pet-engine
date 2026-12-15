/* A page with the strictest Content-Security-Policy: no inline styles and Trusted Types. */
import { expect, test } from '../src/testing.ts';

const POLICY = "style-src 'self'; require-trusted-types-for 'script'";

test('works with a strict Content-Security-Policy', async ({ page, open }) => {
  const blocked = [];
  page.on('console', (message) => {
    if (/Content.Security.Policy|Trusted/i.test(message.text())) blocked.push(message.text());
  });
  await page.route('**/avatar.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': POLICY } });
  });
  await open('avatar.html');
  const style = await page.evaluate(() => {
    const body = document.querySelector('box-avatar').shadowRoot.querySelector('#body');
    const { fill, stroke } = getComputedStyle(body);
    return { fill, stroke, width: document.querySelector('box-avatar').offsetWidth };
  });
  expect(style).toEqual({ fill: 'rgb(1, 2, 3)', stroke: 'rgb(4, 5, 6)', width: 160 });
  // in WebKit, taking a screenshot (what open does) is already something the policy blocks: another avatar, without one
  blocked.length = 0;
  await page.evaluate(() => document.body.append(document.createElement('lively-avatar')));
  await page.waitForFunction(() => document.querySelector('lively-avatar').paused === false);
  expect(blocked).toEqual([]);
});
