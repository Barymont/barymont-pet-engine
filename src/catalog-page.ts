/* The catalog page of an avatar (@barymont/pet-engine/catalog-page): a button for each state, expression and gesture, a box to
   type in, and the capture mode the tests and the recordings use (@barymont/pet-engine/testing).

   Capture mode, ?capture=kind:name (kind: state, expression or gesture): only one avatar, in #capture, with sleep-after="0".
   For a state, it starts in it; for the rest, it starts in calmState and asks for the expression or gesture 800 ms
   after its first state. When it has asked, body gets data-ready="yes". */
import type { AvatarElement } from './index.js';

export interface CatalogPageOptions {
  /** the avatar's element tag, e.g. 'nox-avatar' (the module that defines it must be loaded) */
  tag: string;
  /** the event it fires on every state change, e.g. 'nox-state' */
  stateEvent: string;
  /** the page's heading and the avatar's name */
  title: string;
  states: readonly string[];
  expressions: readonly string[];
  gestures: readonly string[];
  /** the state the avatar waits in before an expression or a gesture, in capture mode */
  calmState: string;
  /** the state of the avatar on the normal page (default: the avatar's initialState) */
  initialState?: string;
  /** it has a voice: a button to see it speak */
  speaks?: boolean;
  /** links under the heading, e.g. to the React page */
  links?: readonly { href: string; text: string }[];
  /** what the avatar will have behind, here and in the tests, the recordings and contactSheet (any CSS background) */
  background?: string;
  /** the colour of the pressed and hovered buttons */
  accent?: string;
}

const WAIT_AFTER_START_MS = 800;
const STYLE = `
  :root { --ink: #0e1826; --muted: #5b6577; --border: #e7eaf0; --surface: #f7f8fb; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; color: var(--ink); background: #fff; }
  main { display: grid; grid-template-columns: minmax(260px, 420px) 1fr; gap: 32px; max-width: 1100px; margin: 0 auto; padding: 32px 16px; }
  .stage { position: sticky; top: 32px; align-self: start; display: grid; justify-items: center; gap: 12px; padding: 24px; border: 1px solid var(--border); border-radius: 16px; background: var(--behind, var(--surface)); }
  .stage > :first-child { width: 100%; max-width: 320px; }
  .stage output { padding: 2px 10px; border-radius: 999px; color: var(--muted); background: var(--surface); font-size: 0.9rem; }
  .stage output:empty { visibility: hidden; }
  h1 { margin: 0 0 4px; font-size: 1.4rem; }
  h2 { margin: 24px 0 8px; font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  button { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 999px; background: #fff; color: var(--ink); font: inherit; cursor: pointer; }
  button:hover, button:focus-visible { border-color: var(--accent); }
  button[aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #fff); }
  textarea { width: 100%; min-height: 80px; padding: 10px; border: 1px solid var(--border); border-radius: 12px; font: inherit; }
  body.capture { display: grid; place-items: center; min-height: 100vh; }
  body.capture main { display: none; }
  #capture { display: none; }
  body.capture #capture { display: block; width: 240px; padding: 20px; background: var(--behind, #fff); }
  @media (max-width: 720px) { main { grid-template-columns: 1fr; } .stage { position: static; } }
`;

function buttons(holder: HTMLElement, names: readonly string[], onPress: (name: string) => void): void {
  for (const name of names) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => onPress(name));
    holder.append(button);
  }
}

function section(parent: HTMLElement, heading: string): HTMLDivElement {
  const h2 = document.createElement('h2');
  h2.textContent = heading;
  const holder = document.createElement('div');
  holder.className = 'buttons';
  parent.append(h2, holder);
  return holder;
}

export function mountCatalogPage(options: CatalogPageOptions): void {
  const { tag, stateEvent, title } = options;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  document.documentElement.style.setProperty('--accent', options.accent ?? '#1eaeb3');
  if (options.background) document.documentElement.style.setProperty('--behind', options.background);
  const capture = document.createElement('div');
  capture.id = 'capture';
  document.body.append(capture);

  const spec = new URLSearchParams(location.search).get('capture');
  if (spec !== null) return startCapture(options, spec, capture);

  const main = document.createElement('main');
  const stage = document.createElement('section');
  stage.className = 'stage';
  stage.setAttribute('aria-label', title);
  const avatar = document.createElement(tag) as AvatarElement;
  avatar.id = 'avatar';
  avatar.setAttribute('sleep-after', '0');
  if (options.initialState !== undefined) avatar.setAttribute('state', options.initialState);
  const output = document.createElement('output');
  output.setAttribute('aria-live', 'polite');
  stage.append(avatar, output);

  const list = document.createElement('section');
  const h1 = document.createElement('h1');
  h1.textContent = title;
  const intro = document.createElement('p');
  intro.textContent = `Each button plays the animation on the ${title} on the left. `;
  for (const { href, text } of options.links ?? [])
    intro.append(Object.assign(document.createElement('a'), { href, textContent: text }), ' ');
  list.append(h1, intro);
  const states = section(list, 'States');
  buttons(states, options.states, (name) => avatar.state(name));
  buttons(section(list, 'Expressions'), options.expressions, (name) => avatar.expression(name));
  buttons(section(list, 'Gestures'), options.gestures, (name) => void avatar.gesture(name));
  if (options.speaks) {
    const text = 'A text long enough to see how its mouth moves while it reads it aloud';
    buttons(section(list, 'Voice'), ['speak'], () => avatar.speak(text));
  }
  const h2 = document.createElement('h2');
  h2.textContent = 'Listening';
  const box = Object.assign(document.createElement('textarea'), {
    id: 'textBox',
    placeholder: `Type here and ${title} reacts to every key`,
  });
  list.append(h2, box);
  main.append(stage, list);
  document.body.prepend(main);

  avatar.addEventListener(stateEvent, (event) => {
    const state = (event as CustomEvent<string>).detail;
    output.textContent = `State: ${state}`;
    states
      .querySelectorAll('button')
      .forEach((button) => button.setAttribute('aria-pressed', String(button.textContent === state)));
  });
  avatar.listen(box);
}

function startCapture(options: CatalogPageOptions, spec: string, holder: HTMLElement): void {
  const [kind, name] = spec.split(':');
  document.body.classList.add('capture');
  const avatar = document.createElement(options.tag) as AvatarElement;
  avatar.setAttribute('sleep-after', '0');
  avatar.setAttribute('state', kind === 'state' ? name : options.calmState);
  avatar.style.width = '100%';
  avatar.addEventListener(
    options.stateEvent,
    () =>
      window.setTimeout(() => {
        if (kind === 'expression') avatar.expression(name);
        if (kind === 'gesture') void avatar.gesture(name);
        document.body.dataset.ready = 'yes';
      }, WAIT_AFTER_START_MS),
    { once: true },
  );
  holder.append(avatar);
}
