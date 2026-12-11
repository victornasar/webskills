# {{name}}

{{description}}

## Stack

{{stack}}

## Getting started

```sh
pnpm install
pnpm dev
```

Before pushing:

```sh
pnpm build
pnpm lint
```

Environment variables are validated at build time by `lib/env.ts`. Their names are listed in `.env.example`.

## Project structure

```text
app/                # routing only; pages compose features
features/<name>/    # domain slices; import only through index.ts
components/ui/      # shared UI primitives
lib/                # shared non-UI code
```

Create `features/<name>/` when the first real feature lands.
