# MyAvatar

An avatar made with [@barymont/pet-engine](https://github.com/Barymont/barymont-pet-engine). `drawing.ts` is its drawing,
and `avatar.ts` says how each part is in each state.

```
npm run dev      # a page with a button for each animation
npm run check    # are the names right, and the drawing ready?
npm run look     # all the animations in one image, look.png (npm run look idle: only that one, larger)
npm run stills   # each state as a still image, to show while it loads
npm test         # does each one still look the same? The first time: npm test -- --update-snapshots
```

The colour behind it, in all of them, is the `background` of `main.ts`.

To use it in another project, install `@barymont/pet-engine` there and copy `avatar.ts` and `drawing.ts`. If TypeScript does not
accept the import of `./drawing.ts`, take the `.ts` out.

`look`, `stills` and `test` need a browser: `npx playwright install chromium`. The version of Playwright is fixed because each one
brings its own browser, and the screenshots change with it.
