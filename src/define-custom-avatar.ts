/* Avatar engine: turns an avatar's renderer (its drawing and how it moves) into a web component. What does not depend on the
   drawing lives here: waiting until it can measure itself, pausing when it is not visible, manual pause, the state
   attribute and event, falling asleep without activity (unless busy), listening to text boxes and the gesture queue.
   When each thing happens is decided by each project. */

import { shadowContent } from './shadow.js';
import { createVoice, type Speech } from './voice.js';

/** What an avatar's renderer does: what its `create` returns. */
export interface Renderer<S extends string = string, E extends string = string> {
  state(name: S): void;
  readonly current: S;
  readonly paused: boolean;
  /** the text box it looks at while listening (the engine decides when it listens) */
  watch(textBox: HTMLElement): void;
  /** the reaction to one keystroke while listening */
  keystroke(): void;
  expression(name: E, duration?: number): void;
  pause(): void;
  resume(): void;
  destroy(): void;
}

export interface RendererOptions<S extends string = string> {
  state: S;
  /** the box of the «input» attribute, to look at from the start */
  input: HTMLElement | null;
  /** to be called on every state change, also the ones the avatar makes by itself (wakes up on a click…) */
  onChange(state: S): void;
  /** when the last activity on the page was (performance.now()): to get calmer, or yawn, the longer it lasts */
  lastActivity(): number;
  /** how loud it is speaking now, from 0 to 1 (see speak): to ask for it on every frame and open the mouth that much */
  voice(): number;
}

export interface AvatarElement<
  S extends string = string,
  E extends string = string,
  G extends string = string,
> extends HTMLElement {
  state(name: S): void;
  readonly current: S;
  readonly paused: boolean;
  listen(textBox: HTMLElement): void;
  keystroke(): void;
  busy(flag: boolean): void;
  expression(name: E, duration?: number): void;
  gesture(name: G): Promise<boolean>;
  /** moves its mouth with a text, which can arrive in pieces, or with a sound that is playing; null, quiet */
  speak(what: Speech): void;
  pause(): void;
  resume(): void;
}

/** A gesture draws and moves its own things and calls onDone when it finishes; what it returns cuts it halfway. */
export interface Scene<S extends string = string, E extends string = string, G extends string = string> {
  /** waits (up to 4 s) for a calm state before starting, and a state change cuts it */
  needsCalm: boolean;
  perform(avatar: AvatarElement<S, E, G>, root: ShadowRoot, onDone: () => void): () => void;
}

export interface CustomAvatarDefinition<S extends string, E extends string, G extends string> {
  /** the element's tag, e.g. 'nox-avatar' */
  tag: string;
  /** the event fired on every state change, with the state in detail, e.g. 'nox-state' */
  stateEvent: string;
  initialState: S;
  /** the states the engine moves it to by itself: typing in a box (listening), emptying it (idle), sleep-after
   *  without activity (sleeping; without it, it never falls asleep) and a click while asleep (wake; without it, a
   *  click does not wake it). The renderer ignores that click while asleep: the engine is the one that wakes it */
  states: { idle: S; listening: S; sleeping?: S; wake?: S };
  /** HTML put in the shadow root on connecting, before measuring: the drawing and its styles */
  template: string;
  /** starts the renderer once the element can measure itself */
  create: (root: ShadowRoot, host: HTMLElement, options: RendererOptions<S>) => Renderer<S, E>;
  gestures?: { scenes: Partial<Record<G, Scene<S, E, G>>>; calmStates: readonly S[] };
}

const MAX_WAIT_FOR_CALM_MS = 4000;
const SLEEP_AFTER_MS = 20000;
const ACTIVITY = ['pointerdown', 'keydown', 'mousemove'];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function defineCustomAvatar<S extends string, E extends string, G extends string>(
  definition: CustomAvatarDefinition<S, E, G>,
): CustomElementConstructor {
  // in Node (the tests, the recordings, server rendering) there are no elements
  if (typeof customElements === 'undefined') return class {} as CustomElementConstructor;
  const existing = customElements.get(definition.tag);
  if (existing) {
    // the same avatar loaded twice is normal; another one with its name would not be seen, and nothing would say why
    if ((existing as { template?: string }).template !== definition.template) {
      console.warn(
        `pet-engine: there is already another <${definition.tag}> on this page, so this one is ignored. Give it another tag, or reload the page if you have just changed its drawing.`,
      );
    }
    return existing;
  }
  const { stateEvent, initialState, create, states } = definition;
  const fill = shadowContent(definition.template);
  const scenes: Partial<Record<G, Scene<S, E, G>>> = definition.gestures?.scenes ?? {};
  const calmStates: readonly string[] = definition.gestures?.calmStates ?? [];

  class Avatar extends HTMLElement {
    static observedAttributes = ['state', 'aria-label'];
    static template = definition.template;
    renderer: Renderer<S, E> | null = null;
    // what gets requested before it starts (React and co. do it in their effects): it is stored and applied on start
    textBoxes = new Set<HTMLElement>();
    isBusy: boolean | undefined;
    manual = false;
    visible: boolean | undefined;
    waiting: ResizeObserver | null = null;
    viewObserver: IntersectionObserver | null = null;
    queue: Promise<boolean> = Promise.resolve(true);
    // what the engine itself put for screen readers (what the page puts is not touched)
    autoHidden = false;
    autoRole = false;
    voice = createVoice();
    // sleep and text boxes: one per renderer (outside: what it listens to on the page, removed when it goes)
    lastActivity = 0;
    sleepTimer: number | undefined;
    outside: AbortController | null = null;

    connectedCallback() {
      // if someone assigned avatar.state before the element was defined, it is passed to the attribute
      if (Object.prototype.hasOwnProperty.call(this, 'state')) {
        const s = (this as unknown as { state: S }).state;
        delete (this as unknown as { state?: S }).state;
        this.state = s as unknown as (name: S) => void;
      }
      if (this.renderer || this.waiting) return;
      const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
      fill(root);
      this.describe();
      const boot = () => {
        const textBox = this.getAttribute('input');
        const input = textBox ? document.querySelector<HTMLElement>(textBox) : null;
        if (textBox && !input) console.warn(`${definition.tag}: nothing on the page matches input="${textBox}"`);
        this.lastActivity = performance.now();
        this.outside = new AbortController();
        this.renderer = create(root, this, {
          state: (this.getAttribute('state') as S | null) || initialState,
          input,
          onChange: (s) => {
            this.setAttribute('state', s);
            this.dispatchEvent(new CustomEvent(stateEvent, { detail: s, bubbles: true }));
          },
          lastActivity: () => this.lastActivity,
          voice: () => this.voice.level(),
        });
        if (input) this.hearBox(input);
        for (const c of this.textBoxes) if (c !== input) this.watchBox(c);
        for (const t of ACTIVITY) addEventListener(t, () => this.activity(), { signal: this.outside.signal });
        this.addEventListener(
          'click',
          () => {
            if (states.wake !== undefined && this.renderer?.current === states.sleeping)
              this.renderer?.state(states.wake);
          },
          { signal: this.outside.signal },
        );
        this.activity();
        if (this.manual) this.pauseRenderer();
        // when not visible (off the screen, or on a hidden screen with display: none), it pauses and spends nothing
        this.viewObserver = new IntersectionObserver(([e]) => {
          this.visible = e.isIntersecting;
          if (!this.visible) this.pauseRenderer();
          else if (!this.manual) this.resumeRenderer();
        });
        this.viewObserver.observe(this);
      };
      // the renderer measures parts on start: if it is not visible yet (a hidden panel, getBBox gives 0) or the page has
      // not finished loading (the «input» box may come later), it waits
      if (this.offsetWidth && document.readyState !== 'loading') return boot();
      this.waiting = new ResizeObserver(() => {
        if (!this.offsetWidth || this.renderer || document.readyState === 'loading') return;
        this.waiting?.disconnect();
        this.waiting = null;
        boot();
      });
      this.waiting.observe(this);
      document.addEventListener('DOMContentLoaded', () => this.waiting?.observe(this), { once: true });
    }
    disconnectedCallback() {
      this.waiting?.disconnect();
      this.waiting = null;
      this.viewObserver?.disconnect();
      this.viewObserver = null;
      window.clearTimeout(this.sleepTimer);
      this.outside?.abort();
      this.outside = null;
      this.voice.say(null);
      this.renderer?.destroy();
      this.renderer = null;
    }
    // falls asleep after sleep-after ms without activity (0 = never; 20000 by default), unless it is busy. While paused,
    // nothing counts: on resume it starts counting again
    activity() {
      if (!this.renderer || this.renderer.paused) return;
      this.lastActivity = performance.now();
      window.clearTimeout(this.sleepTimer);
      const ms = this.getAttribute('sleep-after'),
        sleepAfter = ms === null ? SLEEP_AFTER_MS : +ms;
      if (states.sleeping === undefined || !sleepAfter) return;
      const sleeping = states.sleeping;
      this.sleepTimer = window.setTimeout(() => {
        if (this.voice.speaking()) return this.activity();
        if (!this.isBusy && this.renderer?.current !== sleeping) this.renderer?.state(sleeping);
      }, sleepAfter);
    }
    pauseRenderer() {
      window.clearTimeout(this.sleepTimer);
      this.renderer?.pause();
    }
    resumeRenderer() {
      const wasPaused = this.renderer?.paused;
      this.renderer?.resume();
      if (wasPaused) this.activity();
    }
    // typing in the box: listening (and each keystroke, a reaction); emptying it, back to idle. Not while busy or asleep
    watchBox(box: HTMLElement) {
      this.renderer?.watch(box);
      this.hearBox(box);
    }
    hearBox(box: HTMLElement) {
      box.addEventListener(
        'input',
        () => {
          const r = this.renderer;
          if (!r || r.paused || this.isBusy || r.current === states.sleeping) return;
          if (!(box as HTMLInputElement).value.trim()) r.state(states.idle);
          else if (r.current === states.listening) r.keystroke();
          else r.state(states.listening);
        },
        { signal: this.outside?.signal },
      );
    }
    // the attribute and the state go together: changing one changes the other
    attributeChangedCallback(name: string, _: string | null, value: string | null) {
      if (name === 'aria-label') return this.describe();
      if (this.renderer && value !== this.renderer.current) this.renderer.state(value as S);
    }
    // decorative by default (hidden from screen readers); with aria-label, an image with that name
    describe() {
      const labelled = this.hasAttribute('aria-label');
      if (labelled && this.autoHidden) {
        this.removeAttribute('aria-hidden');
        this.autoHidden = false;
      }
      if (labelled && !this.hasAttribute('role')) {
        this.setAttribute('role', 'img');
        this.autoRole = true;
      }
      if (!labelled && this.autoRole) {
        this.removeAttribute('role');
        this.autoRole = false;
      }
      if (!labelled && !this.hasAttribute('aria-hidden')) {
        this.setAttribute('aria-hidden', 'true');
        this.autoHidden = true;
      }
    }
    // state is called (avatar.state('done'): repeats even if it is already in that state) or assigned (avatar.state = 'done',
    // like the attribute: that is how React 19 does it with the props of custom elements)
    get state(): (name: S) => void {
      return (name) => this.renderer?.state(name);
    }
    set state(name: S | ((name: S) => void)) {
      this.setAttribute('state', name as S);
    }
    get current(): S {
      return this.renderer ? this.renderer.current : (this.getAttribute('state') as S);
    }
    listen(textBox: HTMLElement) {
      // once per box, even if asked more
      if (!textBox || this.textBoxes.has(textBox)) return;
      this.textBoxes.add(textBox);
      if (this.renderer) this.watchBox(textBox);
    }
    keystroke() {
      this.renderer?.keystroke();
    }
    // busy: does not fall asleep by itself or listen; when it stops, counting starts again
    busy(flag: boolean) {
      this.isBusy = Boolean(flag);
      if (!this.isBusy) this.activity();
    }
    expression(name: E, duration?: number) {
      this.renderer?.expression(name, duration);
    }
    speak(what: Speech) {
      this.voice.say(what);
      this.activity();
    }
    // pause() keeps it still until resume(), even if visible; without calling them, it pauses by itself only when not visible
    pause() {
      this.manual = true;
      this.pauseRenderer();
    }
    resume() {
      this.manual = false;
      if (this.visible !== false) this.resumeRenderer();
    }
    get paused() {
      return Boolean(this.renderer?.paused);
    }

    // gestures go in a queue per element: each one waits for the previous one to finish
    gesture(name: G): Promise<boolean> {
      this.queue = this.queue.then(() => this.play(name));
      return this.queue;
    }
    hasStarted(): Promise<void> {
      if (this.renderer) return Promise.resolve();
      return new Promise((resolve) => this.addEventListener(stateEvent, () => resolve(), { once: true }));
    }
    becomesCalm(): Promise<boolean> {
      if (calmStates.includes(this.current)) return Promise.resolve(true);
      return new Promise((resolve) => {
        const settle = (calm: boolean) => {
          window.clearTimeout(timer);
          this.removeEventListener(stateEvent, onChange);
          resolve(calm);
        };
        const onChange = (event: Event) => {
          if (calmStates.includes((event as CustomEvent<S>).detail)) settle(true);
        };
        const timer = window.setTimeout(() => settle(false), MAX_WAIT_FOR_CALM_MS);
        this.addEventListener(stateEvent, onChange);
      });
    }
    async play(name: G): Promise<boolean> {
      const scene = scenes[name];
      if (scene === undefined) {
        const known = Object.keys(scenes).join(', ') || 'none';
        console.warn(`${definition.tag}: there is no gesture called "${name}". It has: ${known}`);
      }
      if (scene === undefined || reducedMotion()) return false;
      await this.hasStarted();
      const root = this.shadowRoot;
      if (root === null || !this.isConnected) return false;
      if (scene.needsCalm && !(await this.becomesCalm())) return false;
      const avatar = this as unknown as AvatarElement<S, E, G>;
      return new Promise((resolve) => {
        let cut = () => undefined as void;
        const settle = (completed: boolean) => {
          this.removeEventListener(stateEvent, onStateChange);
          resolve(completed);
        };
        const onStateChange = () => {
          cut();
          settle(false);
        };
        if (scene.needsCalm) this.addEventListener(stateEvent, onStateChange);
        cut = scene.perform(avatar, root, () => settle(true));
      });
    }
  }

  customElements.define(definition.tag, Avatar);
  return Avatar;
}
