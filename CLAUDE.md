# @barymont/pet-engine

Makes animated avatars from an SVG and a list of poses (`defineAvatar`), as a web component and a React component. Under
it, `defineCustomAvatar` does the same with a *renderer* written by hand. What does not depend on one drawing lives here; each avatar lives in its own repository and depends on this package. `README.md` explains how to
use it; this file, how it is made and what not to break.

**This repository is public.** Nothing internal goes in it: no names of private projects, ticket numbers, paths or tokens. Private notes
go in `CLAUDE.local.md`, which git ignores.

## Decisions

- **No runtime dependencies.** Everything else is an optional peer left out of the build: React (only for `/react`) and
  `vite`, `@playwright/test`, `sharp` (only for `/testing`).
- **No GSAP**: the `/gsap` helpers take the avatar's own GSAP and type it as `any`, because its types are not a dependency.
  They have no tests of their own here.
- **`defineAvatar` is the way in** and its measure is the examples: they have to be doable with poses alone. Before adding a field,
  try to say it with what there is. `defineCustomAvatar` is for what is not an SVG or brings its own animation.
- **The skill is documentation**: a change in `defineAvatar` or in the tools goes in `skills/create-avatar/SKILL.md` in the
  same change. After a big one, try it with a new avatar. `claude plugin validate .` checks its packaging.
- **Public API**: `AvatarDefinition`, `Pose`, `Renderer`, `RendererOptions`, `CustomAvatarDefinition`, `Scene`, `AvatarElement`, `AvatarProps`, the `pet-engine` command and the element's
  behaviour. In 0.x, breaking any of it is a minor version; from 1.0.0 on, a major one. 1.0.0 comes out once at least
  two avatars use the engine.
- **Lint and format**: oxlint with types (`correctness` as errors) and oxfmt (Prettier compatible, 120 columns). In
  interfaces, functions that get destructured are properties (`open: (…) => …`), not methods.
- **No hosted demo**: the README shows the example with its animations. Its images and links are whole addresses, because npm shows it
  too and does not always find the relative ones.
- **Publishing** goes to npm from `publish.yml`, with trusted publishing and no stored token. release-please decides the
  version and writes `CHANGELOG.md` from the commit messages, so they are [conventional](https://www.conventionalcommits.org):
  `feat:`, `fix:`, and `feat!:` for what breaks something. Neither is edited by hand.
- **Actions are pinned to a commit**, with the version next to it, and Dependabot updates them (and, once a month, the development tools, except `@playwright/test`, which goes with its Docker image). A new one goes in the same
  way: `uses: owner/action@<commit> # v1.2.3`.
- **Browsers**: the engine's tests run in Chromium, Firefox and WebKit. Screenshots are compared only in Chromium.
- **Relative imports carry `.js`**: they go as they are to the `.d.ts`, and without it Node does not find the types.

## Structure

| Path | What it is |
|------|------------|
| `src/define-avatar.ts` | `defineAvatar` and `wave`, `loop` and `blink`: poses as data, and the renderer that moves them |
| `src/gaze.ts` | `createGaze`: where to look (cursor, text box, around), for any renderer |
| `src/define-custom-avatar.ts` | `defineCustomAvatar` and the types: the behaviour, with any renderer |
| `src/index.ts` | Exports the three |
| `src/voice.ts` | `speak`: how loud it is speaking, from a sound (Web Audio) or made up from a text. The renderer asks for it on every frame |
| `src/shadow.ts` | Puts the drawing in the shadow root in a way that a strict Content-Security-Policy accepts |
| `src/react.tsx` | `createAvatarComponent`, `AvatarHandle`, `AvatarProps`, and `AvatarAttributes` for JSX. The build puts `'use client'` at the top of it (`vite.config.ts`) |
| `src/gsap.ts` | `trackAnimations`, `setFrameRate`, `changesOnly` |
| `src/catalog-page.ts` | `mountCatalogPage`: the demo page and its capture mode |
| `src/testing.ts` | For Node and `@playwright/test`: `avatarTestConfig`, `test` (with the `open` fixture), `catalogTests`, `contactSheet`, `recordStills`, `recordAnimations` |
| `src/serve.ts` | The Vite server of the tests and recordings; Playwright starts it with its options in `AVATAR_SERVER` |
| `src/cli.ts` | The `pet-engine` command: `create` (only the avatar inside a project; a project for it anywhere else), `preview` and `check` |
| `src/preview.ts` | The page of `preview`. It has its own server, without Vite: the project may not have it, and nothing is written in it |
| `src/check-drawing.ts` | `checkDrawing`: the parts of an SVG and what will get in the way. It reads the tags, without a browser |
| `template/` | What `create` copies. `my-avatar`, `MyAvatar`, `my-project` and `ENGINE_VERSION` are replaced, and `gitignore` gets its dot (npm does not publish it with it) |
| `docs/chat.md` | How to connect an avatar to an AI chat, and to a voice |
| `docs/frameworks.md` | How to use an avatar in each framework |
| `test/` | The engine's tests. `avatar.ts` has three avatars with round numbers, for `defineAvatar`: one still, one that looks, fidgets and bounces, and one with `onFrame`. `fixture.ts` is an avatar that writes every call to its renderer in `window.log`. `node.spec.mjs` is what runs without a browser: the server, `checkDrawing` and the command, from `dist` |
| `example/` | Three avatars as different as possible, each in its folder and made as if it were in its own repository: Nox (a robot, dark, symmetrical), Camo (an animal, flat, in profile) and Luma (a moth, full of detail, made by the skill). `chat/` is Luma as the face of an assistant. They import `@barymont/pet-engine`, which `tsconfig.json` and `example/vite.config.ts` point to `src` |
| `skills/create-avatar/` | The skill that makes avatars with the engine. `.claude-plugin/` makes this repository a plugin, that a marketplace can list, and `.claude/skills/` links to it for whoever works here |
| `docs/animations/` | The README's animations, in WebP (`pnpm record`) |
| `release-please-config.json`, `.release-please-manifest.json` | How versions go up, and the current one. release-please writes the second |

## How it works (what has to be kept)

- `defineAvatar` turns each pose into a flat list (`'eyes.scaleY'`) and every frame computes: the expression, or the
  state, or `rest`, or as drawn. On a change it goes from what is drawn at that moment to the new pose in 350 ms; from
  then on it follows the values exactly, so a `loop` can jump. A gesture writes on top, and when it ends or is cut it
  goes back the same way. Its time only runs while it is not paused.
- `gaze` is added to the pose's `x` and `y`, only in `idle` and `listening` and with no gesture on: everywhere else the
  pose says where it looks. A fidget is a gesture outside the queue, so that one that is asked for never waits for it.
- `onFrame` is the step between poses and a renderer: the avatar's code, after `paint`, on every frame it draws (30 per
  second when calm). Not while paused; with reduced motion, once on every change, with `still`. If it throws, it is not
  called again and the console says why once (an error on every frame would bury everything else).
- The avatar's names do the work: `listening` and `sleeping` are used if they exist. In Node it defines no element and
  only returns its catalogue, which is what the tests, the recordings and a server read.
- `defineCustomAvatar` puts `template` in the shadow root on connecting and calls `create` when the element has a size and the
  page has loaded: the renderer measures parts, and the `input` box may come later. What is asked before that is stored
  and applied on start.
- **Sleep, `busy` and text boxes belong to the engine**, with the states given in `states`. Activity is `pointerdown`,
  `keydown` or `mousemove` on the page. While busy it neither sleeps nor listens; while paused the count stops, and it
  starts again on resuming. The renderer only draws: `watch`, `keystroke` and `options.lastActivity()`.
- **Waking up**: with `states.wake`, a click while asleep. The click reaches the renderer first, which ignores it while
  asleep; awake, the click is the renderer's.
- **Accessibility**: without `aria-label`, `aria-hidden="true"`; with it, `role="img"`. It never touches what the page
  sets by itself.
- It pauses when not visible (IntersectionObserver); a manual `pause()` wins over that.
- `state` can be called (`avatar.state('done')`) or assigned (`avatar.state = 'done'`, what React 19 does).
- **Gestures**: one queue per element. With `needsCalm` they wait up to 4 s for one of `calmStates` and, if it does not
  come, they are not performed; a state change cuts them. On a cut, the renderer puts its own parts back. **Every promise
  settles**: one that throws answers `false` (and the error goes to the console) without stopping the queue; one asked of
  an avatar that does not start in 4 s (hidden) answers `false`; removing the avatar cuts the one playing and answers
  `false` to every one waiting.
- `defineAvatar` and `defineCustomAvatar` return the same `Avatar` (tag, event and names), which is what
  `createAvatarComponent`, the catalog page and the test tools take. `defineCustomAvatar` gets the names in `names`.
- **Server rendering**: importing the engine and rendering the React component touch neither `window` nor
  `customElements`. In Node, `defineCustomAvatar` defines nothing.
- **React**: `load` is called when painted; what is asked before is stored and, if it unmounts or fails to load, the
  gesture answers `false` (and so does every one after a failed load, which is tried again on the next mount). `size`,
  `sleepAfter`, `label`, `state` and `listensTo` change the element that is there: only reduced motion makes a new one. With reduced motion it is not loaded and `stillPose` is shown; without
  a `stillPose`, it is loaded and draws itself still. The setting is followed while the page is open.
- **Frames**: what costs is the browser painting the SVG, not computing the poses. While calm (`idle`, `listening` or
  `sleeping`, with nothing else going on) it draws 30 times per second, and all the avatars of the page in the same frames:
  out of step, the browser paints in every one. With 30 Lumas asleep, that was 33 % of the main thread instead of 23 %.
- **No inline styles**: the `<style>` of a template becomes a constructed sheet, shared by all its elements, and `style="…"`
  goes through the DOM. Trusted Types, through the `pet-engine` policy. `csp.spec.mjs` checks it.
- **Voice**: a media element can only be connected to Web Audio once, and connecting it while the page has not been touched,
  or if its sound is of another site without CORS, leaves it silent. In those cases it is not connected, and the mouth moves
  as with text.
- **Capture mode** (`?capture=kind:name`, `#capture`, `body[data-ready]`) is the contract between the page and the tools.

## Commands

```
pnpm dev                       # the examples, in the browser
pnpm build                     # dist: ESM and types
pnpm test                      # builds and tests the engine in the three browsers (Docker)
pnpm test:example              # the examples (Docker)
pnpm test --grep "sleep"       # only those
pnpm test --update-snapshots   # after a visual change made on purpose; review the images
pnpm record                    # builds and records (Docker)
pnpm check:package             # publint and attw on what is published (after a build)
pnpm lint                      # oxlint + oxfmt --check + tsc
pnpm format
```

When `@playwright/test` goes up, so does the image's tag, in `package.json` and `test.yml`, and the version in
`template/package.json`.

## Traps in the tests

- **Stopped clock**: time only advances with `page.clock.runFor`.
- **With the clock stopped, the browser does not repaint**: the size and visibility observers find out on the next
  `page.screenshot()`.
- **Never await a gesture's promise inside `evaluate`**: it hangs. Write it in `window` with `.then` and read it later.
- **A seed and a stopped clock are not enough for every load to be the same**; `stopTime` and `SAME_PAINT` do the rest:
  - Playwright's `performance.now` and `requestAnimationFrame` take their origin from the real time and move 1–2 ms
    between runs: they are replaced with ones tied to `Date.now`.
  - Chromium changes a few antialiasing pixels between runs: one raster thread, no partial raster.
  - The avatar has to be running before the clock advances: `untilRunning`.
  - Adding or removing a call to `Math.random` changes every number after it, and the screenshots with it.
- Animate with `requestAnimationFrame` or timers. CSS and Web Animations do not follow the stopped clock.
- The tests' Vite has its own cache (`cacheDir`, one for each port): with the usual one, running them leaves the page of an
  open `vite` blank.
- Vite with `hmr: false` and React pre-bundled: otherwise the React page reloads and never finishes.
- An error on the page fails the test when it ends (the `open` fixture).
- In the build, Vite rewrites `new URL(…, import.meta.url)`: paths in `testing.ts` use `node:path`.
- Every new test is checked by breaking on purpose what it tests.

## Ideas, not decided

- Reading the shapes of the mouth from the sound (visemes), and not only how loud it is.
