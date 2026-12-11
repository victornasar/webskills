# webskills

One command to start a thin Next.js App Router app with my defaults, plus agent skills for the work that needs judgment.

Host-agnostic: any coding agent that can load a `SKILL.md` (Cursor, Claude Code, Codex, Windsurf, …) can run the skills. This repo is documentation + process + thin scripts — not a template monorepo and not a SaaS.

## New app

```bash
new-next-app/bin/webskills new /path/to/my-app [--description "<one sentence>"] \
  [--no-shadcn] [--no-clerk] [--no-seo] [--no-guardrails] [--hechent]
```

It runs these steps in order, then `pnpm build && pnpm lint` in the new app. It exits 0 only if both pass.

| Step | Does | Opt out |
| --- | --- | --- |
| `init-next` | Empty Next.js App Router baseline via `create-next-app` (pnpm, TS, Tailwind, no `src/`, `--empty`) | — |
| `add-shadcn` | Locked shadcn/ui init + fixed core primitives + `<Toaster />` in the root layout | `--no-shadcn` |
| `add-clerk` | Clerk via the official CLI (accountless keys, public-by-default `proxy.ts`, `/sign-in` + `/sign-up`), shadcn theme when shadcn ran, `clerk doctor` | `--no-clerk` |
| `add-env` | Build-time env validation (`@t3-oss/env-nextjs` + zod) adopting the `.env*` names earlier steps wrote, tracked `.env.example` | — |
| `add-seo` | SEO plumbing via Next.js built-ins; copy left as `TODO(seo)` in `lib/site.ts` | `--no-seo` |
| `add-guardrails` | Core-ESLint bans as errors: no effects, `process.env` only in `lib/env.ts`, feature public APIs, mobile-first styles, inert inline `eslint-disable` | `--no-guardrails` |
| README | `README.md` from [`templates/README.md`](new-next-app/templates/README.md) + `## Project` in `AGENTS.md`; description from `--description`, else a `TODO(readme)` marker | — |
| Hechent | Appends `~/Documents/skills/hechent/templates/agents-snippet.md` to `AGENTS.md` | on with `--hechent` |

`add-env` always runs: `add-seo` and `add-guardrails` need `lib/env.ts`, and it must come after `add-clerk` to adopt Clerk's keys. A flag combination that breaks a step's dependency is rejected before anything runs.

Before running anything, the command also rejects: a target that is not empty (only `.git`, `.gitignore`, `.DS_Store`, `.cursor/` allowed), a basename that is not a lowercase npm package name, a target inside this kit, unknown flags, and a missing `pnpm`. On a step failure it stops and leaves the tree as it is (exit 1).

All 16 opt-out combinations build and lint clean.

The step scripts in [`new-next-app/scripts/`](new-next-app/scripts/) are the source of truth for flags. A weekly [canary workflow](.github/workflows/upstream-canary.yml) runs the default chain against `@latest` CLIs to catch upstream breakage.

## Skills

| Skill | Does | Does not |
| --- | --- | --- |
| [`new-next-app`](new-next-app/) | Runs `webskills new` and reports the path, build and lint results, and how to run `pnpm dev` | Writing product copy, fixing failed steps, starting `dev` |
| [`add-accessibility`](add-accessibility/) | WCAG 2.2 Level A & AA engineering workflow (build, audit, remediate, verify, pre-release, maintain), offline static/report scripts, 55-criterion ledger, primary-sourced legal reference, honest accessibility statement template, optional `a11y-toolkit` & `weAAAre` MCP integration | Blindly installing packages, fabricating test results, legal advice, certifying compliance from automated scans |
| [`add-cybersecurity`](add-cybersecurity/) | Read-only security audit of a Next.js App Router project: architecture and trust-boundary map, attack-surface inventory, offline static signal scanner (secret values redacted, `.env` values never read), end-to-end tracing of each candidate, classified report with P0–P3 roadmap | Editing the target, installing packages, running exploits, active scanning, or claiming a project is secure because nothing fired |
| [`add-pqc`](add-pqc/) | Post-quantum cryptography readiness for Next.js apps: lightweight baseline (modern Node engines, host vs app TLS ownership) or deeper audit (crypto inventory, RSA/JWT signals, hybrid `X25519MLKEM768`, optional outgoing TLS probe) with verification labels | Turning every app into a crypto project, experimental PQ npm deps by default, claiming quantum safety from static scans, printing secrets, duplicating `add-cybersecurity` |

Typical flow:

```text
webskills new  →  add-accessibility  →  add-cybersecurity  →  add-pqc
```

## Philosophy

1. **Deterministic where it matters** — official CLIs (`create-next-app`, `shadcn`, `clerk`) own files and versions; scripts own the order, guards, and checks. Skills exist only where an agent adds judgment.
2. **Thin opinions** — locked defaults, no fat starter trees, no freehand generation of the whole app.
3. **Explicit invocation** — skills do not auto-fire; the human (or an explicit prompt) chooses them.
4. **Fail fast, leave the tree** — clear aborts; on failure, no automatic rollback.
5. **Report and stop** — minimal success output; no unsolicited follow-on actions.
6. **Proven, not claimed** — a new app is done when `pnpm build` and `pnpm lint` pass.

## Repository layout

```text
webskills/
  README.md                 # this file (humans + agents)
  AGENTS.md                 # kit index for agents working in this repo
  .github/workflows/
    upstream-canary.yml     # weekly default chain against @latest CLIs
  conventions/
    feature-directories.md  # preferred app layout (single source of truth)
  new-next-app/
    SKILL.md
    bin/webskills           # the command (Node, no dependencies)
    scripts/                # one script per step: init-next.sh, add-shadcn.sh, …
    templates/README.md
  add-accessibility/
    SKILL.md
    scripts/
    references/
    templates/
    fixtures/
  add-cybersecurity/
    SKILL.md
    scripts/
    references/
    templates/
    fixtures/
  add-pqc/
    SKILL.md
    scripts/
    references/
    templates/
    fixtures/
```

## Install (any host)

**The command** — put it on your `PATH`:

```bash
ln -s "$(pwd)/new-next-app/bin/webskills" ~/.local/bin/webskills
```

**Claude Code** — install as a plugin, then start a new session:

```bash
claude plugin marketplace add victornasar/webskills
claude plugin install webskills@webskills
```

Skills are then available as `/webskills:<skill>`. Other hosts:

Skills are discovered as **directories that contain `SKILL.md`**. Install each package you want as a top-level skill in your agent’s skills directory (names must stay `new-next-app`, `add-accessibility`, `add-cybersecurity`, `add-pqc`).

Examples:

```bash
# Cursor (personal)
ln -s "$(pwd)/new-next-app"      ~/.cursor/skills/new-next-app
ln -s "$(pwd)/add-accessibility" ~/.cursor/skills/add-accessibility
ln -s "$(pwd)/add-cybersecurity" ~/.cursor/skills/add-cybersecurity
ln -s "$(pwd)/add-pqc"           ~/.cursor/skills/add-pqc

# Generic agents dir (adjust path to your setup)
ln -s "$(pwd)/new-next-app"      ~/.agents/skills/new-next-app
ln -s "$(pwd)/add-accessibility" ~/.agents/skills/add-accessibility
ln -s "$(pwd)/add-cybersecurity" ~/.agents/skills/add-cybersecurity
ln -s "$(pwd)/add-pqc"           ~/.agents/skills/add-pqc
```

Or copy the folders instead of symlinking. Nested under `webskills/` is for **this kit’s source**; most hosts expect sibling skill folders at the skills root.

Project-scoped install: copy or symlink the same folders into a repo’s `.cursor/skills/` (or that host’s project skills path).

**Smoke test after install:** `webskills new /tmp/webskills-smoke` and confirm it ends with `pnpm build: passed` and `pnpm lint: passed`.

## Prerequisites

| Tool | Used by |
| --- | --- |
| Node.js ≥ 18.3 | `webskills` and all step scripts |
| pnpm | all steps (locked; no npm/yarn/bun switching) |
| Network | `npx` / `pnpm dlx` for CLIs |
| Clerk account | not needed — `add-clerk` uses accountless keys; claim the app later |

## Locked baselines (summary)

**init-next** — `create-next-app@latest` with: `--yes --ts --eslint --tailwind --app --no-src-dir --import-alias "@/*" --agents-md --empty --use-pnpm` plus `--no-agent-feedback`, and `--disable-git` only if `.git` already exists. Flags live in [`init-next.sh`](new-next-app/scripts/init-next.sh).

**add-shadcn** — `shadcn@latest init -d --base radix --css-variables --no-monorepo -y`, then add: `button` `input` `label` `card` `dialog` `dropdown-menu` `separator` `sonner` `skeleton`, then one `<Toaster />` in the root layout. Style ends up `radix-nova`, base color `neutral`, oklch CSS variables, RSC on. `form` omitted (current registry no-op). Flags live in [`add-shadcn.sh`](new-next-app/scripts/add-shadcn.sh).

**add-clerk** — `clerk@latest init --framework next --pm pnpm --accountless --no-skills -y`; if `components.json` exists, also `@clerk/ui` + the `shadcn` theme on `<ClerkProvider>` + `@clerk/ui/themes/shadcn.css`. Then `clerk doctor`. Every route stays public; protect pages individually with `await auth.protect()`. The CLI keeps host state in `~/Library/Preferences/clerk-cli/` (macOS). Flags live in [`add-clerk.sh`](new-next-app/scripts/add-clerk.sh).

**add-env** — no CLI; the script installs `@t3-oss/env-nextjs` + `zod`, reads variable names (never values) from `.env` / `.env.*`, and generates `lib/env.ts` (`z.string().min(1)` per name, `NEXT_PUBLIC_*` → client), `.env.example`, `!.env.example` in `.gitignore`, and `import "./lib/env"` atop `next.config.ts`. `SKIP_ENV_VALIDATION=1` bypasses validation (e.g. CI without secrets). New variables go in three places: the schema, `runtimeEnv`, `.env.example`. Template lives in [`add-env.sh`](new-next-app/scripts/add-env.sh).

**add-seo** — no CLI, no packages; the script adds `NEXT_PUBLIC_SITE_URL: z.url()` to `lib/env.ts` (+ `.env.example`, `.env.local` = localhost), writes `lib/site.ts` (name from `package.json`, description as a `TODO(seo)` placeholder, explicit `routes`), replaces the untouched root `metadata` (no canonical — it would be inherited by every page), and writes `sitemap.ts`, `robots.ts`, `opengraph-image.tsx` plus a `## SEO` section in `AGENTS.md`. Templates live in [`add-seo.sh`](new-next-app/scripts/add-seo.sh).

**add-guardrails** — no CLI; installs `@eslint/css` (dev) so the mobile-first ban covers CSS; the script writes `eslint.guardrails.mjs` (core `no-restricted-imports` / `no-restricted-syntax` / `no-restricted-properties`, `noInlineConfig: true`, `components/ui/**` ignored), pushes it last in `eslint.config.mjs`, and appends a `## Guardrails` section to `AGENTS.md`. `pnpm build` does not lint — the bans bite where `pnpm lint` runs, which is why `webskills new` runs both. Rules live in [`add-guardrails.sh`](new-next-app/scripts/add-guardrails.sh).

**add-accessibility** — zero required dependencies, works offline; provides read-only stack/tool detection (`detect.mjs`), static HTML/JSX/TSX/CSS auditing with baseline regression diffing (`static-audit.mjs`), and a 55-criterion WCAG 2.2 Level A & AA evidence report generator (`report.mjs`). Reuses project-local Playwright/axe-core/Lighthouse when installed and optionally integrates [`kinti/a11y-toolkit`](https://github.com/kinti/a11y-toolkit) (CLI/MCP) and selective [`weAAAre/a11y-agents-kit`](https://github.com/weAAAre/a11y-agents-kit) screen-reader MCPs. Includes WCAG 2.2 engineering guidance, a primary-sourced legal reference (non-legal-advice), an honest accessibility statement template, and fixture tests (`node add-accessibility/scripts/test-fixtures.mjs`).

**add-cybersecurity** — no CLI, no packages, read-only on the target. `detect.mjs` inventories routes, server actions, webhooks, proxy/middleware, auth and database libraries, env names, and `.env*` git status (values are never read). `static-audit.mjs` emits candidate signals across injection, authorization, Next.js, API, configuration, and supply-chain rules, each with a trace to perform; secret values are redacted. Reference checklist and report template live in `references/` and `templates/`. Self-test: `node add-cybersecurity/scripts/test-fixtures.mjs` (git-tracking tests need a non-sandboxed shell).

**add-pqc** — no CLI, no packages. Modes: `baseline` (lightweight Node engines + AGENTS note) and `audit` (default; read-only). `detect.mjs` inventories engines, OpenSSL/hybrid support, hosting signals, and crypto deps. `static-audit.mjs` flags RSA/EC/JWT algorithm pins, classical-only TLS groups, weak hashes, and experimental PQ packages (private keys redacted). Optional `probe-tls.mjs` checks outgoing hybrid negotiation to a user-named host. Distinguishes ML-KEM (key establishment) from ML-DSA/SLH-DSA (signatures). Self-test: `node add-pqc/scripts/test-fixtures.mjs`.

## App layout convention

After the baseline exists, prefer the structure in [`conventions/feature-directories.md`](conventions/feature-directories.md): thin `app/`, domain in `features/<name>/`, primitives in `components/ui/`, shared non-UI in `lib/`.

`webskills new` deliberately does **not** create that tree — it documents it in the generated README. Day-to-day work follows the convention.

## How agents should run a skill

1. Open the skill’s `SKILL.md`.
2. Follow steps in order; honor each completion criterion before moving on.
3. Treat `scripts/` as the source of truth for CLI flags.
4. Never scaffold into this kit directory.
5. On success: short report, stop. On failure: leave target as-is, report error, stop.

## Extending the kit

A deterministic new-app default belongs in `webskills new`: add a script under `new-next-app/scripts/`, a row in the `STEPS` list in [`bin/webskills`](new-next-app/bin/webskills) (with `optOut` / `requires` as needed), and a line in the README template's stack list. A skill is for work that needs an agent's judgment: add a sibling folder with its own `SKILL.md` (and optional `scripts/`), keep it thin and explicit-invocation, and point at [`conventions/feature-directories.md`](conventions/feature-directories.md) instead of forking layout rules. Either way, update [`AGENTS.md`](AGENTS.md) and this README.
