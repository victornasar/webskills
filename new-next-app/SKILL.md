---
name: new-next-app
description: >-
  Creates a new Next.js App Router app with the webskills defaults (shadcn/ui,
  Clerk, t3-env, SEO plumbing, ESLint guardrails, README) by running the
  `webskills new` command, which proves the result with pnpm build and pnpm lint.
disable-model-invocation: true
---

# new-next-app

The work is done by [`bin/webskills`](bin/webskills). Do not run the step scripts one by one or edit generated files: the command owns the order, the guards, and the checks.

## Steps

1. **Resolve the target and flags**
   - Target: the path the user named. If none, ask. The basename must be a lowercase npm package name.
   - Pass only what the user asked for: `--description "<sentence>"`, `--no-shadcn`, `--no-clerk`, `--no-seo`, `--no-guardrails`, `--hechent`. Never write a description yourself; without one the README keeps a `TODO(readme)` marker.

2. **Run**
   - `<this skill's dir>/bin/webskills new <target> [flags]` (network required).
   - Exit 2 means a guard or flag error: nothing was created. Report the message and stop.
   - Exit 1 means a step, `pnpm build` or `pnpm lint` failed: the tree is left as-is. Report the failing step and its error and stop. Do not fix, retry, or delete anything.

3. **Report and stop**
   - Report only: the absolute target path, `pnpm build` passed, `pnpm lint` passed, and `cd <target> && pnpm dev`.
   - If Clerk ran: the app is on unclaimed dev keys; claim it with `pnpm dlx clerk@latest auth login`.
   - Do not start `dev`, open a browser, commit, or deploy unless the user asks in the same turn.
