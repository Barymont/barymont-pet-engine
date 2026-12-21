/* The test avatar: a circle whose renderer writes down every call in window.log, with no animation library. Its two
   gestures draw a square (wave, waits for calm) or a dot (ping, does not) and finish with a timer. */
import { defineCustomAvatar, type Renderer, type RendererOptions, type Scene } from '../src/index';

export type S = 'idle' | 'listening' | 'sleeping' | 'busy' | 'happy';
export type E = 'smile';
export type G = 'wave' | 'ping';

const w = window as unknown as { log: string[]; lastActivity: () => number };
w.log ??= [];
const log = (entry: string) => w.log.push(entry);
const SVG_NS = 'http://www.w3.org/2000/svg';
const TEMPLATE =
  '<style>:host{display:inline-block;width:100px}svg{display:block;width:100%}</style>' +
  '<svg viewBox="0 0 10 10"><circle id="body" cx="5" cy="5" r="5"/></svg>';

function create(root: ShadowRoot, _: HTMLElement, options: RendererOptions<S>): Renderer<S, E> {
  const body = root.getElementById('body')!;
  let current = options.state,
    paused = false;
  const set = (s: S) => {
    current = s;
    body.dataset.state = s;
    options.onChange(s);
  };
  log(`create:${options.state}:${options.input?.id ?? ''}`);
  w.lastActivity = () => options.lastActivity();
  // a change the avatar makes by itself; asleep, it ignores the click: the engine wakes it up
  body.addEventListener('click', () => {
    if (current !== 'sleeping') set('happy');
  });
  set(options.state);
  return {
    state(s) {
      log(`state:${s}`);
      set(s);
    },
    get current() {
      return current;
    },
    get paused() {
      return paused;
    },
    watch(box) {
      log(`watch:${box.id}`);
    },
    keystroke() {
      log('keystroke');
    },
    expression(e) {
      log(`expression:${e}`);
    },
    pause() {
      if (!paused) log('pause');
      paused = true;
    },
    resume() {
      if (paused) log('resume');
      paused = false;
    },
    destroy() {
      log('destroy');
    },
  };
}

function drawing(id: string, ms: number): Scene<S, E, G>['perform'] {
  return (_, root, onDone) => {
    const part = document.createElementNS(SVG_NS, 'rect');
    part.id = id;
    for (const [name, value] of [
      ['width', '4'],
      ['height', '4'],
      ['fill', 'red'],
    ])
      part.setAttribute(name, value);
    root.querySelector('svg')!.append(part);
    const timer = setTimeout(() => {
      part.remove();
      onDone();
    }, ms);
    return () => {
      clearTimeout(timer);
      part.remove();
    };
  };
}

const definition = {
  stateEvent: 'test-state',
  initialState: 'idle',
  names: { states: ['idle', 'listening', 'sleeping', 'busy', 'happy'], expressions: ['smile'] },
  template: TEMPLATE,
  create,
  gestures: {
    scenes: {
      wave: { needsCalm: true, perform: drawing('wave', 1000) },
      ping: { needsCalm: false, perform: drawing('ping', 1000) },
    },
    calmStates: ['idle', 'listening'],
  },
} as const;

export const TestAvatar = defineCustomAvatar<S, E, G>({
  ...definition,
  tag: 'test-avatar',
  states: { idle: 'idle', listening: 'listening', sleeping: 'sleeping', wake: 'idle' },
});
// without a sleeping state: it never falls asleep (and without wake, a click does not wake it)
defineCustomAvatar<S, E, G>({
  ...definition,
  tag: 'insomniac-avatar',
  states: { idle: 'idle', listening: 'listening' },
});
