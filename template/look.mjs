/* npm run look [name…]: draws all the animations in look.png, a row for each one, to check them at a glance. */
import { contactSheet } from '@barymont/pet-engine/testing';
import { MyAvatar } from './avatar.ts';

await contactSheet({ ...MyAvatar, root: '.', port: 5199, outFile: 'look.png', only: process.argv.slice(2) });
