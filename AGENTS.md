# AGENTS

This repository is a **skill kit**, not an application. New apps come from one command, [`new-next-app/bin/webskills`](new-next-app/bin/webskills), which runs the step scripts in `new-next-app/scripts/` and proves the result with `pnpm build` + `pnpm lint`. Host agents (Cursor, Claude Code, Codex, Windsurf, etc.) load the skill packages under this tree and follow their `SKILL.md` process.

## Read first

| Doc | When |
| --- | --- |
| [README.md](README.md) | Overview, philosophy, install, pipeline |
| [conventions/feature-directories.md](conventions/feature-directories.md) | Preferred app layout after init |

## Skills (run explicitly)

| Skill | Path | Job |
| --- | --- | --- |
| `new-next-app` | [new-next-app/SKILL.md](new-next-app/SKILL.md) | Runs `webskills new`: new Next.js App Router app with the kit defaults, proven by `pnpm build` + `pnpm lint` |
| `add-accessibility` | [add-accessibility/SKILL.md](add-accessibility/SKILL.md) | WCAG 2.2 Level A & AA engineering workflow (build, audit, remediate, verify, pre-release, maintain), offline scripts, 55-criterion ledger, legal reference, optional `a11y-toolkit` & `weAAAre` MCP integration |
| `add-cybersecurity` | [add-cybersecurity/SKILL.md](add-cybersecurity/SKILL.md) | Read-only Next.js App Router security audit: architecture and trust-boundary map, offline static signal scanner, end-to-end tracing of each candidate, classified report with P0–P3 roadmap. No target edits |
| `add-pqc` | [add-pqc/SKILL.md](add-pqc/SKILL.md) | Post-quantum cryptography readiness: baseline defaults for new apps or audit of runtime/OpenSSL, TLS ownership, crypto inventory (RSA/ECDSA/JWT), hybrid KE (`X25519MLKEM768`); optional TLS probe; no secrets printed |

Each skill is **user-invoked** (`disable-model-invocation: true`). Do not auto-run them. Flag sources of truth live in `scripts/` — do not invent flags.

## Kit rules

- Do not scaffold apps into this kit directory (`webskills new` refuses).
- New-app defaults go in `webskills new` as a step script; skills are only for work that needs judgment.
- `.github/workflows/upstream-canary.yml` runs the default chain weekly against `@latest` CLIs.
- Failures: leave the target tree as-is; surface the error; stop.
- Success: minimal report, then stop — no unsolicited `dev`, browser, commit, or deploy.
