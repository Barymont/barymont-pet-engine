/* For renderers animated with GSAP (@barymont/pet-engine/gsap). Each helper takes the avatar's own GSAP: every avatar bundles
   its own, and the engine does not depend on it. */

// any: GSAP's types are not a dependency of the engine, and what comes in is the avatar's GSAP, whatever its version
type Gsap = any;
interface Animation {
  parent: unknown;
  paused(): boolean;
  pause(): unknown;
  resume(): unknown;
  kill(): unknown;
}

export interface TrackedAnimations<T> {
  /** use it instead of gsap for to, from, fromTo, timeline, delayedCall and quickTo: what it makes is this avatar's */
  anim: T;
  /** stops this avatar's animations (and not other avatars') exactly where they are */
  pause(): void;
  /** carries on with what pause() stopped */
  resume(): void;
  /** kills them all (when the avatar is removed) */
  kill(): void;
}

/** Records the animations of one avatar, so pausing it stops them all and resuming carries on where they were. */
export function trackAnimations<T extends object>(gsap: T): TrackedAnimations<T> {
  const g = gsap as Gsap;
  const owned = new Set<Animation>();
  let paused: Animation[] = [];
  const track = (a: Animation) => {
    owned.add(a);
    if (owned.size > 300) for (const x of owned) if (!x.parent) owned.delete(x); // the ones already finished or removed
    return a;
  };
  // immediate things (set, getProperty, utils…) go straight to gsap
  const anim = Object.create(g);
  for (const k of ['to', 'from', 'fromTo', 'timeline', 'delayedCall']) anim[k] = (...a: unknown[]) => track(g[k](...a));
  anim.quickTo = (...a: unknown[]) => {
    const f = g.quickTo(...a);
    track(f.tween);
    return f;
  };
  return {
    anim,
    pause() {
      paused = [...owned].filter((a) => a.parent && !a.paused());
      paused.forEach((a) => a.pause());
    },
    resume() {
      paused.forEach((a) => a.resume());
      paused = [];
    },
    kill() {
      owned.forEach((a) => a.kill());
      owned.clear();
      paused = [];
    },
  };
}

const FRAME_RATES = new WeakMap<object, Map<unknown, number>>();

/** Frames per second. GSAP's clock is one for all the avatars that share it: it runs at the pace of whichever asks for
 *  most (never under 15). Each avatar asks for what it needs (0: nothing, when paused or removed). The browser repaints the
 *  whole SVG on every frame in which something moves, so asking for fewer frames is what saves. */
export function setFrameRate(gsap: object, who: unknown, fps: number): void {
  let rates = FRAME_RATES.get(gsap);
  if (!rates) FRAME_RATES.set(gsap, (rates = new Map()));
  if (fps) rates.set(who, fps);
  else rates.delete(who);
  (gsap as Gsap).ticker.fps(Math.max(15, ...rates.values()));
}

/** Writes only what changes: the browser repaints the whole SVG every time an attribute is touched, even with the same
 *  value. For painters that run on every frame. */
export function changesOnly(gsap: object): {
  setAttr: (el: Element, attr: string, value: string | number) => void;
  /** like gsap.set, only if some value changes (by more than a thousandth) */
  set: (el: Element, vars: Record<string, number>) => void;
} {
  const written = new WeakMap<Element, Record<string, unknown>>();
  const memory = (el: Element) => {
    let m = written.get(el);
    if (!m) written.set(el, (m = {}));
    return m;
  };
  return {
    setAttr(el, attr, value) {
      const m = memory(el);
      if (m[attr] !== value) {
        m[attr] = value;
        el.setAttribute(attr, String(value));
      }
    },
    set(el, vars) {
      const m = memory(el);
      if (Object.keys(vars).every((k) => Math.abs(((m['@' + k] as number) ?? NaN) - vars[k]) < 1e-3)) return;
      for (const k in vars) m['@' + k] = vars[k];
      (gsap as Gsap).set(el, vars);
    },
  };
}
