# Security Audit Report

> **Scope note:** This audit covers static signals, traced code paths, and any runtime checks listed under Section 7. A finding list is not a certification. Zero findings does not mean the application is secure. Platform controls outside the repository are marked Potential until evidence is provided.

## 1. Executive security assessment

- **Target:** `[path or project name]`
- **Date:** `[YYYY-MM-DD]`
- **Next.js:** `[version]`, router `[app | pages]`
- **Overall posture:** `[one sentence, grounded in the traced findings]`
- **Confirmed findings:** Critical `[n]`, High `[n]`, Medium `[n]`, Low `[n]`, Informational `[n]`
- **Potential findings needing investigation:** `[n]`
- **Top P0 items:** `[titles]`
- **Not tested:** `[list]`

## 2. Architecture and trust boundaries

| Component | Location | Trust level | Notes |
| --- | --- | --- | --- |
| Pages (Server Components) | `[paths]` | Public or session | |
| Client Components | `[count, notable paths]` | Untrusted (runs in browser) | |
| Server Actions | `[paths]` | Public endpoint | Each export is callable |
| Route Handlers | `[paths and methods]` | Public endpoint | |
| Proxy or middleware | `[path or none]` | Gate or header-only | |
| Auth provider | `[name]` | Identity source | |
| Database | `[ORM and access rules]` | Trusted, reached via app code | |
| Uploads and storage | `[paths or none]` | Untrusted input | |
| Outbound requests | `[hosts or dynamic]` | Untrusted if URL is input | |
| Environment | `[server names, public names]` | Server secrets stay server-side | Values not recorded |

**Untrusted input entry points:** `[URL, query, headers, cookies, body, FormData, uploads, webhook payloads]`

## 3. Attack surface inventory

| Surface | Count | Files | Auth check present | Ownership check present | Validation present |
| --- | --- | --- | --- | --- | --- |
| Server Action exports | `[n]` | `[file:line]` | `[yes / no / helper: name]` | `[yes / no]` | `[yes / no]` |
| Route Handler methods | `[n]` | `[file:method]` | | | |
| Webhook routes | `[n]` | | | | |
| Redirect sinks | `[n]` | | | | |
| Outbound fetch sinks | `[n]` | | | | |
| Upload handlers | `[n]` | | | | |

## 4. Confirmed vulnerabilities

Repeat this block for each finding. Order by priority, then severity.

### `[FINDING-001]` `[Short title]`

- **Status:** `Confirmed (reproduced)` | `Confirmed (traced)`
- **Severity:** `Critical` | `High` | `Medium` | `Low` | `Informational`
- **Priority:** `P0` | `P1` | `P2` | `P3`
- **Affected file and lines:** `[path:line-line]`
- **Category:** `[e.g. 3.1 Authorization, IDOR]`
- **Scanner signal:** `[rule id, or "none, found by trace"]`
- **Explanation:** `[what is wrong, in terms of the code path]`
- **Trace:** `[untrusted input] → [entry point file:line] → [identity check: present/absent, where] → [ownership check] → [validation] → [data access file:line] → [response]`
- **Realistic attack scenario:** `[who the attacker is, what they do, what they get]`
- **Preconditions:** `[e.g. any signed-in user; no special role; reachable from internet]`
- **Potential impact:** `[concrete: which records, which actions, what data type]`
- **Proof of concept:** `[exact request and expected response shape, using isolated test data against a local server; or "not run: reason"]`
- **Recommended remediation:** `[the control to add, and where it belongs]`
- **Corrected code example:** (report only; not applied to the target)

```ts
// corrected example
```

- **Verification to run after the fix:** `[the trace or test that would show it is fixed]`

## 5. Potential vulnerabilities requiring further investigation

| ID | Candidate | Scanner rule or source | What would settle it | Owner |
| --- | --- | --- | --- | --- |
| POT-001 | `[e.g. ownership may be enforced in a shared helper]` | `[rule id]` | `[read helper at file:line; check every call site]` | `[name or team]` |

## 6. Existing security controls and effectiveness

| Control | Present | Correctly implemented | Evidence | Gap |
| --- | --- | --- | --- | --- |
| Identity verification (server-side) | | | `[file:line]` | |
| Resource ownership checks | | | | |
| Role and privilege checks | | | | |
| Input validation (schema, allowlist) | | | | |
| Database access rules | | | | |
| Session security (flags, expiry, rotation) | | | | |
| Security headers and CSP | | | | |
| CSRF protection | | | | |
| Rate limiting | | | | |
| Logging and monitoring | | | | |
| Error handling (no detail leak) | | | | |
| Backup and recovery | | | Outside repository: Potential | |
| Dependency management | | | `[advisory status, lockfile]` | |
| Secret management | | | `[names only; tracked status]` | |

**Effectiveness rule:** a control counts as present only when the trace shows it runs on the path, before the sensitive operation, and cannot be skipped.

## 7. Attack scenarios and proof-of-concept demonstrations

| Scenario | Findings used | Environment | Result | Notes |
| --- | --- | --- | --- | --- |
| `[e.g. cross-user record update]` | `[FINDING-001]` | `[local dev server, isolated test users]` | `[reproduced / not run: reason]` | `[no real data touched]` |

Rules for PoC entries: local server only, isolated test data, non-destructive requests, no third-party systems, no real mail, payments, or webhooks.

## 8. Prioritized remediation roadmap

| Priority | Item | Findings | Complexity | Dependencies | Owner |
| --- | --- | --- | --- | --- | --- |
| P0 | Fix before production | | S / M / L | | |
| P1 | Fix before handling sensitive user data | | | | |
| P2 | Important hardening | | | | |
| P3 | Longer-term improvement | | | | |

Complexity: S (under a day, one module), M (a few modules, tests), L (cross-cutting, schema or infra change).

## 9. Overall security maturity assessment

| Area | Level | Basis |
| --- | --- | --- |
| Identity and session | `[Absent / Ad hoc / Defined / Enforced / Verified]` | `[traced evidence]` |
| Authorization | | |
| Input handling | | |
| Secrets and configuration | | |
| Dependencies and supply chain | | |
| Monitoring and response | | |

Level meanings: Absent (no control), Ad hoc (some control on some paths), Defined (documented and applied in most paths), Enforced (applied everywhere and checked by tests or lint), Verified (checked by tests or a periodic review with evidence).

## 10. Recommended ongoing security practices

- `[practice tied to a gap found in this audit]`
- Keep the scanner in CI with `--fail-on high` once the baseline findings are resolved, and treat new signals as review items.
- Add a test per authorization rule that calls each Server Action and Route Handler as another user and expects a denial.
- Review every new Server Action, Route Handler, redirect, and outbound fetch in code review against Section 3 of the reference.

## Appendix: method and limits

- **Commands run:** `[exact commands with exit status]`
- **Files scanned:** `[count, from scanner output]`
- **Not tested:** `[runtime, load, platform config, third-party services]`
- **Scanner limits:** line- and file-oriented; cannot follow imports or resolve types. Each finding above has a trace.
