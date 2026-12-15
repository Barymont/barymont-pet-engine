/* Two avatars with the same name, for the warning, and one that is loaded twice, which is normal. */
import { defineAvatar } from '../src/index';

const define = (tag: string, color: string) =>
  defineAvatar({
    tag,
    drawing: `<svg viewBox="0 0 10 10"><circle id="body" r="5" fill="${color}" /></svg>`,
    parts: { body: '#body' },
    states: { idle: {} },
  });
define('twin-avatar', 'red');
define('twin-avatar', 'blue');
define('loaded-twice', 'red');
define('loaded-twice', 'red');
