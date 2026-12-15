import { expect, test } from '@barymont/pet-engine/testing';

test('Luma does what the assistant is doing', async ({ open }) => {
  const page = await open('chat/');
  const state = () =>
    page.evaluate(() => (document.querySelector('luma-avatar') as unknown as { current: string }).current);
  const ask = async (text: string) => {
    await page.fill('input', text);
    expect(await state()).toBe('listening');
    await page.keyboard.press('Enter');
    expect(await state()).toBe('searching');
  };

  await ask('contracts');
  await page.clock.runFor(2700);
  expect(await state()).toBe('answering');
  await page.clock.runFor(4000);
  await expect(page.locator('#answer')).toContainText('three folders');
  expect(await state()).toBe('done');
  await page.clock.runFor(3000);
  expect(await state()).toBe('idle');

  await ask('an error');
  await page.clock.runFor(2700);
  expect(await state()).toBe('error');
});
