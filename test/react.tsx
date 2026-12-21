import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createAvatarComponent, type AvatarHandle } from '../src/react';
import type { E, G, S } from './fixture';

// ?slow-load: the engine takes 1 s to load · ?gesture-on-open: asks for a gesture before it has loaded
const params = new URLSearchParams(location.search);
const w = window as unknown as Record<string, unknown>;
// ?fail-load: the engine does not load
const load = params.has('fail-load')
  ? () => Promise.reject(new Error('offline'))
  : params.has('slow-load')
    ? () => new Promise((resolve) => setTimeout(resolve, 1000)).then(() => import('./fixture'))
    : () => import('./fixture');
const Avatar = createAvatarComponent<S, E, G>(() => load().then((module) => module.TestAvatar));

function App() {
  const ref = useRef<AvatarHandle<E, G>>(null);
  const [state, setState] = useState<S>('idle');
  const [size, setSize] = useState(120);
  const [sleepAfter, setSleepAfter] = useState(0);
  useEffect(() => {
    Object.assign(w, { avatar: ref.current, setAvatarState: setState, setSize, setSleepAfter });
    if (params.has('gesture-on-open'))
      void ref.current?.gesture('wave').then((r) => {
        w.result = r;
      });
  }, []);

  const label = params.get('label') ?? undefined;

  return (
    <Avatar
      ref={ref}
      state={state}
      size={size}
      sleepAfter={sleepAfter}
      stillPose={params.has('no-still') ? undefined : '/still.svg'}
      label={label}
    />
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
w.unmount = () => root.unmount();
