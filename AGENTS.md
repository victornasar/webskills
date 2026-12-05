# AGENTS

This repository is a **skill kit**, not an application. Host agents (Cursor, Claude Code, Codex, Windsurf, etc.) load the packages under this tree and follow their `SKILL.md` process.

## Read first

| Doc | When |
| --- | --- |
| [README.md](README.md) | Overview, philosophy, install, pipeline |
| [conventions/feature-directories.md](conventions/feature-directories.md) | Preferred app layout after init |

## Skills (run explicitly)

| Skill | Path | Job |
| --- | --- | --- |
| `init-next` | [init-next/SKILL.md](init-next/SKILL.md) | Greenfield empty Next.js App Router baseline |
| `add-shadcn` | [add-shadcn/SKILL.md](add-shadcn/SKILL.md) | Locked shadcn/ui + core primitives on an existing app |
| `add-clerk` | [add-clerk/SKILL.md](add-clerk/SKILL.md) | Clerk auth infrastructure via official CLI (+ shadcn theme when present) |
| `add-env` | [add-env/SKILL.md](add-env/SKILL.md) | Build-time env validation (t3-env + zod) adopting existing `.env*` names |
| `add-seo` | [add-seo/SKILL.md](add-seo/SKILL.md) | SEO plumbing via Next.js built-ins; content left as `TODO(seo)` in `lib/site.ts` |
| `add-guardrails` | [add-guardrails/SKILL.md](add-guardrails/SKILL.md) | ESLint bans as errors: no effects, `process.env` only in `lib/env`, feature public APIs, mobile-first styles, no inline disables |
| `add-accessibility` | [add-accessibility/SKILL.md](add-accessibility/SKILL.md) | WCAG 2.2 Level A & AA engineering workflow (build, audit, remediate, verify, pre-release, maintain), offline scripts, 55-criterion ledger, legal reference, optional `a11y-toolkit` & `weAAAre` MCP integration |
| `add-cybersecurity` | [add-cybersecurity/SKILL.md](add-cybersecurity/SKILL.md) | Read-only Next.js App Router security audit: architecture and trust-boundary map, offline static signal scanner, end-to-end tracing of each candidate, classified report with P0–P3 roadmap. No target edits |
| `add-pqc` | [add-pqc/SKILL.md](add-pqc/SKILL.md) | Post-quantum cryptography readiness: baseline defaults for new apps or audit of runtime/OpenSSL, TLS ownership, crypto inventory (RSA/ECDSA/JWT), hybrid KE (`X25519MLKEM768`); optional TLS probe; no secrets printed |
| `init-readme` | [init-readme/SKILL.md](init-readme/SKILL.md) | Minimal project README + light AGENTS.md Project blurb |

Each skill is **user-invoked** (`disable-model-invocation: true`). Do not auto-run them. Flag sources of truth live in each skill’s `scripts/` when present — do not invent flags.

## Kit rules

- Do not scaffold apps into this kit directory (self-hit guards in each skill).
- Do not merge these skills into one mega-process unless the human asks.
- Failures: leave the target tree as-is; surface the error; stop.
- Success: minimal report, then stop — no unsolicited `dev`, browser, commit, or deploy.
