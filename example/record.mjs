/* pnpm record: records the README's animations in docs/animations. Uses the built engine (dist). */
import { recordAnimations } from '@barymont/pet-engine/testing';
import { Camo } from './camo/camo.ts';
import { Luma } from './luma/luma.ts';
import { Nox } from './nox/nox.ts';

// only the ones the README shows
for (const [name, avatar, only] of /** @type {const} */ ([
  ['nox', Nox, ['idle', 'working', 'listening', 'warp']],
  ['camo', Camo, ['catchFly', 'thinking', 'hiding', 'surprised']],
  ['luma', Luma, ['searching', 'answering', 'sleeping', 'flare']],
])) {
  await recordAnimations({
    ...avatar,
    root: 'example',
    page: `${name}/`,
    port: 5194,
    outDir: new URL(`../docs/animations/${name}/`, import.meta.url),
    only,
  });
}
