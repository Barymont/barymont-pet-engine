# @barymont/pet-engine

**Make an animated avatar from an SVG, without programming the animation**: the assistant in a chat, a product's mascot,
a character that reacts to what happens on the page.

You bring a drawing and say how it is in each situation: awake, listening, working, asleep. The engine moves it and gives
you a web component and a React component, with no runtime dependencies.

| | | | |
|:-:|:-:|:-:|:-:|
| <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/nox/state-idle.webp" width="200" alt="Nox: idle"><br>`idle` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/nox/state-working.webp" width="200" alt="Nox: working"><br>`working` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/nox/state-listening.webp" width="200" alt="Nox: listening"><br>`listening` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/nox/gesture-warp.webp" width="200" alt="Nox: warp"><br>`warp` |
| <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/camo/gesture-catchFly.webp" width="200" alt="Camo: catchFly"><br>`catchFly` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/camo/state-thinking.webp" width="200" alt="Camo: thinking"><br>`thinking` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/camo/state-hiding.webp" width="200" alt="Camo: hiding"><br>`hiding` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/camo/expression-surprised.webp" width="200" alt="Camo: surprised"><br>`surprised` |
| <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/luma/state-searching.webp" width="200" alt="Luma: searching"><br>`searching` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/luma/state-answering.webp" width="200" alt="Luma: answering"><br>`answering` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/luma/state-sleeping.webp" width="200" alt="Luma: sleeping"><br>`sleeping` | <img src="https://raw.githubusercontent.com/Barymont/barymont-pet-engine/main/docs/animations/luma/gesture-flare.webp" width="200" alt="Luma: flare"><br>`flare` |

These are **Nox**, **Camo** and **Luma**, the examples in [`example/`](https://github.com/Barymont/barymont-pet-engine/tree/main/example). Each one is a drawing
([Nox's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/nox/drawing.ts), [Camo's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/camo/drawing.ts), [Luma's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/luma/drawing.ts)) and a list of poses
([Nox's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/nox/nox.ts), [Camo's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/camo/camo.ts), [Luma's](https://github.com/Barymont/barymont-pet-engine/blob/main/example/luma/luma.ts)): there is no animation code.

Is it for the assistant of an AI chat? See [how to connect it](https://github.com/Barymont/barymont-pet-engine/blob/main/docs/chat.md).

> **Status: 0.x.** We build this for our own avatars and share it as it is, with no support commitment. The interface
> may change in any minor version until 1.0.0.

## What you need

- **An SVG with its parts separated.** Each thing that moves on its own (the eyes, an arm) has to be an element or a
  group with an `id`. In Figma, Illustrator or Inkscape, name the layers and export with ids. The engine does not draw
  for you.
- **A web project**, with any framework or with none. If you do not have one, the [command](#start) makes it.
- Knowing how to write a JavaScript object. You do not need to know about animation.

## What you get

| You say | The engine does |
|---|---|
| How each part is in each state | Moves from one to another smoothly |
| "From here to there, every 3 seconds" | The animation loop, and stops it when it is off the screen |
| A pose for `listening` | Listens to a text box and reacts to every key |
| Which parts look, and how far | Looks at the cursor, at what is being typed, or around |
| Which gestures it does when bored | Performs one now and then, never the same twice in a row |
| A pose for `sleeping` | Falls asleep when there is no activity and wakes up on a click |
| How its mouth is at its loudest | Opens it with the text as it arrives, or with the sound of a voice |
| The steps of a gesture | Performs them in order, queues them and cuts them if something more important happens |
| A little code of your own, for what poses cannot say | Runs it on every frame, and pauses it with the rest ([`onFrame`](#when-poses-are-almost-enough-onframe)) |
| Nothing | Reduced motion, screen readers, starting up and cleaning up |
| Nothing | The React component, and the tools to see it, test it and record it |

## Start

```
npx @barymont/pet-engine create my-avatar               # an avatar that already works, to change it
npx @barymont/pet-engine create my-avatar drawing.svg   # with your drawing: it blinks, looks and breathes
```

**In your project**, run it in any of its folders. It adds only the avatar, and says how to install the engine and use it:

```
src/components/my-avatar/
  avatar.ts    # how each part is in each state
  drawing.ts   # the drawing
  index.tsx    # the component, if you use React
```

These files are yours, to change them; the engine stays in `node_modules`. They go in `src/components`, `components` or `src`,
the first one your project has. To put them somewhere else, give the path: `create src/chat/my-avatar`.

To see each animation, and your changes as you save them, without adding anything else to your project:

```
npx @barymont/pet-engine preview src/components/my-avatar   # --background '#123' to see it on your colour
```

**Anywhere else**, or with `--standalone`, it makes a project for the avatar, with that same page, tests and still images. To
take it to your web, install the engine there and copy `avatar.ts` and `drawing.ts`. If TypeScript does not accept the import
of `./drawing.ts`, take the `.ts` out.

Is your SVG ready? This says which
parts it has and what will get in the way:

```
npx @barymont/pet-engine check drawing.svg   # or the drawing.ts that exports it
```

## Your first avatar

The same, by hand, to see how little there is to it.

**1.** Install it:

```
npm install @barymont/pet-engine
npm install -D vite
```

**2.** Create `avatar.js`, with the drawing and its poses:

```js
import { blink, defineAvatar, wave } from '@barymont/pet-engine';

const drawing = `
  <svg viewBox="0 0 100 100">
    <g id="body">
      <circle cx="50" cy="55" r="35" fill="#7c5cff"/>
      <g id="eyes" fill="white">
        <circle cx="38" cy="50" r="6"/>
        <circle cx="62" cy="50" r="6"/>
      </g>
      <path id="mouth" d="M40 68 Q50 76 60 68" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>
    </g>
  </svg>`;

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
```

**3.** Put it on a page. It is an HTML element, so it works with any framework or with none: here in
plain HTML and in React, and [here](https://github.com/Barymont/barymont-pet-engine/blob/main/docs/frameworks.md) in Next.js, Vue and Svelte, and without a bundler.

In plain HTML, `index.html`:

```html
<script type="module" src="./avatar.js"></script>

<my-avatar id="avatar" input="#message"></my-avatar>
<textarea id="message" placeholder="Type here and it listens"></textarea>
<button onclick="avatar.state = 'working'">Work</button>
<button onclick="avatar.expression('surprised')">Surprise</button>
<button onclick="avatar.state = 'idle'; avatar.gesture('jump')">Jump</button>
```

Run `npx vite` and open the address it prints.

Or as a React component (React 19):

```jsx
import { useRef, useState } from 'react';
import { createAvatarComponent } from '@barymont/pet-engine/react';

const MyAvatar = createAvatarComponent(() => import('./avatar').then((module) => module.MyAvatar));

export function Assistant() {
  const avatar = useRef(null);
  const [state, setState] = useState('idle');
  const [textBox, setTextBox] = useState(null);
  return (
    <>
      <MyAvatar ref={avatar} state={state} size={160} listensTo={textBox} />
      <textarea ref={setTextBox} placeholder="Type here and it listens" />
      <button onClick={() => setState('working')}>Work</button>
      <button onClick={() => avatar.current.expression('surprised')}>Surprise</button>
      <button
        onClick={() => {
          setState('idle');
          avatar.current.gesture('jump');
        }}
      >
        Jump
      </button>
    </>
  );
}
```

Either way, it breathes, blinks, follows the cursor, listens while you type, and falls asleep if you leave it alone for 20
seconds. A click wakes it up.

From here on, a more spectacular avatar is a better drawing and more poses.

## Let Claude make it

This repository includes a [skill](https://github.com/Barymont/barymont-pet-engine/blob/main/skills/create-avatar/SKILL.md) for Claude Code: it knows the engine, how to draw so
that it can be moved, and it looks at the result to fix it. It made Luma. Copy the `skills/create-avatar` folder into
`.claude/skills/` in your project and ask for your avatar:

> Make me an avatar for our support chat: a lighthouse keeper otter, with our colours.

## How it works

```
 YOUR PAGE                        THE ENGINE                      YOUR AVATAR
 decides when                     moves it                        is described with

 <my-avatar state="working">      transitions, loops, sleep,      a drawing (SVG)
 avatar.expression('surprised') ► listening, gesture queue,    ◄  its parts
 avatar.gesture('jump')           pausing, accessibility          a pose for each thing
```

There are three kinds of animation. You choose the names and how many there are:

| | What it is | How long it lasts |
|---|---|---|
| **State** | What it is doing | Until the next one |
| **Expression** | Changes on top of the state, such as its face | A moment (1.6 s, or what you say) |
| **Gesture** | Several poses, one after another | Until it finishes; you can wait for it |

Three states have a meaning for the engine, and the last two are optional:

- `idle`: the one it starts in and goes back to.
- `listening`: while someone types in its text box.
- `sleeping`: when there is no activity on the page.

## Describing poses

A **pose** says how each part is compared with how you drew it. What you do not mention stays as it is drawn.

| | |
|---|---|
| `x`, `y` | Moves it to the right and down, in units of the drawing |
| `rotate` | Turns it, in degrees |
| `scale`, `scaleX`, `scaleY` | Makes it bigger or smaller. `1` is as it is drawn |
| `opacity` | From `0`, invisible, to `1` |
| `spin` | Keeps it turning, in degrees per second |

Each value is a number or something that changes with time:

| | |
|---|---|
| `wave(-5, 5, 3)` | Goes from -5 to 5 and back, every 3 seconds. To breathe, float or swing |
| `loop(0, 50, 1)` | Goes from 0 to 50 and starts again, every second |
| `blink()` | For the `scaleY` of the eyes. It is irregular, like a real one |
| `(t) => …` | Your own, with the seconds since the state started |

### Everything you can define

| Field | |
|---|---|
| `tag` | The name of the element, with a hyphen. Each avatar on a page needs its own |
| `drawing` | The SVG, with a `<style>` if it needs one. Its ids and styles do not clash with the page |
| `parts` | The name of each part and its CSS selector. It turns and grows from its centre, or from another point: `{ select: '#arm', origin: [84, 60] }` |
| `states` | The pose of each state. `idle` is the only compulsory one |
| `expressions` | The pose of each expression |
| `gestures` | The steps of each gesture: a pose and how many `ms` it takes to get to it. It waits for `idle` or `listening`, and a state change cuts it. With `ease: 'bounce'`, a step goes a little too far and comes back. With `{ anytime: true, steps: […] }`, neither |
| `rest` | What every pose starts from, when it is not as you drew it. For example, what is hidden until a state shows it |
| `lasts` | States that end by themselves: `{ done: 2600 }` goes back to `idle` after 2.6 seconds |
| `gaze` | The parts that look and how far each one goes: `{ eyes: 6, face: 2 }`. At the cursor or around in `idle`, at the text in `listening` |
| `fidgets` | Gestures it performs by itself in `idle`, every 3 to 5 seconds: `['stretch', 'yawn']` |
| `keystroke` | The pose it jumps to on every key while listening |
| `voice` | How it is at its loudest while it speaks: `{ mouth: { scaleY: 1.8 } }`. See `speak` |
| `onFrame` | Your own code on every frame, for what poses cannot say. [Below](#when-poses-are-almost-enough-onframe) |

TypeScript knows your names: a part or a state with a typo is an error before you run it.

### Changing colours, or anything in CSS

`vars` are your own variables. They change smoothly, like everything else, and the drawing's CSS reads them. This is how
Nox changes colour with each state:

```js
drawing: `<style>.light { fill: hsl(var(--hue) 95% 62%) }</style><svg>…</svg>`,
rest: { vars: { hue: 188 } },
states: {
  idle: {},
  working: { vars: { hue: 275 } },
},
```

### When poses are almost enough: `onFrame`

For a line that bends, sparks or anything else that needs code, add `onFrame` and keep the poses for the rest. It is called
once for each avatar on the page, with its `<svg>`, and returns what to do on each frame, after the poses are drawn:

```js
onFrame: (svg) => {
  const antenna = svg.querySelector('#antenna');
  return ({ state, t, still }) => {
    // it bends more while it works, and stays straight when it is still
    const bend = still ? 0 : Math.sin(t * 6) * (state === 'working' ? 12 : 3);
    antenna.setAttribute('d', `M 50 20 Q ${50 + bend} 10 50 0`);
  };
},
```

Each frame gets the `state`, `t` (seconds since that state started), `elapsed` (seconds since the previous frame), `still`
and `voice` (how loud it is speaking, from 0 to 1). Pausing, reduced motion and the gesture queue are still the engine's:
while it is paused it is not called, and with reduced motion it is called once on every change, with `still` true. If it
fails, the console says why, once, it is not called again and the poses go on. Change only that `<svg>`: what you add to it goes when the
avatar does.

## Use an avatar

```html
<nox-avatar state="working" aria-label="Nox is working"></nox-avatar>
```

| Attribute | |
|---|---|
| `state` | The state it is in. Change it at any moment |
| `sleep-after` | Milliseconds without activity on the page until it falls asleep (default `20000`; `0`, never) |
| `input` | A CSS selector of the text box it listens to: `input="#message"` |
| `aria-label` | Its name for screen readers. Without it, they skip it |

| Method | |
|---|---|
| `state(name)` | Changes state, and repeats it if it was already in it. Assigning it (`avatar.state = 'done'`) is like the attribute |
| `expression(name, duration?)` | Changes its face for a moment |
| `gesture(name)` | Queues a gesture. Its promise gives `true` if it reached the end, and `false` if it was cut or not performed |
| `speak(what)` | Moves its mouth with a text, which can arrive in pieces, or with a sound that is playing (an `<audio>` or a `MediaStream`). `null`, quiet. [Examples](https://github.com/Barymont/barymont-pet-engine/blob/main/docs/chat.md#with-a-voice) |
| `listen(textBox)`, `unlisten(textBox)` | Listens to a text box, or stops |
| `keystroke()` | Asks for the reaction to a key |
| `busy(flag)` | While `true`, it neither falls asleep nor listens |
| `pause()`, `resume()` | Stops it by hand, even if it is visible |

It also has `current` and `paused`, to read. Every state change fires an event called like the element plus `-state`
(`nox-avatar-state`), with the state in `detail`. With reduced motion, gestures are not performed.

### The React component

`createAvatarComponent` makes it from your avatar ([example](#your-first-avatar)), and loads it the first time it is painted.

| Prop | |
|---|---|
| `state` | The state it is in |
| `size` | Its width, in pixels |
| `label` | Its name for screen readers. Without it, they skip it |
| `listensTo` | The text box it listens to |
| `sleepAfter` | Milliseconds without activity until it falls asleep |
| `stillPose` | The address of an image to show while it loads and, with reduced motion, always. `recordStills` makes one for each state. Without it, with reduced motion you see the avatar, still |
| `className` | The class of the element around it |

The state is a prop. Gestures and expressions happen once, so they are actions of the `ref`: `gesture(name)`,
`expression(name)` and `speak(what)`. In TypeScript, the `ref` is a `AvatarHandle`.

To write the tag yourself in TypeScript, see [how to declare it](https://github.com/Barymont/barymont-pet-engine/blob/main/docs/frameworks.md#typescript-with-any-of-them).

## See it, test it and record it

`defineAvatar` returns what your avatar can do, and these tools use it. They need `vite` and `@playwright/test` in your
dev dependencies; recording also needs `sharp`.

| Tool | What it gives you |
|---|---|
| `mountCatalogPage` (`/catalog-page`) | A page with a button for each animation and a box to type in. `background` is what your avatar will have behind, here and in the other tools ([example](https://github.com/Barymont/barymont-pet-engine/blob/main/example/nox/main.ts)) |
| `avatarTestConfig`, `catalogTests` (`/testing`) | A test for each animation: it runs without errors and looks like its saved screenshot. With `browsers: ['chromium', 'firefox', 'webkit']`, in the three; screenshots are compared only in Chromium ([config](https://github.com/Barymont/barymont-pet-engine/blob/main/example/playwright.config.ts), [tests](https://github.com/Barymont/barymont-pet-engine/blob/main/example/nox/test/nox.spec.ts)) |
| `contactSheet` (`/testing`) | One image with all the animations at several moments, to check them at a glance. With `only`, the ones you say, larger |
| `recordStills` (`/testing`) | Each state as a still SVG image, which needs nothing else: to show while the avatar loads, in an email or in a long list |
| `recordAnimations` (`/testing`) | An animated WebP of each animation, like the ones above ([example](https://github.com/Barymont/barymont-pet-engine/blob/main/example/record.mjs)) |

Time and `Math.random` are fixed, so if nothing changes, every screenshot and recording comes out the same. Make them always in
the same environment (we use Playwright's Docker image): fonts and antialiasing change between systems.

To see the three examples in your browser, clone the repository and, with the Node version in its `.nvmrc`, run `pnpm install`
and `pnpm dev`.

While the avatar loads, the page can show one of those still images. In plain HTML, put it inside; the avatar takes its
place:

```html
<my-avatar><img src="/stills/idle.svg" width="160" alt="" /></my-avatar>
```

## Performance

**Put one on a page, or a few. Not one in every row of a list.** Each avatar is an SVG that the browser paints again many
times per second, and that adds up:

| Avatars on the screen | Of the browser's main thread |
|---|---|
| 1 | 3 to 5 % |
| 10 | about 15 % |
| 30 | about 45 %: too much |

That is Luma, the most detailed example, in Chromium without a graphics card. Yours depends on its drawing and on the
computer.

The engine already does its part: it stops when it is off the screen or the tab is hidden, draws half the frames while it is
calm, and no more than it needs on 120 or 144 Hz screens. You can help it:

- **In lists and small sizes, use a still image** (`recordStills`), and the avatar only where someone is looking.
- Gradients instead of filters (shadows, blurs), which are computed again on every frame.
- Few points in each shape, and only the parts that move as separate parts.
- `pause()` while something heavier is going on.

## Security

It works with a strict Content-Security-Policy: it uses no inline styles or scripts. If yours limits Trusted Types, allow the
policy called `pet-engine`, and `'allow-duplicates'` if the page has avatars from more than one package:
`trusted-types pet-engine 'allow-duplicates'`.

## When poses are not enough: `defineCustomAvatar`

If a little code is enough, use [`onFrame`](#when-poses-are-almost-enough-onframe). If your avatar is not an SVG, or you
already animate it with GSAP, canvas or Lottie, `defineCustomAvatar` leaves the drawing and the movement to you, and keeps the rest: sleep, listening, the gesture queue, pausing and accessibility. `defineAvatar`
is built on it.

```ts
export const MyAvatar = defineCustomAvatar({
  tag: 'my-avatar',
  stateEvent: 'my-avatar-state',
  initialState: 'idle',
  // all of them, for the catalog page, the tests and the recordings
  names: { states: ['idle', 'listening', 'thinking', 'sleeping'], expressions: ['happy'] },
  // which of your states the engine uses by itself
  states: { idle: 'idle', listening: 'listening', sleeping: 'sleeping', wake: 'idle' },
  template: '<canvas></canvas>',
  create(root, host, options) {
    return { state, current, paused, watch, keystroke, expression, pause, resume, destroy };
  },
});
```

It returns the same as `defineAvatar`, so `createAvatarComponent`, the catalog page and the test tools take it in the same
way. `create` returns the **renderer**, which the engine calls:

| Member | When | What you do |
|---|---|---|
| `state(name)` | On every change that is asked for | Draw it and call `options.onChange(name)` |
| `current`, `paused` | At any moment | Getters: its state and whether it is paused |
| `watch(textBox)` | When it is given a text box | Keep it, if you want to look at it |
| `keystroke()` | On every key while listening | A small reaction |
| `expression(name, duration?)` | When the page asks for it | Change the face for a while |
| `pause()`, `resume()` | Off the screen, and back | Stop and carry on |
| `destroy()` | When it is removed | Stop everything |

In `options` you get the `state` to start in, the `input` text box or `null`, `onChange(state)` (call it on start and on
every change, also the ones the avatar makes by itself), `lastActivity()` and `voice()`, how loud it is speaking now, from 0
to 1. A gesture is
`{ needsCalm, perform(avatar, root, onDone) }`, and `perform` returns how to cut it halfway. The types explain each one.

To make it look at the cursor, at the text or around, call `createGaze(svg).look(points, textBox)` on every frame: it says
where to look from each point. It is what `gaze` uses.

With GSAP, `@barymont/pet-engine/gsap` has helpers to pause only this avatar's animations, share the frame rate and write
only what changes. They take your own `gsap`.

## Contributing

See [CONTRIBUTING.md](https://github.com/Barymont/barymont-pet-engine/blob/main/CONTRIBUTING.md). To report a vulnerability, see [SECURITY.md](https://github.com/Barymont/barymont-pet-engine/blob/main/SECURITY.md).

## License

[MIT](https://github.com/Barymont/barymont-pet-engine/blob/main/LICENSE)
