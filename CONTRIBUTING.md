# Contributing

We maintain this engine for our own avatars. Bug reports and small fixes are welcome; for anything bigger, open an issue
first, because we may not take it.

## Working on it

You need the Node version in `.nvmrc`, pnpm and Docker (the tests run in Playwright's image, so that screenshots are the
same for everyone).

```
pnpm install
pnpm dev            # the examples
pnpm lint           # oxlint, formatting and types
pnpm format
pnpm test           # the engine, in Chromium, Firefox and WebKit
pnpm test:example   # the examples
pnpm check:package  # what is published can be imported (after pnpm build)
pnpm record           # records the README's animations again
```

After a visual change made on purpose, add `--update-snapshots` to the test command and review the images.

## Pull requests

- `main` is protected: every change goes through a pull request with the checks passing. Code owners can
  merge their own.
- A change in behaviour comes with its test. Break the code on purpose to see the test fail.
- The engine has no runtime dependencies, and it stays that way.
- Say so if it changes `AvatarDefinition`, `Renderer`, `RendererOptions`, `CustomAvatarDefinition`, `Scene`, `AvatarElement` or `AvatarProps`: every avatar
  depends on them.

## Versions

Until 1.0.0, a breaking change is a minor version and everything else is a patch, so `^0.1.0` never brings a breaking
change. From 1.0.0 on, [semver](https://semver.org).

Write the title of the pull request as a [conventional commit](https://www.conventionalcommits.org): `fix: …`, `feat: …`,
and `feat!: …` for what breaks something. `docs:`, `test:`, `ci:`, `chore:`… do not change the version. Pull requests are
squashed, so the title is the only message that reaches `main`, and the commits inside can say anything. The version and
`CHANGELOG.md` come from those titles: a pull request with the next release is always open, and merging it publishes it.
