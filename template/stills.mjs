/* npm run stills: saves each state as a still image, stills/<state>.svg, to show while the avatar loads. */
import { recordStills } from '@barymont/pet-engine/testing';
import { MyAvatar } from './avatar.ts';

await recordStills({ ...MyAvatar, root: '.', port: 5199, outDir: new URL('./stills/', import.meta.url) });
