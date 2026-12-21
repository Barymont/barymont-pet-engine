---
name: create-avatar
description: Creates or improves an animated avatar, mascot or pet with @barymont/pet-engine - draws the SVG, gives it states, expressions and gestures with defineAvatar, looks at the result and fixes it. Use when someone asks for an avatar, mascot, pet or animated character, for a new state, expression or gesture of one, or mentions defineAvatar or pet-engine.
---

# Create an avatar with @barymont/pet-engine

The engine moves the avatar; you write two things: **an SVG split into parts** and **how each part is in each state**.
Write no animation code: no CSS animations, no timers, no animation libraries.

The whole work is a loop: draw, pose, **look at the picture**, fix. An avatar that nobody has looked at is not finished.

## 1. Decide what it is

You need to know: what character and style, what it is for (which states), how big it will be and on what background.
Take what is missing from the project (its colours, where it goes). Ask only if you do not know what character to make.

- It has to be original. Do not copy or imitate a character that exists.
- Give it **one thing nobody else has**, and use it in the states: a ring that spins faster when it works, skin that
  changes colour, eyes that go separate ways. That is what makes it worth looking at.
- Choose the states from what the product does. Nearly always: `idle`, `listening` (someone types), one for working,
  `done` and `sleeping`. The engine uses `idle`, `listening` and `sleeping` by itself, so keep those names.

To start from scratch, `npx @barymont/pet-engine create <name>` makes a project with all the files named here, so you only
write `drawing.ts` and `avatar.ts`. If there is an SVG already, add it at the end: `create <name> drawing.svg`. Inside a
project that exists, the same command adds only those two and, with React, the component; `npx @barymont/pet-engine preview
<folder>` shows it there without more files. To be able to look at it (step 4), make it first with `--standalone` in a
temporary folder, and at the end copy what you wrote into the project's two files, with their own import of the drawing.

## 2. Draw it

Run `npx @barymont/pet-engine check drawing.svg` on the SVG you are given, or `check drawing.ts` on the one you draw, and
again after every big change: it lists its parts and what to fix, such as repeated ids.

One file, `drawing.ts`, that exports a string with the `<style>` and the `<svg>`.

- `viewBox` of about `0 0 240 240`, with some 20 units free around it: it will jump, tilt and stretch.
- **One `<g id>` for each thing that moves on its own.** Nest them like a body: the eyes inside the head, the head inside
  the whole. Moving the parent takes the children with it.
- What joins two parts has to overlap. An arm starts well inside the body, so that no gap shows when it turns. Behind
  what opens or lifts (a lid, a hat, a book), draw what will be seen.
- **Two sides that move as one** (wings, arms, ears, brows): draw one, repeat it inside `<g transform="matrix(-1 0 0 1 240 0)">`
  (`240`, the width of the `viewBox`) and give both the same class, `parts: { wings: { select: '.wing', origin: [110, 130] } }`.
  One number opens or closes the two. The origin is that of the side you drew.
- A part that is mirrored or tilted and moves **on its own** is the opposite: its `transform` goes in a `<g>` **inside** the
  part. Otherwise its `x` and its `rotate` go the other way.
- The order in the file is the depth: what comes later is in front.
- **Eyes: the pupil in its own group**, apart from the white, so that it can look. Draw the closed eye (a line) behind
  the open one: `scaleY: 0` then closes it. Make that line a part, with `opacity: 0` in `rest`, if there are other eyes
  (happy, asleep): it would show behind them.
- Draw what appears only sometimes (tears, a laptop, an open mouth) in its final place, and hide it in `rest`.
- Colours that change go in variables: `fill: hsl(var(--hue) 70% 55%)`. CSS wins over the attributes of the SVG:
  a shape with a class that gives it a `fill` ignores its own.
- Light over a colour mixes with it: a see-through yellow over violet or navy turns brown. Use a warmer hue for the glow,
  and put it behind what is dark.
- Gradients instead of blur filters: a filter is computed again on every frame.
- It must be recognised at 48 px: a clear silhouette, big eyes, few thin lines. With two or three tones for each colour
  (light, base and dark) it stops looking like an icon.

## 3. Give it poses

```ts
import { blink, defineAvatar, loop, wave } from '@barymont/pet-engine';
import { drawing } from './drawing.ts';

export const Pip = defineAvatar({
  tag: 'pip-avatar', // with a hyphen
  drawing,
  parts: {
    pip: { select: '#pip', origin: [120, 220] }, // the whole: it squashes from the floor
    head: { select: '#head', origin: [120, 130] }, // a joint: where it turns
    eyes: '.eye', // several elements can be one part. Without origin, each one turns from its centre
    pupils: '.pupil',
    tear: '#tear',
    mouth: '#mouth',
  },
  rest: { tear: { opacity: 0 }, vars: { hue: 200 } },
  states: {
    idle: { pip: { scaleY: wave(1, 1.03, 3) }, head: { rotate: wave(-2, 2, 5) }, eyes: { scaleY: blink() } },
    listening: { head: { rotate: 8 }, eyes: { scale: 1.15, scaleY: blink() } },
    working: { head: { y: wave(-3, 3, 0.8) }, pupils: { x: wave(-5, 5, 1.5) }, vars: { hue: 280 } },
    done: { pip: { y: wave(-12, 0, 0.5) }, vars: { hue: 140 } },
    sleeping: { pip: { scaleY: wave(0.95, 0.99, 4) }, head: { rotate: 12, y: 6 }, eyes: { scaleY: 0 } },
  },
  lasts: { done: 2400 }, // it goes back to idle by itself
  expressions: { sad: { head: { y: 5 }, tear: { opacity: 1, y: loop(0, 30, 1) } } },
  gestures: {
    hop: [
      { ms: 160, pip: { scaleY: 0.85, scaleX: 1.08 } }, // gathers strength
      { ms: 240, pip: { y: -35, scaleY: 1.1, scaleX: 0.95 } },
      { ms: 200, pip: { y: 0, scaleY: 0.9, scaleX: 1.06 } }, // lands
      { ms: 400, ease: 'bounce', pip: { scaleY: 1, scaleX: 1 } },
    ],
  },
  gaze: { pupils: 5, head: 2 }, // looks at the cursor, at the text or around
  fidgets: ['hop'], // what it does by itself when idle
  keystroke: { head: { y: 3 } }, // on every key
  voice: { mouth: { scaleY: 1.8 } }, // at its loudest, while it speaks
});
```

Each part takes `x`, `y` (down is positive), `rotate`, `scale`, `scaleX`, `scaleY`, `opacity` and `spin` (degrees per
second). Each value is a number, `wave(from, to, seconds, offset?)`, `loop(from, to, seconds, offset?)`, `blink()` or
`(t) => number`. The rest of the fields and their exact meaning are in
`node_modules/@barymont/pet-engine/dist/define-avatar.d.ts`; read it.

What surprises people:

- **A pose does not inherit from `idle`.** What it does not mention goes to `rest`, so repeat the blink and the breathing
  in every state that is awake. An expression replaces only the values it mentions, and lasts 1.6 s.
- **A step keeps what the previous ones did.** A gesture has to undo everything before it ends. To prepare what appears,
  start with a step of `ms: 0`.
- `voice` is only seen with `avatar.speak(text)`: the catalog page has a button for it. If it speaks, the mouth of
  `answering` stays almost closed, and the voice opens it.
- Every variable needs its value in `rest.vars`. They change as plain numbers: a hue from 42 to 335 goes through green and
  blue. Write the short way, `-25`.
- `rest` is not multiplied: if a part has `scale: 0.8` in `rest`, a pose that gives it a `scale` starts again from 1.
- `gaze` works only in `idle` and `listening`, and not during a gesture. In the other states, move the pupils with the
  pose: ahead and still, it looks absent.
- An arm that only turns crosses the face on its way up. Move it outwards (`x`) as well.
- With reduced motion each state is drawn once, with `t = 0`. It has to be understood like that.
- It does not turn one shape into another. For another mouth, draw both and change their `opacity`.

What makes it look alive:

- Nothing is ever completely still, but when idle it hardly moves: 2 or 3 units, 1 to 3 degrees, 3 to 5 seconds.
- **Give each `wave` a different duration**, or an `offset`. If everything goes at once, it looks like a machine.
- Each state changes the **silhouette** (tilts, shrinks, raises something), and not only the colour or the face.
- The faster, the more energy: `done` around 0.5 s, `sleeping` around 4 s.
- Before a jump it crouches, and on landing it squashes. Finish with `ease: 'bounce'`.
- Two or three `fidgets`, of less than 3 seconds and discreet: they repeat all day.

## 4. Look at it

If you started with `create`, all this is made: put the background it will really have in `main.ts`, and `npm run look`
draws `look.png`. Otherwise, make the catalog page (`index.html` with `<script type="module" src="./main.ts"></script>` in its body) and `main.ts`:

```ts
import { mountCatalogPage } from '@barymont/pet-engine/catalog-page';
import { Pip } from './pip';

// background: what it will really have behind, also in look.png and in the tests
mountCatalogPage({ ...Pip, title: 'Pip', background: '#fff' });
```

and `look.mjs`, which draws every animation in one image, a row for each one and a column for each moment:

```js
import { contactSheet } from '@barymont/pet-engine/testing';
import { Pip } from './pip.ts';

// root: the folder of the catalog page. only: ['hop'] to look at some of them
await contactSheet({
  ...Pip,
  root: '.',
  port: 5199,
  outFile: 'look.png',
  only: process.argv.slice(2),
});
```

(Node needs the `.ts` in the imports of what it reads: `pip.ts` and what `pip.ts` imports. For TypeScript to accept it,
`allowImportingTsExtensions` and `noEmit` in `tsconfig.json`.)

It needs `vite` and `@playwright/test` in the dev dependencies, and Chromium (`npx playwright install chromium`). If
Chromium does not start because system libraries are missing, run it in Playwright's Docker image of the same version:

```
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/work -w /work --ipc=host \
  mcr.microsoft.com/playwright:v<version>-noble node look.mjs
```

Run `node look.mjs` and **open `look.png`**. For each row, ask:

1. Covering the name, would I know what it is doing?
2. Is there any gap between parts, anything cut off at the edge, or anything showing that should be hidden?
3. Is the drawing good, or only correct? Proportions, eyes, colour, and that one thing of its own. Look at it larger:
   `node look.mjs idle`.
4. Do the columns of a row change? If not, it is frozen. Does the gesture end as it started?
5. In the last column, at 48 px, is it still recognised, and are the states still told apart?

That all the rows blink in the same column is normal: time and chance are fixed so that two sheets can be compared.

Fix it and look again, until you would show it to someone. It usually takes three or more rounds, and the first ones are
for the drawing: poses do not save a poor drawing. For a fast gesture, give `moments` closer together:
`moments: [0, 100, 200, 300, 400, 600]`. At the end, look once with `reducedMotion: true`: each state has to be understood
without moving.

## 5. Finish

- Type check it (`npx tsc --noEmit`): the names of parts, states and gestures are checked.
- If the project has tests, add `catalogTests` (`@barymont/pet-engine/testing`), with its screenshots.
- Put it where it goes: `<pip-avatar input="#message" aria-label="…">`, or in React
  `createAvatarComponent(() => import('./pip').then((module) => module.Pip))`. Change its `state` with what happens in the
  product.
- If it is for an AI chat, read `docs/chat.md` in the repository of the engine: which state goes with what, and the voice.
- To show something while it loads, `recordStills` (`/testing`) saves each state as a still SVG image.
- Tell them that it is for one or a few on a page: in a list, the still image.
- Delete `look.mjs` and `look.png` if the project does not keep them.
- Show the picture, say how to open the catalog page and what you did not check.

If something does not fit in poses but the rest does (a line that bends, sparks), keep the poses and add `onFrame`, with only
that. If nothing fits (canvas, Lottie, an animation already made with GSAP), use `defineCustomAvatar`. Both are in the README
of the package.

There are three complete examples, each one a drawing and its poses, in
https://github.com/Barymont/barymont-pet-engine/tree/main/example: a robot (Nox), a chameleon (Camo)
and a night moth (Luma).
