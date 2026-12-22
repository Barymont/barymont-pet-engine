/* An avatar from a drawing and its poses: you say how each part is in each state, and this is the renderer that moves
   it (transitions, loops, expressions, gestures, pausing and reduced motion). It is a defineCustomAvatar renderer like any other,
   so sleep, text boxes, the gesture queue and accessibility come from there. */
import {
  defineCustomAvatar,
  type Avatar,
  type AvatarElement,
  type Renderer,
  type RendererOptions,
  type Scene,
} from './define-custom-avatar.js';
import { createGaze, type Point } from './gaze.js';

/** A number, or one that changes with time: t, in seconds since the state started. See wave, loop and blink. */
export type Value = number | ((t: number) => number);

/** How a part is, compared with how it is drawn. */
export interface Move {
  /** to the right, in units of the drawing */
  x?: Value;
  /** down */
  y?: Value;
  /** degrees, clockwise */
  rotate?: Value;
  /** 1: as it is drawn */
  scale?: Value;
  scaleX?: Value;
  scaleY?: Value;
  /** 0: invisible; 1: visible */
  opacity?: Value;
  /** keeps turning, in degrees per second */
  spin?: Value;
}

/** The parts that change, and the variables (`vars`), which the drawing's CSS reads as `var(--name)`. */
export type Pose<P extends string = string, V extends string = string> = { [K in P]?: Move } & {
  vars?: { [K in V]?: Value };
};
/** A pose and how many milliseconds it takes to get to it. What it does not mention stays as in the previous step. With
 *  `ease: 'bounce'` it goes a little too far and comes back. */
export type Step<P extends string = string, V extends string = string> = Pose<P, V> & { ms: number; ease?: 'bounce' };

/** What onFrame gets on every frame. */
export interface Frame<S extends string = string> {
  state: S;
  /** seconds since that state started */
  t: number;
  /** seconds since the previous frame (0 when it is still) */
  elapsed: number;
  /** with reduced motion it is still: it is called once on every change, to draw it as it is */
  still: boolean;
  /** how loud it is speaking, from 0 to 1 */
  voice: number;
}

export interface AvatarDefinition<
  P extends string,
  V extends string,
  S extends string,
  E extends string,
  G extends string,
> {
  /** the name of the element, with a hyphen: 'my-avatar' */
  tag: string;
  /** an <svg>, with a <style> if it needs one */
  drawing: string;
  /** the parts that move: a name for each one and its CSS selector (if several elements match, they move together).
   *  They turn and grow from their centre, or from `origin`, a point of the drawing */
  parts: Record<P, string | { select: string; origin: readonly [x: number, y: number] }>;
  /** what the other poses start from, when it is not as it is drawn. Every variable has its value here */
  rest?: { [K in NoInfer<P>]?: Move } & { vars?: Record<V, number> };
  /** the pose of each state. `idle` is the one it starts in. If they exist, `listening` is used while someone types
   *  in its text box and `sleeping` when there is no activity */
  states: Record<S | 'idle', Pose<NoInfer<P>, NoInfer<V>>>;
  /** states that end by themselves and go back to idle, with how many milliseconds they last */
  lasts?: { [K in NoInfer<S>]?: number };
  /** poses on top of the state's, for a moment */
  expressions?: Record<E, Pose<NoInfer<P>, NoInfer<V>>>;
  /** the steps of each gesture. It waits for idle or listening, and changing state cuts it; with `anytime`, neither */
  gestures?: Record<
    G,
    readonly Step<NoInfer<P>, NoInfer<V>>[] | { anytime: true; steps: readonly Step<NoInfer<P>, NoInfer<V>>[] }
  >;
  /** gestures it performs by itself while it is idle, one every few seconds, so that it does not look frozen */
  fidgets?: readonly NoInfer<G>[];
  /** the parts that follow its gaze and how far each one goes, in units of the drawing: { eyes: 8, face: 3 }. While it
   *  is idle it looks at the cursor, or around; while listening, at what is being typed */
  gaze?: { [K in NoInfer<P>]?: number };
  /** it jumps to this pose on every key while listening, and comes back */
  keystroke?: Pose<NoInfer<P>, NoInfer<V>>;
  /** how it is at its loudest while it speaks (see speak): it goes between the state's pose and this one with the voice.
   *  Usually, only the mouth: { mouth: { scaleY: 1.5 } } */
  voice?: Pose<NoInfer<P>, NoInfer<V>>;
  /** code for what poses cannot say (particles, a line that bends…), after the poses are drawn. It is called once for
   *  each avatar on the page, with its <svg>, and returns what to do on each frame; keep in it what that avatar needs.
   *  It is not called while paused. Change only that <svg> */
  onFrame?: (svg: SVGSVGElement) => (frame: Frame<NoInfer<S> | 'idle'>) => void;
}

/** The element of an avatar, for querySelector to know its methods:
 *  `declare global { interface HTMLElementTagNameMap { 'my-avatar': ElementOf<typeof MyAvatar> } }` */
export type ElementOf<A extends Avatar> = A extends Avatar<infer S, infer E, infer G> ? AvatarElement<S, E, G> : never;

/** Goes from one value to another and back, smoothly, every so many seconds. `offset` (0 to 1) starts it later in the
 *  cycle, so that two parts do not move at once. */
export const wave =
  (from: number, to: number, seconds: number, offset = 0): Value =>
  (t) =>
    (from + to) / 2 + ((to - from) / 2) * Math.sin(2 * Math.PI * (t / seconds + offset));
/** Goes from one value to another and starts again, every so many seconds. */
export const loop =
  (from: number, to: number, seconds: number, offset = 0): Value =>
  (t) =>
    from + (to - from) * ((t / seconds + offset) % 1);
/** For the scaleY of the eyes: open (1), and closed for an instant once every so many seconds, not always at the same
 *  moment and sometimes twice in a row. */
export const blink =
  (seconds = 3.6): Value =>
  (t) => {
    // the same for the same moment, so that two eyes that are different parts blink at once
    const chance = Math.abs(Math.sin((Math.floor(t / seconds) + 1) * 12.9898) * 43758.5453) % 1;
    const since = (t % seconds) - seconds * (0.2 + 0.6 * chance);
    const closed = (since > 0 && since < 0.15) || (chance > 0.75 && since > 0.27 && since < 0.42);
    return closed ? 0.1 : 1;
  };

const TRANSITION_S = 0.35;
const EXPRESSION_MS = 1600;
const FIDGET_S = [3, 5.5];
/** how fast it turns to look: the larger, the faster */
const GAZE_SPEED = 9;
// what costs is the browser painting the whole drawing again. On fast screens (120, 144 Hz) it does not draw more than it
// needs, with some slack because frames do not arrive on the dot. When it is calm, half the frames are enough: the same
// ones for all the avatars of the page, so that the browser rests in the others
const FRAME_MS = 1000 / 60 - 4;
const calmFrame = (now: number) => Math.floor((now * 30) / 1000);
const CALM: readonly string[] = ['idle', 'listening', 'sleeping'];
const STYLE = '<style>:host{display:inline-block;width:160px}svg{display:block;width:100%;overflow:visible}</style>';
const DEFAULTS: Required<{ [K in keyof Move]: number }> = {
  x: 0,
  y: 0,
  rotate: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  spin: 0,
};

/** A pose as a flat list: 'eyes.scaleY', 'vars.hue'… */
type Flat = Record<string, Value>;
interface FlatStep {
  seconds: number;
  ease: (x: number) => number;
  pose: Flat;
}
const flatten = (pose: object = {}): Flat =>
  Object.fromEntries(
    Object.entries(pose)
      .filter(([, moves]) => typeof moves === 'object')
      .flatMap(([part, moves]) => Object.entries(moves as Flat).map(([name, value]) => [`${part}.${name}`, value])),
  );
const mapValues = <T, R>(record: Record<string, T>, change: (value: T) => R): Record<string, R> =>
  Object.fromEntries(Object.entries(record).map(([name, value]) => [name, change(value)]));
const at = (value: Value, t: number) => (typeof value === 'function' ? value(t) : value);
const round = (value: number) => Math.round(value * 1000) / 1000;
const smooth = (x: number) => x * x * (3 - 2 * x);
const bounce = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

export function defineAvatar<
  P extends string,
  S extends string,
  V extends string = never,
  E extends string = never,
  G extends string = never,
>(definition: AvatarDefinition<P, V, S, E, G>): Avatar<S | 'idle', E, G> {
  type State = S | 'idle';
  const { tag } = definition;
  const fail: (problem: string) => never = (problem) => {
    throw new Error(`${tag}: ${problem}`);
  };
  // a wrong name while using it does not break the page, but it has to be seen
  const check = (kind: string, name: string, known: object) => {
    if (name in known) return;
    console.warn(`${tag}: there is no ${kind} called "${name}". It has: ${Object.keys(known).join(', ') || 'none'}`);
  };
  const parts = Object.entries(definition.parts) as [
    string,
    string | { select: string; origin: readonly [number, number] },
  ][];
  const rest = flatten(definition.rest);
  const states = mapValues(definition.states as Record<string, object>, flatten);
  const expressions = mapValues((definition.expressions ?? {}) as Record<string, object>, flatten);
  const keystroke = flatten(definition.keystroke);
  const voice = flatten(definition.voice);
  const gestures = mapValues(
    (definition.gestures ?? {}) as Record<string, readonly Step[] | { anytime: true; steps: readonly Step[] }>,
    (gesture) => {
      const steps = 'steps' in gesture ? gesture.steps : gesture;
      return {
        anytime: 'steps' in gesture,
        steps: steps.map((step): FlatStep => ({
          seconds: step.ms / 1000,
          ease: step.ease === 'bounce' ? bounce : smooth,
          pose: flatten(step),
        })),
      };
    },
  );
  const lasts = (definition.lasts ?? {}) as Record<string, number | undefined>;
  const gaze = (definition.gaze ?? {}) as Record<string, number>;
  const fidgets = (definition.fidgets ?? []) as readonly string[];

  for (const [name] of parts) if (['vars', 'ms', 'ease'].includes(name)) fail(`a part cannot be called "${name}"`);
  if (!('idle' in states)) fail('it needs a state called "idle"');
  for (const name in lasts) if (!(name in states)) fail(`there is no state called "${name}"`);
  for (const part in gaze) if (!(part in definition.parts)) fail(`there is no part called "${part}"`);
  for (const name of fidgets) if (!(name in gestures)) fail(`there is no gesture called "${name}"`);
  for (const name in gestures) if (!gestures[name].steps.length) fail(`the gesture "${name}" has no steps`);
  const everyPose = [
    rest,
    keystroke,
    voice,
    ...Object.values(states),
    ...Object.values(expressions),
    ...Object.values(gestures).flatMap(({ steps }) => steps.map(({ pose }) => pose)),
  ];
  // only what some pose uses is computed and written
  const used = [...new Set(everyPose.flatMap((pose) => Object.keys(pose)))];
  const defaults = Object.fromEntries(
    used.map((key) => {
      const [part, name] = key.split('.');
      if (part === 'vars' && !(key in rest)) fail(`the variable "${name}" needs its value in rest.vars`);
      if (part !== 'vars' && !(part in definition.parts)) fail(`there is no part called "${part}"`);
      if (part !== 'vars' && !(name in DEFAULTS)) {
        fail(
          `"${name}" (part "${part}") is not something that can change. These are: ${Object.keys(DEFAULTS).join(', ')}`,
        );
      }
      return [key, rest[key] ?? DEFAULTS[name as keyof Move]];
    }),
  );

  const speaks = Object.keys(voice).length > 0;
  const variables = used.filter((key) => key.startsWith('vars.')).map((key) => [key, `--${key.slice(5)}`]);

  // how each gesture reaches the renderer of its element
  const players = new WeakMap<ShadowRoot, (steps: FlatStep[], onDone: () => void) => () => void>();

  function create(root: ShadowRoot, _: HTMLElement, options: RendererOptions<State>): Renderer<State, E> {
    const svg = root.querySelector('svg') ?? fail('the drawing has no <svg>');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let still = reducedMotion.matches;
    const pieces = parts.map(([name, part]) => {
      const { select, origin } = typeof part === 'string' ? { select: part, origin: undefined } : part;
      const elements = [...root.querySelectorAll(select)].map((element) => {
        if (!(element instanceof SVGGraphicsElement)) {
          fail(
            `"${select}" (part "${name}") matches a <${element.nodeName}>, which is not drawn. Is there another one with the same name?`,
          );
        }
        const box = element.getBBox();
        const [x, y] = origin ?? [box.x + box.width / 2, box.y + box.height / 2];
        // the transform it is drawn with is kept
        return { element, x, y, own: element.getAttribute('transform') ?? '' };
      });
      if (!elements.length) fail(`nothing in the drawing matches "${select}" (part "${name}")`);
      return {
        name,
        elements,
        // what it is called in the flat list
        keys: Object.fromEntries(Object.keys(DEFAULTS).map((move) => [move, `${name}.${move}`])),
        fades: used.includes(`${name}.opacity`),
        moves: name in gaze || used.some((key) => key.startsWith(`${name}.`)),
        // from where it looks, how far it goes and where it is now
        eye: [0, 1].map((axis) => elements.reduce((sum, { x, y }) => sum + [x, y][axis], 0) / elements.length),
        reach: gaze[name] ?? 0,
        gazeX: 0,
        gazeY: 0,
      };
    });
    const written = new Map<string, string>();
    const looking = definition.gaze ? createGaze(svg) : null;
    const eyes = pieces.filter(({ reach }) => reach);
    // the avatar's own code: if it fails, also when it is prepared, it says why once and the poses go on without it
    let everyFrame: ReturnType<NonNullable<typeof definition.onFrame>> | undefined;
    const attempt = (run: () => void) => {
      try {
        run();
      } catch (error) {
        everyFrame = undefined;
        console.error(`${tag}: onFrame failed, and it is not called again:`, error);
      }
    };
    attempt(() => (everyFrame = definition.onFrame?.(svg)));
    const frameCode = (elapsed: number) =>
      attempt(() =>
        everyFrame?.({ state: current, t: still ? 0 : time - stateSince, elapsed, still, voice: options.voice() }),
      );
    let textBox = options.input;

    let current = options.state;
    let expression: Flat = {};
    let gesture: {
      steps: FlatStep[];
      held: Flat;
      from: Record<string, number>;
      since: number;
      /** it started by itself: anything that is asked for cuts it */
      fidget: boolean;
      onDone: () => void;
    } | null = null;
    let nextFidget = Infinity;
    let lastFidget = '';
    // what is drawn now, and what it was when the last transition started
    const look: Record<string, number> = mapValues(defaults, (value) => at(value, 0));
    let from = { ...look };
    const turned: Record<string, number> = {};
    // in seconds, and only while it is not paused
    let time = 0;
    let stateSince = 0;
    let moveSince = -TRANSITION_S;
    let last = 0;
    let frame = 0;
    /** it is doing something, and not only breathing */
    let busy = true;
    let paused = false;
    let stateTimer: number | undefined;
    let expressionTimer: number | undefined;

    const write = (key: string, text: string, put: () => void) => {
      if (written.get(key) === text) return;
      written.set(key, text);
      put();
    };
    const paint = () => {
      for (const [key, property] of variables) {
        const text = String(round(look[key]));
        write(key, text, () => svg.style.setProperty(property, text));
      }
      for (const { name, elements, keys, fades, moves, gazeX, gazeY } of pieces) {
        if (!moves) continue;
        const scale = look[keys.scale] ?? 1;
        const turn = round((look[keys.rotate] ?? 0) + (turned[name] ?? 0));
        const size = `${round(scale * (look[keys.scaleX] ?? 1))} ${round(scale * (look[keys.scaleY] ?? 1))}`;
        const [right, down] = [round((look[keys.x] ?? 0) + gazeX), round((look[keys.y] ?? 0) + gazeY)];
        const text = `${right} ${down} ${turn} ${size}`;
        write(name, text, () => {
          for (const { element, x, y, own } of elements) {
            const place = `translate(${round(x + right)} ${round(y + down)}) rotate(${turn}) scale(${size}) translate(${-x} ${-y})`;
            element.setAttribute('transform', `${own} ${place}`.trim());
          }
        });
        if (!fades) continue;
        const opacity = String(round(look[keys.opacity]));
        write(keys.opacity, opacity, () => {
          for (const { element } of elements) element.setAttribute('opacity', opacity);
        });
      }
    };
    /** Starts a transition from what is drawn now. */
    const move = () => {
      from = { ...look };
      moveSince = time;
      busy = true;
    };
    const compute = () => {
      const t = still ? 0 : time - stateSince;
      const near = still ? 1 : smooth(Math.min(1, (time - moveSince) / TRANSITION_S));
      for (const key of used) {
        const target = at(expression[key] ?? states[current]?.[key] ?? defaults[key], t);
        look[key] = from[key] + (target - from[key]) * near;
      }
      while (gesture) {
        const [step] = gesture.steps;
        const done = step.seconds ? Math.min(1, (time - gesture.since) / step.seconds) : 1;
        for (const key in gesture.held) look[key] = at(gesture.held[key], t);
        for (const key in step.pose) {
          look[key] = gesture.from[key] + (at(step.pose[key], t) - gesture.from[key]) * step.ease(done);
        }
        if (done < 1) return;
        gesture.held = { ...gesture.held, ...step.pose };
        gesture.since += step.seconds;
        gesture.from = { ...look };
        gesture.steps = gesture.steps.slice(1);
        if (gesture.steps.length) continue;
        const { onDone } = gesture;
        gesture = null;
        move();
        onDone();
      }
    };
    /** Opens its mouth as much as it is heard. */
    const speak = () => {
      if (!speaks) return false;
      const level = current === 'sleeping' ? 0 : options.voice();
      if (level) for (const key in voice) look[key] += (at(voice[key], time - stateSince) - look[key]) * level;
      return level > 0;
    };
    /** Looks at something while it is calm. In the other states and in the gestures, where the pose says. */
    const lookAround = (elapsed: number) => {
      if (!looking) return;
      const calm = !gesture && (current === 'idle' || current === 'listening');
      const directions = calm
        ? looking.look(
            eyes.map(({ eye }) => eye as unknown as Point),
            current === 'listening' ? textBox : undefined,
          )
        : [];
      const near = 1 - Math.exp(-GAZE_SPEED * elapsed);
      eyes.forEach((piece, i) => {
        const [x, y] = directions[i] ?? [0, 0];
        piece.gazeX += (x * piece.reach - piece.gazeX) * near;
        piece.gazeY += (y * piece.reach - piece.gazeY) * near;
      });
    };
    const perform = (steps: FlatStep[], fidget: boolean, onDone: () => void) => {
      if (gesture) move(); // what it had moved comes back little by little
      gesture = { steps, held: {}, from: { ...look }, since: time, fidget, onDone };
      busy = true;
      return gesture;
    };
    const planFidget = () => {
      nextFidget = time + FIDGET_S[0] + (FIDGET_S[1] - FIDGET_S[0]) * Math.random();
    };
    const fidget = () => {
      if (!fidgets.length || current !== 'idle' || time < nextFidget) return;
      planFidget();
      if (gesture || Object.keys(expression).length) return;
      const others = fidgets.filter((name) => name !== lastFidget);
      const choices = others.length ? others : fidgets;
      lastFidget = choices[Math.floor(Math.random() * choices.length)];
      perform(gestures[lastFidget].steps, true, planFidget);
    };
    const tick = (now: number) => {
      // a long gap (a hidden tab) does not make it jump
      frame = requestAnimationFrame(tick);
      if (busy ? now - last < FRAME_MS : calmFrame(now) === calmFrame(last)) return;
      const elapsed = Math.min((now - last) / 1000, 0.1);
      last = now;
      time += elapsed;
      fidget();
      compute();
      const loud = speak();
      lookAround(elapsed);
      for (const { name } of pieces) {
        const speed = look[`${name}.spin`];
        if (speed) turned[name] = ((turned[name] ?? 0) + speed * elapsed) % 360;
      }
      paint();
      frameCode(elapsed);
      busy = loud || gesture !== null || time - moveSince < TRANSITION_S || !CALM.includes(current);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (!still) frame = requestAnimationFrame(tick);
    };
    /** Goes to the pose it has to be in now. With reduced motion there is no loop: it is drawn once, already there. */
    const change = () => {
      move();
      if (!still) return;
      compute();
      paint();
      frameCode(0);
    };
    const setState = (state: State) => {
      check('state', state, states);
      window.clearTimeout(stateTimer);
      window.clearTimeout(expressionTimer);
      expression = {};
      if (gesture?.fidget) gesture = null;
      if (fidgets.length) planFidget();
      current = state;
      stateSince = time;
      const ms = lasts[state];
      if (ms) stateTimer = window.setTimeout(() => setState('idle'), ms);
      change();
      options.onChange(state);
    };

    const follow = () => {
      still = reducedMotion.matches;
      cancelAnimationFrame(frame);
      if (still) {
        // nobody is left waiting for the gesture
        const onDone = gesture?.onDone;
        gesture = null;
        change();
        onDone?.();
      } else if (!paused) start();
    };
    reducedMotion.addEventListener('change', follow);

    players.set(root, (steps, onDone) => {
      const playing = perform(steps, false, onDone);
      return () => {
        if (gesture !== playing) return;
        gesture = null;
        move();
      };
    });
    setState(current);
    // it starts already in its pose, without a transition
    moveSince = time - TRANSITION_S;
    compute();
    paint();
    frameCode(0);
    start();
    return {
      state: setState,
      get current() {
        return current;
      },
      get paused() {
        return paused;
      },
      watch(box) {
        textBox = box;
      },
      keystroke() {
        if (still) return;
        for (const key in keystroke) look[key] = at(keystroke[key], 0);
        move();
      },
      expression(name, duration = EXPRESSION_MS) {
        check('expression', name, expressions);
        window.clearTimeout(expressionTimer);
        expression = expressions[name] ?? {};
        change();
        expressionTimer = window.setTimeout(() => {
          expression = {};
          change();
        }, duration);
      },
      pause() {
        paused = true;
        cancelAnimationFrame(frame);
      },
      resume() {
        if (!paused) return;
        paused = false;
        start();
      },
      destroy() {
        cancelAnimationFrame(frame);
        window.clearTimeout(stateTimer);
        window.clearTimeout(expressionTimer);
        looking?.destroy();
        reducedMotion.removeEventListener('change', follow);
      },
    };
  }

  const has = (name: string) => name in states;
  const listening = (has('listening') ? 'listening' : 'idle') as State;
  const stateEvent = `${tag}-state`;
  const avatar = defineCustomAvatar<State, E, G>({
    tag,
    stateEvent,
    initialState: 'idle',
    names: { states: Object.keys(states) as State[], expressions: Object.keys(expressions) as E[] },
    states: { idle: 'idle', listening, sleeping: has('sleeping') ? ('sleeping' as State) : undefined, wake: 'idle' },
    template: STYLE + definition.drawing,
    create,
    gestures: {
      calmStates: ['idle', listening],
      scenes: mapValues(gestures, ({ anytime, steps }): Scene<State, E, G> => ({
        needsCalm: !anytime,
        perform: (_, root, onDone) => players.get(root)?.(steps, onDone) ?? (() => {}),
      })) as Partial<Record<G, Scene<State, E, G>>>,
    },
  });
  return { ...avatar, speaks };
}
