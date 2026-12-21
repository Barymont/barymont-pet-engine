import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type DetailedHTMLProps,
  type HTMLAttributes,
  type JSX,
  type Ref,
} from 'react';
import type { Avatar, AvatarElement, Speech } from './index.js';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function watchReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** What the ref gives: things that happen once are actions, not properties. */
export interface AvatarHandle<E extends string = string, G extends string = string> {
  gesture(name: G): Promise<boolean>;
  expression(name: E): void;
  /** moves its mouth with a text, which can arrive in pieces, or with a sound that is playing; null, quiet */
  speak(what: Speech): void;
}

export interface AvatarProps<S extends string = string, E extends string = string, G extends string = string> {
  state: S;
  size: number;
  listensTo?: HTMLElement | null;
  sleepAfter?: number;
  /** an image to show while it loads and, with reduced motion, always. Without it, with reduced motion the avatar is
   *  loaded all the same, and draws each state still */
  stillPose?: string;
  /** what screen readers say; without it, the avatar is decorative and hidden from them */
  label?: string;
  className?: string;
  ref?: Ref<AvatarHandle<E, G>>;
}

/** The attributes of an avatar's tag, to write it in JSX without a component:
 *  `declare module 'react' { namespace JSX { interface IntrinsicElements { 'my-avatar': AvatarAttributes<typeof MyAvatar> } } }` */
export type AvatarAttributes<A extends Avatar> =
  A extends Avatar<infer S, infer E, infer G>
    ? DetailedHTMLProps<HTMLAttributes<AvatarElement<S, E, G>>, AvatarElement<S, E, G>> & {
        state?: S;
        input?: string;
        'sleep-after'?: number;
      }
    : never;

interface PendingAction<S extends string, E extends string, G extends string> {
  run: (avatar: AvatarElement<S, E, G>) => void;
  drop: () => void;
}

/** The React component of an avatar made with defineAvatar or defineCustomAvatar, which loads it (with a dynamic import)
 *  the first time it is painted: `createAvatarComponent(() => import('./nox').then((module) => module.Nox))`. The names
 *  of its states, expressions and gestures come from it. */
export function createAvatarComponent<S extends string, E extends string, G extends string>(
  load: () => Promise<Avatar<S, E, G>>,
): (props: AvatarProps<S, E, G>) => JSX.Element {
  let loading: Promise<string> | null = null;
  // if it does not load (the network), it is tried again the next time it is painted
  const loadOnce = () =>
    (loading ??= load().then(
      ({ tag }) => tag,
      (error: unknown) => {
        loading = null;
        throw error;
      },
    ));

  return function Avatar({
    state,
    size,
    listensTo = null,
    sleepAfter,
    stillPose,
    label,
    className,
    ref,
  }: AvatarProps<S, E, G>): JSX.Element {
    const slot = useRef<HTMLSpanElement>(null);
    const avatar = useRef<AvatarElement<S, E, G> | null>(null);
    const pending = useRef<PendingAction<S, E, G>[]>([]);
    // it did not load: what is asked for now is answered at once
    const failed = useRef(false);
    const latest = useRef({ state, size, listensTo, sleepAfter, label });
    const reducedMotion = useSyncExternalStore(
      watchReducedMotion,
      () => window.matchMedia(REDUCED_MOTION).matches,
      () => false, // on a server it is not known: it is decided in the browser
    );
    const animated = !reducedMotion || stillPose === undefined;
    const [ready, setReady] = useState(false);

    useEffect(() => {
      latest.current = { state, size, listensTo, sleepAfter, label };
    });

    useImperativeHandle(ref, () => {
      function whenReady(action: PendingAction<S, E, G>): void {
        if (avatar.current !== null) action.run(avatar.current);
        else if (failed.current) action.drop();
        else pending.current.push(action);
      }

      return {
        gesture(name) {
          if (!animated) return Promise.resolve(false);

          return new Promise<boolean>((resolve) => {
            whenReady({
              run: (element) => void element.gesture(name).then(resolve),
              drop: () => resolve(false),
            });
          });
        },
        expression(name) {
          if (!animated) return;
          whenReady({ run: (element) => element.expression(name), drop: () => undefined });
        },
        speak(what) {
          if (!animated) return;
          whenReady({ run: (element) => element.speak(what), drop: () => undefined });
        },
      };
    }, [animated]);

    useEffect(() => {
      avatar.current?.setAttribute('state', state);
    }, [state]);

    useEffect(() => {
      if (listensTo === null) return undefined;
      avatar.current?.listen(listensTo);
      return () => avatar.current?.unlisten(listensTo);
    }, [listensTo]);

    useEffect(() => {
      if (sleepAfter === undefined) avatar.current?.removeAttribute('sleep-after');
      else avatar.current?.setAttribute('sleep-after', String(sleepAfter));
    }, [sleepAfter]);

    useEffect(() => {
      if (avatar.current) avatar.current.style.width = `${size}px`;
    }, [size]);

    useEffect(() => {
      if (label === undefined) avatar.current?.removeAttribute('aria-label');
      else avatar.current?.setAttribute('aria-label', label);
    }, [label]);

    useEffect(() => {
      if (!animated) return undefined;

      let cancelled = false;
      failed.current = false;
      const dropPending = () => pending.current.splice(0).forEach((action) => action.drop());

      loadOnce()
        .then((tag) => {
          const target = slot.current;
          if (cancelled || target === null) return;

          const element = document.createElement(tag) as AvatarElement<S, E, G>;
          const initial = latest.current;
          element.setAttribute('state', initial.state);
          if (initial.sleepAfter !== undefined) element.setAttribute('sleep-after', String(initial.sleepAfter));
          if (initial.label !== undefined) element.setAttribute('aria-label', initial.label);
          element.style.width = `${initial.size}px`;
          target.append(element);
          avatar.current = element;
          if (initial.listensTo !== null) element.listen(initial.listensTo);
          pending.current.splice(0).forEach((action) => action.run(element));
          setReady(true);
        })
        .catch(() => {
          failed.current = true;
          dropPending();
          if (!cancelled) setReady(false);
        });

      return () => {
        cancelled = true;
        dropPending();
        avatar.current?.remove();
        avatar.current = null;
        setReady(false);
      };
    }, [animated]);

    const box: CSSProperties = { position: 'relative', display: 'inline-flex', flexShrink: 0, width: size };

    return (
      <span className={className} style={box} aria-hidden={label === undefined ? 'true' : undefined}>
        {!ready && stillPose !== undefined && (
          <img
            src={stillPose}
            alt={label ?? ''}
            role={label === undefined ? undefined : 'img'}
            width={size}
            style={{ height: 'auto' }}
          />
        )}
        <span ref={slot} style={{ display: 'contents' }} />
      </span>
    );
  };
}
