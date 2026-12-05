---
name: add-pqc
description: >-
  Post-quantum cryptography readiness for Next.js web apps: establish a lightweight
  PQ-aware baseline on new projects, or audit existing projects for runtime/OpenSSL
  posture, TLS termination ownership, cryptographic inventory (RSA/ECDSA/Ed25519/JWT),
  and hybrid key-exchange (X25519MLKEM768) gaps. Offline detectors plus optional TLS
  probe; never prints secrets; requires approval before breaking auth/cert/protocol changes.
disable-model-invocation: true
---

# add-pqc

Post-quantum readiness workflow for web apps — **not** a general security audit (use `add-cybersecurity` for that) and **not** a cryptography rewrite kit.

Thin, explicit, host-agnostic. Deterministic scanners run offline with zero dependencies. Optional TLS probe uses the network only when the user names a host. Never print private keys, credentials, or `.env` values.

For a typical new Next.js app: modern Node engines, awareness that ingress hybrid TLS is usually host-owned, sensible JWT algorithm visibility, and a short readiness report. For enterprise stacks: deeper inventory, migration planning, and verification evidence.

## References & Templates

| File | Purpose |
| --- | --- |
| [`references/pqc-standards.md`](references/pqc-standards.md) | NIST FIPS 203/204/205, hybrid TLS, CNSA 2.0 context, verification vocabulary |
| [`references/stack-responsibility.md`](references/stack-responsibility.md) | Who owns incoming/outgoing TLS and crypto for Vercel, Cloudflare, AWS, JWT, DB, IdPs |
| [`templates/pqc-report.md`](templates/pqc-report.md) | Readiness report structure (10 sections) |

## Scripts (deterministic, zero-dependency)

| Script | Job |
| --- | --- |
| [`scripts/detect.mjs`](scripts/detect.mjs) | Runtime/OpenSSL inventory, engines assessment, hosting signals, crypto dependency list, cert/key **paths** only |
| [`scripts/static-audit.mjs`](scripts/static-audit.mjs) | Offline candidates: RSA/EC/JWT algs, TLS pins, weak hashes, experimental PQ deps; private key lines redacted |
| [`scripts/probe-tls.mjs`](scripts/probe-tls.mjs) | Optional **outgoing** TLS probe to a user-named host (protocol + ephemeral group) |
| [`scripts/test-fixtures.mjs`](scripts/test-fixtures.mjs) | QA suite against `fixtures/vulnerable` and `fixtures/baseline-ok` |

## Non-negotiable rules

1. **Static signal ≠ quantum-safe.** Never claim an app is quantum-safe because the scanner was quiet or hybrid TLS is on somewhere.
2. **KEM ≠ signature.** ML-KEM (FIPS 203) is key establishment. ML-DSA / SLH-DSA are signatures. Never recommend ML-KEM as an RSA/ECDSA signature replacement.
3. **Separate incoming and outgoing TLS.** Edge/host usually owns browser→app; Node/OpenSSL owns app→API. Do not tell the app to “configure Vercel ciphers.”
4. **Never print secrets.** Redact private keys. Never read `.env*` values. Report variable **names** and file paths only.
5. **No experimental PQ deps by default.** Do not add `liboqs` / research bindings to a normal Next.js app to “check a box.”
6. **Approval before breaking changes.** Auth algorithms, certificate/key formats, and protocol changes that can break clients or IdPs require explicit same-turn user approval.
7. **Honest verification labels:** `Verified` | `Partially verified` | `Not supported` | `Unknown / requires external verification`.
8. **Do not duplicate `add-cybersecurity`.** No XSS/IDOR/authz tracing here. Crypto and PQ readiness only.
9. **Read-only by default in audit mode.** Baseline may apply minimal non-breaking defaults (engines + AGENTS note) after stating them. Remediations beyond that need approval.

## Modes

| Mode | When | Edits target? |
| --- | --- | --- |
| **baseline** | New / greenfield app (or user asks to establish PQ-ready defaults) | Only minimal safe defaults after stating them; breaking crypto still needs approval |
| **audit** | Existing app (default if unspecified) | No edits unless user asks to remediate and approves |
| **remediate** | User explicitly asks to apply safe fixes from an audit | Only approved items |

## Steps

1. **Resolve target & mode**
   - Default target: current workspace root. Use another path only if named.
   - Default mode: `audit`. Use `baseline` when the user asks for new-project defaults or the app is clearly a fresh `init-next` tree with no custom crypto.
   - Completion: absolute path + mode recorded.

2. **Self-hit guard**
   - Abort if the target is this skill package (`SKILL.md` with `name: add-pqc`).
   - Completion: target is not the skill package.

3. **Inventory (read-only)**
   - Run: `node <skill-dir>/scripts/detect.mjs "<target>" > /tmp/pqc-detect.json`
   - Record: Next version/router, `engines.node`, scanner Node/OpenSSL, hybrid support evidence, hosting signals, crypto deps, auth/DB libs, cert/key **paths**, standards reminder.
   - Completion: inventory JSON read; no secret values captured.

4. **Static cryptographic signals**
   - Run: `node <skill-dir>/scripts/static-audit.mjs "<target>" --format json --out /tmp/pqc-static.json`
   - Group candidates by rule and by role (`key-establishment` | `signature` | `symmetric` | `configuration` | `inventory`).
   - Completion: candidate list captured without private key contents.

5. **Map responsibility (incoming vs outgoing)**
   - Using [`references/stack-responsibility.md`](references/stack-responsibility.md), label each concern: application / runtime / hosting / external.
   - For Vercel/Cloudflare ingress: treat hybrid TLS as **host-owned** unless evidence says otherwise; recommend app changes only for engines, outbound runtime, and app-owned crypto.
   - Completion: short ownership table written.

6. **Optional outgoing TLS probe** (only if the user named a host or asked to verify a peer in this turn)
   - Run: `node <skill-dir>/scripts/probe-tls.mjs "<host>" [--servername <sni>]`
   - Record protocol, `ephemeralKeyInfo`, and whether the group name looks hybrid (`MLKEM`). Mark **Verified** for this runtime→host path only.
   - Do not probe random third parties. Do not probe production in a destructive way (handshake only).
   - Completion: probe JSON summarized, or explicitly skipped with `Unknown`.

7. **Classify findings**
   - Prioritize: outdated Node engines blocking outbound hybrid (P1/P2), classical-only TLS pins (P1), app-owned RSA JWT signing (P2 migration plan), IdP-owned RSA JWT (informational / external), experimental PQ packages (P1 remove or justify), private keys in repo (P0 rotate — coordinate with security practice, do not print).
   - Apply standards from [`references/pqc-standards.md`](references/pqc-standards.md).
   - Completion: each item has owner, priority, verification status.

8. **Baseline defaults** (baseline mode only)
   - State the planned non-breaking changes, then apply if appropriate:
     - Set or raise `package.json` `engines.node` to `">=22.20.0"` (floor) or `">=24.5.0"` (preferred for greenfield / Vercel guidance).
     - If `AGENTS.md` exists and has no `## Post-quantum cryptography` section, append a short section: prefer modern Node, host-owned ingress TLS, no experimental PQ deps, inventory JWT algs, never commit private keys.
   - Align hosting runtime (e.g. Vercel Node version) with engines when the project clearly configures it — do not invent dashboard clicks as code edits.
   - Do **not** change JWT `alg`, certificate files, or TLS group lists without approval.
   - Completion: edits listed, or skipped with reason.

9. **Remediate** (only when mode is remediate or user approved specific items)
   - Apply only approved items. Prefer runtime upgrades and removing classical-only pins over new crypto libraries.
   - Completion: change table filled; unapproved items left as recommendations.

10. **Write the report**
    - Use [`templates/pqc-report.md`](templates/pqc-report.md). Fill all 10 sections. Include exact verification commands and their limitations.
    - Completion: report written (path or in-chat). Clean `/tmp/pqc-*.json` only if the user asks.

11. **Report and stop**
    - Summarize: mode, readiness posture, top priorities, what was implemented, what remains external, verification evidence.
    - Do not start `dev`, open a browser, commit, or deploy unless the user asks in the same turn.
    - Completion: minimal report delivered.

## Failure handling

- **Scanner exits 1:** fix arguments; do not invent a manual substitute summary.
- **`detect.mjs` exits 2:** self-hit guard — point at the application.
- **Probe exits 3:** mark outgoing hybrid `Unknown` / failed; keep the rest of the audit.
- **Provider docs disagree with this skill’s dated notes:** trust the primary doc, say so, and avoid over-claiming.

## Must not

- Recommend ML-KEM as a JWT or code-signing algorithm.
- Replace IdP/JWT algorithms without approval and a compatibility plan.
- Add experimental PQ npm packages to “enable PQC” on a standard Vercel/Cloudflare app.
- Claim quantum safety from static analysis alone.
- Print private keys or `.env` values.
- Duplicate `add-cybersecurity` attack-surface tracing.
- Edit the target in `audit` mode without an explicit remediate/approval request.

## Self-test

```bash
node add-pqc/scripts/test-fixtures.mjs
```
