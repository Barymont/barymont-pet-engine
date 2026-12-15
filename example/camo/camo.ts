/* Camo, the second example: a chameleon that changes colour with what it does. Unlike Nox, it is an animal, flat and in
   profile, and each eye goes its own way. */
import { blink, defineAvatar, loop, wave } from '@barymont/pet-engine';
import { drawing } from './drawing.ts';

export const Camo = defineAvatar({
  tag: 'camo-avatar',
  drawing,

  parts: {
    camo: { select: '#chameleon', origin: [130, 190] },
    head: { select: '#head', origin: [140, 116] },
    body: { select: '#body', origin: [120, 175] },
    tail: { select: '#tail', origin: [76, 146] },
    nearEye: '.near_look',
    nearPupil: '.near_pupil',
    farEye: '.far_look',
    farPupil: '.far_pupil',
    jaw: { select: '#jaw', origin: [160, 112] },
    smile: { select: '#smile', origin: [204, 108] },
    blush: '#blush',
    spots: '.spots',
    tongue: { select: '#tongue', origin: [222, 112] },
    fly: '#fly',
    wings: '.wing',
    leaf: { select: '#leaf', origin: [246, 190] },
    zzz: '#zzz',
  },

  rest: {
    jaw: { scaleY: 0 },
    blush: { opacity: 0 },
    tongue: { scale: 0 },
    fly: { opacity: 0 },
    zzz: { opacity: 0 },
    wings: { scaleX: wave(0.4, 1, 0.09) },
    leaf: { rotate: wave(-5, 5, 4) },
    vars: { hue: 128, vivid: 1, shown: 1 },
  },

  states: {
    idle: {
      body: { scaleY: wave(1, 1.03, 3) },
      head: { y: wave(-1.5, 1.5, 3), rotate: wave(-1, 2, 5) },
      tail: { rotate: wave(-4, 4, 4) },
      nearEye: { scaleY: blink() },
      farEye: { scaleY: blink() },
    },
    listening: {
      head: { rotate: wave(-9, -6, 2), y: -3 },
      tail: { rotate: wave(-3, 9, 1.4) },
      nearEye: { scale: 1.12, scaleY: blink() },
      farEye: { scale: 1.12, scaleY: blink() },
      vars: { hue: 172 },
    },
    // runs through every colour, looking for the answer, with an eye on each side
    thinking: {
      camo: { rotate: wave(-2, 2, 1.8) },
      head: { rotate: -8 },
      tail: { rotate: wave(-8, 8, 1.2) },
      nearPupil: { x: wave(-5, 5, 1.6), y: -3 },
      farPupil: { x: wave(4, -4, 1.1), y: wave(-3, 3, 0.9) },
      smile: { scaleX: 0.5 },
      spots: { scale: wave(0.8, 1.15, 0.9) },
      vars: { hue: loop(128, 488, 4) },
    },
    done: {
      camo: { y: wave(-12, 0, 0.5), scaleY: wave(1.04, 0.96, 0.5) },
      head: { rotate: wave(-10, 0, 1) },
      tail: { rotate: wave(-16, 16, 0.5) },
      jaw: { scaleY: 1 },
      blush: { opacity: 0.8 },
      vars: { hue: 42, vivid: 1.4 },
    },
    // it disappears, but not its eyes or its smile
    hiding: {
      nearPupil: { x: wave(-5, 5, 3) },
      farPupil: { x: wave(-4, 4, 3) },
      nearEye: { scaleY: blink() },
      farEye: { scaleY: blink() },
      vars: { shown: 0.07 },
    },
    sleeping: {
      body: { scaleY: wave(0.95, 1.02, 4) },
      head: { rotate: 14, y: 8 },
      tail: { rotate: wave(6, 9, 4) },
      nearEye: { scaleY: 0 },
      farEye: { scaleY: 0 },
      zzz: { opacity: wave(0, 1, 3), y: wave(6, -6, 3) },
      vars: { hue: 215, vivid: 0.4 },
    },
  },
  lasts: { done: 2400 },
  keystroke: { head: { y: 3 }, tail: { rotate: 16 } },
  voice: { jaw: { scaleY: 1 } },
  gaze: { nearPupil: 6, farPupil: 4, head: 2 },
  fidgets: ['lookTwoWays', 'wagTail', 'catchFly'],

  expressions: {
    happy: { jaw: { scaleY: 0.8 }, blush: { opacity: 0.8 }, head: { rotate: -6 } },
    surprised: {
      nearEye: { scale: 1.25 },
      farEye: { scale: 1.25 },
      nearPupil: { scale: 0.6 },
      farPupil: { scale: 0.6 },
      jaw: { scaleY: 1 },
      vars: { hue: 292 },
    },
    embarrassed: {
      head: { rotate: 10, y: 4 },
      nearPupil: { x: -5, y: 4 },
      farPupil: { x: -4, y: 3 },
      smile: { scaleX: 0.6 },
      blush: { opacity: 1, scale: 1.4 },
      vars: { hue: 350 },
    },
  },

  gestures: {
    // sees a fly, aims, and shoots its tongue
    catchFly: [
      { ms: 0, fly: { x: 34, y: -46 } },
      { ms: 600, fly: { opacity: 1, x: -10, y: -14 }, nearPupil: { x: 6, y: -5 }, farPupil: { x: 4, y: -2 } },
      { ms: 400, fly: { x: 6, y: 4 }, head: { rotate: 5 } },
      { ms: 350, fly: { x: 0, y: 0 }, head: { rotate: 0, x: -5 }, jaw: { scaleY: 0.6 } },
      { ms: 90, tongue: { scale: 1 }, head: { x: 3 } },
      { ms: 160, tongue: { scale: 0 }, fly: { x: -46, y: 44, scale: 0.4 } },
      { ms: 60, fly: { opacity: 0 }, jaw: { scaleY: 0 } },
      { ms: 140, jaw: { scaleY: 0.5 }, nearPupil: { x: 0, y: 0 }, farPupil: { x: 0, y: 0 } },
      { ms: 140, jaw: { scaleY: 0 } },
      { ms: 140, jaw: { scaleY: 0.5 }, blush: { opacity: 0.8 } },
      { ms: 140, jaw: { scaleY: 0 } },
      { ms: 500, ease: 'bounce', head: { x: 0, rotate: -7 } },
      { ms: 400, head: { rotate: 0 }, blush: { opacity: 0 } },
    ],
    // no other animal does this
    lookTwoWays: [
      { ms: 300, nearPupil: { x: -6, y: 3 }, farPupil: { x: 5, y: -4 } },
      { ms: 700 },
      { ms: 300, nearPupil: { x: 5, y: -5 }, farPupil: { x: -5, y: 3 } },
      { ms: 700 },
      { ms: 250, nearPupil: { x: 0, y: 0 }, farPupil: { x: 0, y: 0 } },
    ],
    wagTail: [
      { ms: 250, tail: { rotate: 18 } },
      { ms: 250, tail: { rotate: -12 } },
      { ms: 250, tail: { rotate: 14 } },
      { ms: 500, ease: 'bounce', tail: { rotate: 0 } },
    ],
    hop: [
      { ms: 180, camo: { scaleY: 0.84, scaleX: 1.08 } },
      { ms: 240, camo: { y: -38, scaleY: 1.1, scaleX: 0.95 }, tail: { rotate: -20 } },
      { ms: 200, camo: { y: 0, scaleY: 1 } },
      { ms: 90, camo: { scaleY: 0.88, scaleX: 1.08 }, tail: { rotate: 10 } },
      { ms: 450, ease: 'bounce', camo: { scaleY: 1, scaleX: 1 }, tail: { rotate: 0 } },
    ],
  },
});
