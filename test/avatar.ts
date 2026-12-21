/* An avatar with round numbers, to check what defineAvatar draws. */
import { blink, defineAvatar, defineCustomAvatar, loop } from '../src/index';

const drawing = `<svg viewBox="0 0 100 100">
  <g id="body" style="stroke: rgb(4, 5, 6)"><rect x="20" y="20" width="60" height="60"/></g>
  <g id="hat" transform="rotate(10)"><rect x="0" y="0" width="10" height="10"/></g>
  <rect class="eye" x="30" y="40" width="10" height="10"/><rect class="eye" x="60" y="40" width="10" height="10"/>
</svg>`;

export const Box = defineAvatar({
  tag: 'box-avatar',
  drawing: `<style>#body { fill: rgb(1, 2, 3) }</style>${drawing}`,
  parts: { body: '#body', hat: { select: '#hat', origin: [5, 10] }, eyes: '.eye' },
  rest: { vars: { hue: 100 } },
  states: {
    idle: {},
    listening: { body: { y: 10 } },
    working: { body: { x: 40, opacity: 0.5 }, vars: { hue: 200 } },
    moving: { body: { x: loop(0, 100, 10) } },
    turning: { hat: { spin: 90 } },
    done: { body: { y: -10 } },
    sleeping: { eyes: { scaleY: 0 } },
  },
  lasts: { done: 1000 },
  keystroke: { body: { y: 30 } },
  voice: { eyes: { scaleY: 3 } },
  expressions: { surprised: { eyes: { scale: 2 } } },
  gestures: {
    nod: [
      { ms: 200, body: { rotate: 20 } },
      { ms: 200, body: { x: 8 } },
      { ms: 200, body: { rotate: 0, x: 0 } },
    ],
    hop: { anytime: true, steps: [{ ms: 400, body: { y: -20 } }] },
  },
});

/** One that looks, fidgets and bounces. */
export const Lively = defineAvatar({
  tag: 'lively-avatar',
  drawing,
  parts: { body: '#body', hat: '#hat', eyes: '.eye' },
  states: { idle: {}, listening: {}, working: {}, sleeping: {} },
  gaze: { eyes: 10 },
  fidgets: ['nod', 'lift'],
  gestures: {
    nod: [{ ms: 400, body: { rotate: 20 } }],
    lift: [{ ms: 400, body: { y: -20 } }],
    spring: [{ ms: 400, ease: 'bounce', body: { x: 50 } }],
  },
});

/** One with its own code on every frame: it writes down what it gets, and fails in `broken`. */
export const Ticking = defineAvatar({
  tag: 'ticking-avatar',
  drawing,
  parts: { body: '#body' },
  states: { idle: {}, working: {}, broken: {} },
  onFrame: (svg) => {
    let frames = 0;
    return (frame) => {
      frames++;
      svg.dataset.frame = JSON.stringify({ ...frame, frames });
      if (frame.state === 'broken') throw new Error('it broke');
    };
  },
});

Object.assign(window, { Box, Lively, Ticking, blink, defineAvatar, defineCustomAvatar });
