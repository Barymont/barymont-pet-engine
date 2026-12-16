# In each framework

An avatar is a standard HTML element, so it works anywhere. These are the few things that change. They all use the
`avatar.js` of [Your first avatar](../README.md#your-first-avatar). In a project with React, `create` already makes the
component, also for Next.js: `import { MyAvatar } from './my-avatar'`.

## React

React 19. See [the component](../README.md#the-react-component).

To write `<my-avatar>` in JSX yourself, without the component, tell TypeScript about it once:

```ts
import type { AvatarAttributes } from '@barymont/pet-engine/react';
import type { MyAvatar } from './avatar';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'my-avatar': AvatarAttributes<typeof MyAvatar>;
    }
  }
}
```

## Next.js

The component goes in a file of its own with `'use client'`. The server leaves its place, and the browser draws it:

```tsx
'use client';
import { createAvatarComponent } from '@barymont/pet-engine/react';

export const Avatar = createAvatarComponent(() => import('./avatar').then((module) => module.MyAvatar));
```

Then use it in any page: `<Avatar state="idle" size={120} />`.

## Vue

Tell Vue that it is not one of its components, in `vite.config.js`:

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'my-avatar' } } });
```

```vue
<script setup>
import { ref } from 'vue';
import './avatar.js';

const state = ref('idle');
const avatar = ref();
</script>

<template>
  <my-avatar ref="avatar" :state="state" @my-avatar-state="(event) => (state = event.detail)"></my-avatar>
  <button @click="state = 'working'">Work</button>
  <button @click="avatar.expression('surprised')">Surprise</button>
</template>
```

## Svelte

```svelte
<script>
  import './avatar.js';

  let state = $state('idle');
  let avatar;
</script>

<my-avatar bind:this={avatar} {state} onmy-avatar-state={(event) => (state = event.detail)}></my-avatar>
<button onclick={() => (state = 'working')}>Work</button>
<button onclick={() => avatar.expression('surprised')}>Surprise</button>
```

## Without a bundler

An import map tells the browser where the engine is. Serve `node_modules/@barymont/pet-engine/dist/index.js` from
wherever you like:

```html
<script type="importmap">
  { "imports": { "@barymont/pet-engine": "/pet-engine.js" } }
</script>
<script type="module" src="./avatar.js"></script>

<my-avatar></my-avatar>
```

## TypeScript, with any of them

For `document.querySelector('my-avatar')` to know its methods and its states:

```ts
import type { ElementOf } from '@barymont/pet-engine';
import type { MyAvatar } from './avatar';

declare global {
  interface HTMLElementTagNameMap {
    'my-avatar': ElementOf<typeof MyAvatar>;
  }
}
```
