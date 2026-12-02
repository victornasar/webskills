---
name: add-cybersecurity
description: >-
  Read-only security audit of a Next.js App Router project from both red-team and blue-team
  views: maps architecture and trust boundaries, runs an offline static signal scanner, traces
  each candidate end to end (identity, ownership, validation, data access, response), and writes
  a classified report with severity, evidence, and a prioritized P0-P3 remediation roadmap.
  Makes no file edits to the target.
disable-model-invocation: true
---

# add-cybersecurity

Audit workflow, not a hardening scaffold. The scripts find **candidates**. The agent turns each candidate into a **confirmed** or **ruled-out** finding by tracing it through the code. Nothing is reported as a vulnerability on a pattern match alone.

Thin, explicit, and host-agnostic. Runs offline with zero dependencies. Never installs packages, never edits the target, never sends traffic to third-party systems.

## References & Templates

| File | Purpose |
| --- | --- |
| [`references/nextjs-security-checks.md`](references/nextjs-security-checks.md) | Attack categories, which apply to this architecture, what to trace, and each scanner rule's meaning |
| [`templates/security-report.md`](templates/security-report.md) | Report structure (the 10 deliverables) and per-finding fields |

## Scripts (deterministic, zero-dependency, offline)

| Script | Job |
| --- | --- |
| [`scripts/detect.mjs`](scripts/detect.mjs) | Read-only architecture and attack-surface inventory: router, route handlers, server action modules, webhooks, middleware/proxy, auth and DB libraries, env variable **names**, git-tracking of `.env*` files, advisory version check |
| [`scripts/static-audit.mjs`](scripts/static-audit.mjs) | Offline rule scanner. Emits candidate signals with rule id, file:line, severity, confidence, and the trace to perform. Secret values are never printed |
| [`scripts/test-fixtures.mjs`](scripts/test-fixtures.mjs) | QA suite: expected rules fire on the vulnerable fixture, the secure fixture yields only its known candidates, secrets are never printed, `.env` values are never read |

Fixtures: `fixtures/vulnerable/` (intentionally insecure, one example per rule) and `fixtures/secure/` (the same shape with controls in place). Both are skipped unless a scan passes `--include-fixtures`.

## Non-negotiable rules

1. **Static signal ≠ vulnerability.** A scanner hit is a candidate until a trace confirms it. Zero hits is not proof of security.
2. **Trace, don't grep.** Every reported finding names the path from untrusted input to the sensitive operation, and which control on that path was checked.
3. **Never print or copy secrets.** Report the variable name, file, and line. Never the value. If a value was seen, say so and recommend rotation.
4. **Never read `.env*` contents.** Use names, git-tracking, and ignore status only.
5. **Read-only on the target.** No edits, no installs, no `git` writes, no lockfile changes. The only files written are the scanner output under `/tmp` and the report.
6. **No active testing by default.** Proof-of-concept requests run only against a local development server the user is already running, and only when the user asks for them in the same turn. Never against a deployed or third-party system. No destructive requests (no real deletes, no real mail, payments, or webhooks). Use isolated test data.
7. **Honest severity.** Use the impact the trace establishes, not the worst case the pattern allows. A client-side read of a non-`NEXT_PUBLIC_` variable is not a leak, for example.

## Steps

1. **Resolve target**
   - Default: current workspace root. Use another path only if the user named one.
   - Completion: absolute target path chosen, and it contains a `package.json` or the user accepted that it does not.

2. **Self-hit guard**
   - Abort if the target is this skill package (`SKILL.md` with `name: add-cybersecurity`).
   - Completion: target is not the skill package.

3. **Architecture inventory (read-only)**
   - Run: `node <skill-dir>/scripts/detect.mjs "<target>" > /tmp/cyber-detect.json`
   - Read the JSON. Record: Next.js version and router, route handlers, server action modules, webhook routes, middleware/proxy and whether it gates routes, auth and database libraries, env names (server vs `NEXT_PUBLIC_`), tracked or non-ignored `.env*` files, and advisory status.
   - If `router` is `none`, stop: this is not an App Router project. Report that and stop.
   - Completion: inventory captured with names only.

4. **Static signals**
   - Run: `node <skill-dir>/scripts/static-audit.mjs "<target>" --format json --out /tmp/cyber-static.json`
   - Read the summary. Group candidates by rule. Do not treat the count as a score.
   - Completion: candidate list captured, with rule id, file, and line.

5. **Map trust boundaries** (Phase 1 in the brief)
   - Write the boundary map from the inventory: client components, server actions, route handlers, proxy or middleware, database, third-party APIs, uploads and storage, and env. Mark where untrusted input enters (URL, query, headers, cookies, body, FormData, uploaded files, webhook payloads).
   - Completion: each entry point labeled with its trust level.

6. **Trace each candidate** (Phase 3)
   - For every candidate, and for every server action export and route handler method, trace: untrusted input → entry point → **identity check** (`auth()`, `currentUser()`, session check) → **ownership or role check** on the specific record → **validation** (schema, allowlist, size, type) → **data access** (query shape, whether the predicate includes the caller) → **response** (what fields leave the server).
   - Look for the controls wherever they actually live: a helper imported from another file, middleware, a shared wrapper. A missing check in the file is only a candidate until you have looked at the imports and the call sites.
   - Attempt to break each control: swap an id for another user's, remove the auth header, send a redirect to an external host, send a body with extra fields, use a path with `..`.
   - Classify each candidate as **Confirmed (traced)**, **Potential: needs investigation** (a fact you cannot establish statically, such as a runtime setting or a platform-level control), or **Ruled out** (the trace shows the control).
   - Completion: every candidate and every mutating entry point has a classification with the trace written down.

7. **Attack categories** (Phase 2)
   - Walk the categories in [`references/nextjs-security-checks.md`](references/nextjs-security-checks.md). For any category this project does not have the surface for (no uploads, no webhooks, no database), record the exclusion and why.
   - Completion: every category is either assessed or excluded with a reason.

8. **Optional runtime confirmation** (only if the user asked for proof-of-concept testing in this turn)
   - Requirements: the user has a local dev server running (`http://localhost`), the test data is isolated, and the request is non-destructive (reads, or writes to test records only).
   - Do not start `dev`, `build`, or any process yourself unless the user asks in the same turn.
   - Completion: each confirmed finding is marked **Confirmed (reproduced)** with the exact request and response shape, or the reason it could not be run.

9. **Defensive controls assessment** (Phase 4)
   - For each control in the brief's list (auth, authorization, validation, session, headers and CSP, CSRF, rate limiting, logging, error handling, backup, dependencies, secrets), state whether it exists, and whether it is **correctly implemented**, with the evidence. Absence of a control is a finding only if the architecture needs it.
   - Completion: controls table written.

10. **Dependencies and supply chain**
    - Read the advisory check from step 3. Do not query the network from the scripts.
    - If the user asks, run `pnpm audit` in the target as a read-only check and quote its summary. Otherwise say it was not run.
    - Check the scanner's supply-chain rules (`@latest` execution, `strict-dep-builds=false`) and any `.github/workflows` that use `pull_request_target`.
    - Completion: dependency status reported with the exact command run, or marked not run.

11. **Classify and prioritize** (Phase 5 and 6)
    - Assign severity from the Critical, High, Medium, Low, Informational definitions in the reference. Assign P0 to P3 by time-to-fix, with complexity and dependencies.
    - Completion: every finding has a severity and a priority.

12. **Write the report**
    - Use [`templates/security-report.md`](templates/security-report.md). Include the 10 deliverables. Where a finding has a fix, give a corrected code example in the report only. Do not apply it to the target.
    - Keep the report honest about scope: static signals, traced paths, and what was not tested.
    - Completion: report written. Clean up temporary JSON in `/tmp` only if the user asks.

13. **Report and stop**
    - Summarize: target, Next.js version and router, counts by severity and status, the top P0 items, what was not tested, and the path to the full report.
    - Do not edit files, install, commit, deploy, start `dev`, or open a browser unless the user asks in the same turn.
    - Completion: minimal report delivered; no unsolicited follow-on.

## Failure handling

- **Scanner exits 1:** usage or path problem. Fix the arguments and rerun. Do not fall back to manual grep for the summary.
- **`detect.mjs` exits 2:** self-hit guard fired. Point the target at the application.
- **Git unavailable or the target is not a git root:** `.env*` tracking is reported as `null`. Say the check was not possible; do not assume.
- **A trace cannot be completed** (the auth lives in an external service, a platform setting, or a file you cannot read): mark `Potential: needs investigation` and name what would settle it.
- **A finding looks real but cannot be confirmed statically:** keep it as potential. Do not upgrade it to confirmed.

## Must not

- Report a scanner signal as a vulnerability without the trace.
- Print secret values, read `.env*` contents, or copy them into the report.
- Edit, install into, or commit to the target.
- Run proof-of-concept requests without an explicit same-turn request and a local target.
- Claim the project is secure because no signals fired.
- Inflate severity to match the worst case a pattern allows.
