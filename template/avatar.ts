import { blink, defineAvatar, wave } from '@barymont/pet-engine';
import { drawing } from './drawing.ts';

export const MyAvatar = defineAvatar({
  tag: 'my-avatar',
  drawing,
  // the parts that move: a name for each one, and where it is in the drawing
  parts: { body: '#body', eyes: '#eyes', mouth: '#mouth' },

  // what it is doing
  states: {
    idle: { body: { y: wave(-2, 2, 3) }, eyes: { scaleY: blink() } },
    listening: { body: { rotate: 8 }, eyes: { scale: 1.3 } },
    working: { body: { rotate: wave(-6, 6, 1) }, eyes: { y: -4 }, mouth: { scaleX: 0.4 } },
    sleeping: { body: { y: 6, scaleY: 0.9 }, eyes: { scaleY: 0.1 }, mouth: { scale: 0.5 } },
  },
  // its face, for a moment
  expressions: {
    surprised: { eyes: { scale: 1.6 }, mouth: { scaleX: 0.4, scaleY: 2 } },
  },
  // something it does once
  gestures: {
    jump: [
      { ms: 150, body: { scaleY: 0.8, y: 6 } },
      { ms: 250, body: { scaleY: 1.1, y: -25 } },
      { ms: 400, ease: 'bounce', body: { scaleY: 1, y: 0 } },
    ],
  },
  // what makes it look alive: its eyes follow the cursor, and it jumps now and then
  gaze: { eyes: 5, mouth: 2 },
  fidgets: ['jump'],
});
