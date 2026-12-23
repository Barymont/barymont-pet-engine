# In an AI chat

The avatar's state is what your assistant is doing. Decide it in one place, from what your chat already knows:

| Your assistant | The avatar |
|---|---|
| Has not been asked anything | `idle` |
| Someone is typing a question | `listening`. The engine does it, with `input` or `listensTo` |
| Is thinking, or using a tool | `searching`, `working`… |
| Is writing the answer | `answering`, and `speak(piece)` with each piece |
| Has finished | `done`, with `lasts: { done: 2600 }` so that it goes back to `idle` by itself |
| Has failed | `error` |

The names are yours: these are Luma's. If your avatar has fewer, use the closest one.

There is a whole example in [`example/chat/`](../example/chat/), in plain HTML and with a pretend assistant. To see it, clone
the repository and, with the Node version in its `.nvmrc`, run `pnpm install` and `pnpm dev`.

## With the AI SDK, in React

`Luma` is the component that `createAvatarComponent` gives ([in Next.js](frameworks.md#nextjs)).

```tsx
'use client';
import { useChat } from '@ai-sdk/react';
import type { AvatarHandle } from '@barymont/pet-engine/react';
import type { UIMessage } from 'ai';
import { useEffect, useRef, useState } from 'react';
import { Luma } from './luma-component';

/** What the avatar does, from what the chat knows. */
function stateOf(status: 'submitted' | 'streaming' | 'ready' | 'error', last?: UIMessage) {
  if (status === 'error') return 'error';
  if (status === 'ready') return last ? 'done' : 'idle';
  // before the first word, and while it uses a tool
  return last?.role === 'assistant' && last.parts.at(-1)?.type === 'text' ? 'answering' : 'searching';
}

export function Assistant() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState('');
  const [textBox, setTextBox] = useState<HTMLInputElement | null>(null);
  const luma = useRef<AvatarHandle>(null);
  const said = useRef(0);
  const last = messages.at(-1);
  const answer =
    last?.role === 'assistant' ? last.parts.map((part) => (part.type === 'text' ? part.text : '')).join('') : '';

  // her mouth follows the text as it arrives
  useEffect(() => {
    if (status === 'streaming' && answer.length > said.current) luma.current?.speak(answer.slice(said.current));
    said.current = answer.length;
  }, [answer, status]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!input.trim()) return;
        void sendMessage({ text: input });
        setInput('');
      }}
    >
      <Luma ref={luma} state={stateOf(status, last)} size={160} listensTo={textBox} />
      <p aria-live="polite">{answer}</p>
      <input ref={setTextBox} value={input} onChange={(event) => setInput(event.target.value)} aria-label="Your question" />
    </form>
  );
}
```

## With a voice

Give your avatar a `voice`: how its mouth is at its loudest. The engine opens it as much as it hears.

```js
voice: { mouth: { scaleY: 1.8 } },
```

Then tell it what it is saying:

```js
// a sound that is playing: what your text-to-speech service gives you
const audio = new Audio(url);
await audio.play();
avatar.speak(audio);

// a live conversation (WebRTC): the stream of the assistant's voice
avatar.speak(stream);

// the browser's own voice: its sound cannot be read, so each word is enough
const words = new SpeechSynthesisUtterance(text);
words.onboundary = ({ charIndex, charLength }) => avatar.speak(text.slice(charIndex, charIndex + charLength));
speechSynthesis.speak(words);

// to stop
avatar.speak(null);
```

Browsers do not let a page read sound until someone touches it, nor the sound of another site that does not send CORS
headers (with them, set `audio.crossOrigin = 'anonymous'`). In both cases it is heard all the same, and the mouth moves as it
does with text.
