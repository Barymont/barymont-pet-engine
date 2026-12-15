import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, recordStills, test } from '@barymont/pet-engine/testing';
import { Luma } from '../luma';

test('a still image of a state, that needs nothing else', async ({ page }, testInfo) => {
  const outDir = pathToFileURL(`${testInfo.outputPath('stills')}/`);
  await recordStills({ ...Luma, root: 'example', page: 'luma/', port: 5193, outDir, only: ['searching'] });
  const svg = await readFile(new URL('searching.svg', outDir));
  await page.setContent(`<img width="240" src="data:image/svg+xml;base64,${svg.toString('base64')}">`);
  await expect(page.locator('img')).toHaveScreenshot('still-searching.png');
});
