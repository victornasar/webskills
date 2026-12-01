---
name: add-accessibility
description: >-
  Comprehensive WCAG 2.2 Level A & AA accessibility engineering skill supporting
  build, audit, remediate, verify, pre-release, and maintain modes. Works
  offline with zero required dependencies, reuses project-local Playwright/axe
  tools, and integrates optional external MCP/CLI engines (a11y-toolkit,
  weAAAre screen-reader MCPs) when available.
disable-model-invocation: true
---

# add-accessibility

Accessibility engineering workflow targeting **WCAG 2.2 Level A & AA** (55 active criteria; 4.1.1 removed). Thin, explicit, and host-agnostic: runs offline with deterministic scripts, reuses existing project dependencies, and integrates optional external engines (`kinti/a11y-toolkit`, selective `weAAAre/a11y-agents-kit` screen-reader MCPs) without requiring any of them.

## References & Templates

| File | Purpose |
| --- | --- |
| [`references/wcag-22-engineering.md`](references/wcag-22-engineering.md) | All 55 WCAG 2.2 A/AA criteria, 18 engineering domains, React & Next.js App Router guidance |
| [`references/legal-reference.md`](references/legal-reference.md) | Primary-sourced legal context (ADA Title II/III, DOJ, 504, 508, CA Unruh/CDPA/9th Cir., EAA) & boundaries |
| [`references/tooling-and-mcp.md`](references/tooling-and-mcp.md) | Tooling hierarchy, optional MCP/CLI setup (`a11y-toolkit`, `weAAAre`, `CarlasHub`), testing protocols |
| [`templates/audit-report.md`](templates/audit-report.md) | Structured evidence report & 7-state status taxonomy |
| [`templates/accessibility-statement.md`](templates/accessibility-statement.md) | Honest accessibility statement template (no auto-conformance or certification claims) |

## Scripts (deterministic, zero-dependency, offline)

| Script | Job |
| --- | --- |
| [`scripts/detect.mjs`](scripts/detect.mjs) | Read-only stack, package manager, installed a11y deps, CLI, and MCP detector |
| [`scripts/static-audit.mjs`](scripts/static-audit.mjs) | Offline HTML/JSX/TSX/CSS static audit + `--baseline` regression diffing |
| [`scripts/report.mjs`](scripts/report.mjs) | Generates Markdown/JSON evidence report with 55-criterion WCAG 2.2 A/AA ledger |
| [`scripts/test-fixtures.mjs`](scripts/test-fixtures.mjs) | QA suite verifying detection, fixtures, regression diffing, and report invariants |

## Non-negotiable rules

1. **Automated ≠ conformance.** Never treat zero automated findings as proof of WCAG conformance, ADA compliance, or lawsuit immunity.
2. **Never fabricate evidence.** Never claim a test, browser check, or screen-reader pass ran unless it actually executed.
3. **No blind installs or unsolicited edits.** Never modify `package.json`, lockfiles, or application files without inspecting them and explaining why.
4. **No silencing ARIA.** Never add redundant or fake ARIA attributes just to silence a scanner. Prefer native HTML semantics and fix issues at the shared-component level (`components/ui/`, `features/<name>/`).
5. **No legal advice.** Distinguish legal requirements from engineering standards. Never claim WCAG 2.2 AA is universally mandated by statute for every private business, and never decide exemptions, undue burden, or fundamental alteration. Defer legal questions to counsel (see [`references/legal-reference.md`](references/legal-reference.md)).
6. **Exact status taxonomy.** Every finding and criterion must use one of:
   - `Confirmed automated failure`
   - `Potential barrier`
   - `Manual verification required`
   - `Not tested`
   - `Not applicable`
   - `Fixed and verified`
   - `Fixed but not verified`

## Supported Modes

Choose the mode matching the user's request (default to **Audit** if unspecified):

| Mode | Goal | Primary actions |
| --- | --- | --- |
| **Build accessible** | Bake WCAG 2.2 AA into new pages/components | Apply [`references/wcag-22-engineering.md`](references/wcag-22-engineering.md) while authoring; run `static-audit.mjs` + available local checks before finishing |
| **Audit** | Inspect source & rendered pages; produce prioritized report | Run `detect.mjs` → `static-audit.mjs` → available local/external rendered checks → `report.mjs`; leave app files untouched |
| **Remediate** | Fix real barriers in code (shared-component level first) | Inspect existing components; apply minimal semantic fixes preserving architecture/design; add regression tests; record code changes per finding |
| **Verify** | Re-run checks and confirm fixes work | Re-run `static-audit.mjs` (with `--baseline` when available), local Playwright/axe/lint checks, and keyboard/zoom checks; mark `Fixed and verified` only for executed checks, else `Fixed but not verified` |
| **Pre-release** | Thorough accessibility review before shipping | Full audit (static + rendered + keyboard + 320px reflow + 200% text resize + reduced motion + screen-reader check if available); update report & honest accessibility statement if requested |
| **Maintain** | Prevent regressions over time | Save baseline JSON (`static-audit.mjs --out`), wire regression diffing (`--baseline`) or existing Playwright/axe CI tests, document project rules in `AGENTS.md` if requested |

## Steps

1. **Resolve target & mode**
   - Default target: current workspace root. Use another path/URL only if named.
   - Identify requested mode: Build, Audit, Remediate, Verify, Pre-release, or Maintain.
   - Completion: absolute target path and mode chosen.

2. **Self-hit guard**
   - Abort if the target is this skill package (`SKILL.md` with `name: add-accessibility`).
   - Completion: target is not the skill package.

3. **Detect stack & available tooling (read-only)**
   - Run: `node <skill-dir>/scripts/detect.mjs "<target>"`
   - Respect detected framework (Next.js App Router, React, static HTML, etc.), package manager (`pnpm`, `npm`, `yarn`, `bun`), and layout (`app/` vs `src/app/`, `components/ui/`, `features/`).
   - Never modify `package.json` or lockfiles unless the user explicitly asks and the reason is stated.
   - Completion: capability JSON inspected; available local and optional external tools known.

4. **Run checks (reuse local tools first; offline fallback always works)**
   - Always run deterministic static audit:
     `node <skill-dir>/scripts/static-audit.mjs "<target>" --format json --out /tmp/a11y-static.json`
   - If the target has a running URL or dev server and **project-local** Playwright + `@axe-core/playwright` (or `axe-core` / `lighthouse`) are installed, run them.
   - If **`a11y-toolkit`** MCP or CLI is available, use it for rendered DOM, contrast-over-images, 320px reflow, keyboard, forms, reduced motion, and blindfold checks.
   - If a **`weAAAre`** screen-reader MCP (`virtual-screen-reader-auditor`, `voiceover-auditor`, or `nvda-auditor`) is configured, run screen-reader checks on key flows.
   - If browser/MCP tools are unavailable, record them as `Not tested` / `Manual verification required` — never fabricate results.
   - Completion: executed checks recorded with exact tool names and versions.

5. **Generate evidence report (Audit / Pre-release / Verify)**
   - Run: `node <skill-dir>/scripts/report.mjs --audit /tmp/a11y-static.json --mode "<Mode>" --format md`
   - Merge any executed rendered, keyboard, responsive/zoom, or screen-reader findings into the report using [`templates/audit-report.md`](templates/audit-report.md).
   - Every finding must document: affected page & component, WCAG criterion, severity & user impact, evidence, root cause, recommended correction, actual code changes, regression test, and verification result.
   - Completion: honest report produced with 55-criterion ledger, manual checks still required, and known limitations.

6. **Remediate & verify (Remediate / Build / Verify modes)**
   - Inspect existing files before editing; preserve architecture, styling system, and lint guardrails (e.g., `add-guardrails` bans `useEffect` and upper-bound breakpoints).
   - Fix root causes at the shared-component level (`components/ui/`, shared form/dialog primitives) rather than patching duplicates one by one.
   - Do not add unnecessary ARIA to silence scanners.
   - Add a targeted regression test (using the project's existing test runner) where applicable.
   - Re-run checks (`static-audit.mjs --baseline ...`, project lint/tests, rendered checks) and mark each fixed item `Fixed and verified` (if re-tested and passing) or `Fixed but not verified` (if runtime/manual verification could not be executed).
   - Completion: fixes applied, regression tests noted, verification status honestly updated.

7. **Accessibility statement (only when requested)**
   - Draft from [`templates/accessibility-statement.md`](templates/accessibility-statement.md) using only executed tests, real known barriers, a real feedback contact, and today's review date. Never claim certification or full conformance automatically.
   - Completion: honest draft delivered for human/legal review.

8. **Report and stop**
   - Summarize: target, mode, tools actually executed (with versions), findings/remediation counts by status, manual checks still required, and known limitations.
   - On failure: leave the target tree as-is, surface the error, stop.
   - Do not start `dev`, open a browser, commit, or deploy unless the user asks.
   - Completion: concise, honest report delivered; no unsolicited follow-on.
