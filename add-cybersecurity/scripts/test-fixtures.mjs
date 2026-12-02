#!/usr/bin/env node
/**
 * QA suite for add-cybersecurity scripts and fixtures.
 * Offline, zero dependencies, uses only Node's built-in assert, fs, and child_process.
 * Creates temporary projects under the OS temp dir and removes them afterwards.
 *
 * Usage: node test-fixtures.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(__dirname, "..");
const detectScript = path.join(__dirname, "detect.mjs");
const auditScript = path.join(__dirname, "static-audit.mjs");
const vulnerableDir = path.join(skillRoot, "fixtures", "vulnerable");
const secureDir = path.join(skillRoot, "fixtures", "secure");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "add-cyber-test-"));

// Known fake secret used only for the redaction test. Built at runtime so no secret-shaped literal
// is committed to the repository.
const FAKE_PROVIDER_BODY = ["x", "Y", "7"].join("").repeat(7);
const FAKE_PROVIDER_TOKEN = "sk_" + "live_" + FAKE_PROVIDER_BODY;
const FAKE_GENERIC_VALUE = "q8VxT2mWp7LrZk4Nd9Hs"; // present in fixtures/vulnerable/lib/config.ts
const FAKE_ENV_VALUE = "envvalue-7f3a9c21b8d4";

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function run(script, args, opts = {}) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8", ...opts });
}

function audit(dir, extra = []) {
  const res = run(auditScript, [dir, "--include-fixtures", ...extra]);
  assert.equal(res.status, 0, `static-audit exited ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

function pairs(report) {
  return report.findings.map((f) => `${f.ruleId} ${f.file}`);
}

function makeProject(name, files) {
  const dir = path.join(tmpRoot, name);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return dir;
}

// 1. Self-hit guard
test("detect.mjs refuses to run against the skill package directory itself", () => {
  const res = run(detectScript, [skillRoot]);
  assert.equal(res.status, 2, `expected exit 2, got ${res.status}`);
  assert.match(res.stderr, /refusing to run against the skill package/i);
});

// 2. Detector on the vulnerable fixture
test("detect.mjs inventories the vulnerable fixture's attack surface", () => {
  const res = run(detectScript, [vulnerableDir]);
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.stack.router, "app");
  assert.equal(data.stack.versions.next, "15.0.0");
  assert.ok(data.attackSurface.routeHandlers.length >= 9, `route handlers: ${data.attackSurface.routeHandlers.length}`);
  assert.ok(data.attackSurface.serverActionModules.includes("app/actions.ts"));
  assert.ok(data.attackSurface.webhookRoutes.includes("app/api/webhooks/payments/route.ts"));
  assert.equal(data.controls.authGate, "none-detected");
  assert.ok(data.libraries.database.includes("@prisma/client"));
  const adv = data.advisories.find((a) => a.id === "CVE-2025-29927");
  assert.equal(adv.status, "installed-below-fixed-version");
});

test("detect.mjs reports env variable NAMES only, never values", () => {
  const dir = makeProject("names-only", {
    "package.json": JSON.stringify({ name: "names-only", dependencies: { next: "15.5.0" } }),
    "next.config.ts": "export default {};\n",
    "app/page.tsx": `export default function P() { return <p>{process.env.SOME_SERVER_NAME}</p>; }\n`,
    ".env.local": `SOME_SERVER_NAME=${FAKE_ENV_VALUE}\n`,
  });
  const res = run(detectScript, [dir]);
  assert.equal(res.status, 0, res.stderr);
  assert.ok(res.stdout.includes("SOME_SERVER_NAME"));
  assert.ok(!res.stdout.includes(FAKE_ENV_VALUE), "detect output must not contain env values");
});

// 3. Scanner on the vulnerable fixture: every expected rule must fire.
const EXPECTED_VULNERABLE_RULES = [
  "SEC-PUBLIC-SECRET-NAME",
  "SEC-CLIENT-SERVER-ENV",
  "SEC-SECRET-GENERIC-LITERAL",
  "INJ-DANGEROUS-HTML",
  "INJ-DOM-SINK",
  "INJ-EVAL",
  "INJ-SHELL-COMMAND",
  "INJ-RAW-SQL",
  "INJ-PATH-TRAVERSAL",
  "AUTHZ-SERVER-ACTION-NO-AUTH",
  "AUTHZ-ROUTE-MUTATION-NO-AUTH",
  "AUTHZ-POSSIBLE-IDOR",
  "AUTHZ-MASS-ASSIGNMENT",
  "AUTHZ-OPEN-REDIRECT",
  "SSRF-REQUEST-CONTROLLED-FETCH",
  "CFG-TLS-VERIFICATION-OFF",
  "CFG-CORS-WILDCARD",
  "CFG-CORS-REFLECTED-ORIGIN",
  "CFG-IMAGE-WILDCARD-HOST",
  "CFG-SUPPLY-CHAIN-LATEST",
  "CFG-SUPPLY-CHAIN-STRICT-BUILDS-OFF",
  "CFG-COOKIE-NOT-HTTPONLY",
  "CFG-WEBHOOK-UNVERIFIED",
  "CFG-WEBHOOK-NONCONSTANT-COMPARE",
  "CFG-INSECURE-RANDOM",
  "CFG-ERROR-DETAIL-LEAK",
  "CFG-SECRET-IN-LOG",
  "UPLOAD-NO-LIMITS",
  "CFG-HEADERS-ABSENT",
];

test("static-audit.mjs fires every expected rule on the vulnerable fixture", () => {
  const report = audit(vulnerableDir);
  const ids = new Set(report.findings.map((f) => f.ruleId));
  const missing = EXPECTED_VULNERABLE_RULES.filter((r) => !ids.has(r));
  assert.deepEqual(missing, [], `rules that did not fire: ${missing.join(", ")}`);
});

test("static-audit.mjs marks every finding as a static signal that needs a trace", () => {
  const report = audit(vulnerableDir);
  assert.ok(report.findings.length > 0);
  for (const f of report.findings) {
    assert.equal(f.status, "Static signal: trace required");
    assert.ok(["critical", "high", "medium", "low", "informational"].includes(f.severity));
    assert.ok(f.trace && f.trace.length > 0);
  }
  assert.match(report.guarantee, /Zero findings is not proof of security/);
});

test("static-audit.mjs ignores fixtures by default (self-scan does not report intentional bugs)", () => {
  const res = run(auditScript, [vulnerableDir]);
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.filesScanned, 0, "fixtures/ must be skipped without --include-fixtures");
});

// 4. Secret non-disclosure
test("static-audit.mjs never prints a secret value, even on a flagged line", () => {
  const raw = run(auditScript, [vulnerableDir, "--include-fixtures"]).stdout;
  assert.ok(!raw.includes(FAKE_GENERIC_VALUE), "generic credential literal leaked into output");
  const md = run(auditScript, [vulnerableDir, "--include-fixtures", "--format", "md"]).stdout;
  assert.ok(!md.includes(FAKE_GENERIC_VALUE), "generic credential literal leaked into markdown output");
});

test("static-audit.mjs redacts provider-token literals", () => {
  const dir = makeProject("provider-token", {
    "lib/keys.ts": `export const billingKey = "${FAKE_PROVIDER_TOKEN}";\n`,
  });
  const res = run(auditScript, [dir]);
  assert.equal(res.status, 0, res.stderr);
  const report = JSON.parse(res.stdout);
  const hit = report.findings.find((f) => f.ruleId === "SEC-SECRET-PROVIDER-TOKEN");
  assert.ok(hit, "provider token rule did not fire");
  assert.equal(hit.severity, "critical");
  assert.ok(!res.stdout.includes(FAKE_PROVIDER_BODY), "provider token body leaked into output");
});

test("static-audit.mjs redacts token-like literals on lines flagged for another reason", () => {
  const dir = makeProject("scrub", {
    "app/page.tsx": `"use client";\nexport const x = [process.env.SOME_NAME, "${FAKE_PROVIDER_BODY}"];\n`,
  });
  const res = run(auditScript, [dir]);
  assert.equal(res.status, 0, res.stderr);
  assert.ok(!res.stdout.includes(FAKE_PROVIDER_BODY), "token-like literal leaked via scrubber bypass");
});

test("static-audit.mjs does not read or print .env file contents", () => {
  const dir = makeProject("env-skip", {
    "package.json": "{}",
    ".env.local": `API_TOKEN_LOCAL=${FAKE_ENV_VALUE}\n`,
    "app/page.tsx": "export default function P() { return null; }\n",
  });
  const res = run(auditScript, [dir]);
  assert.ok(!res.stdout.includes(FAKE_ENV_VALUE));
});

// 5. Secure fixture: exactly the expected candidates, nothing more.
test("static-audit.mjs on the secure fixture reports only the expected candidates", () => {
  const report = audit(secureDir);
  assert.deepEqual(
    pairs(report).sort(),
    [
      "AUTHZ-ROUTE-MUTATION-NO-AUTH app/api/session/route.ts",
      // Allowlisted target: the scanner cannot know that, so the trace step must clear it.
      "SSRF-REQUEST-CONTROLLED-FETCH app/api/fetch-preview/route.ts",
    ].sort(),
    "unexpected secure-fixture signals",
  );
});

test("static-audit.mjs on the secure fixture has no high or critical signals", () => {
  const report = audit(secureDir);
  assert.equal(report.summary.critical, 0);
  assert.equal(report.summary.high, 0);
});

// 6. Gating
test("--fail-on exits 2 when a finding meets the threshold, 0 when it does not", () => {
  const medium = run(auditScript, [secureDir, "--include-fixtures", "--fail-on", "medium"]);
  assert.equal(medium.status, 2, `expected 2, got ${medium.status}`);
  const high = run(auditScript, [secureDir, "--include-fixtures", "--fail-on", "high"]);
  assert.equal(high.status, 0, `expected 0, got ${high.status}`);
});

test("static-audit.mjs rejects invalid flags with exit 1", () => {
  assert.equal(run(auditScript, [secureDir, "--format", "xml"]).status, 1);
  assert.equal(run(auditScript, [secureDir, "--fail-on", "info"]).status, 1);
  assert.equal(run(auditScript, []).status, 1);
});

// 7. Clean project: no false alarms from an empty project
test("static-audit.mjs on an empty non-Next project reports no framework-only signals", () => {
  const dir = makeProject("empty", { "README.md": "# empty\n" });
  const res = run(auditScript, [dir]);
  assert.equal(res.status, 0, res.stderr);
  const report = JSON.parse(res.stdout);
  assert.equal(report.findings.length, 0);
});

// 8. Git-tracking of env files. Needs git AND permission to create a repository in the temp dir.
// Sandboxes that block writes to .git/config make this unavailable; the skip is printed, not hidden.
function canCreateGitRepo() {
  const probe = path.join(tmpRoot, "git-probe");
  fs.mkdirSync(probe, { recursive: true });
  const res = spawnSync("git", ["-C", probe, "init", "-q", "--template="], { encoding: "utf8" });
  fs.rmSync(probe, { recursive: true, force: true });
  return res.status === 0;
}
const gitAvailable = canCreateGitRepo();
if (gitAvailable) {
  test("detect.mjs flags a tracked .env* file and a non-ignored one, without reading values", () => {
    const dir = makeProject("git-env", {
      "package.json": JSON.stringify({ name: "git-env", dependencies: { next: "15.5.0" } }),
      "next.config.ts": "export default {};\n",
      ".env.local": `LEAKED=${FAKE_ENV_VALUE}\n`,
      ".env.production": `PROD=${FAKE_ENV_VALUE}\n`,
      ".gitignore": ".env.production\n",
    });
    const git = (args) =>
      execFileSync("git", ["-C", dir, "-c", "user.name=test", "-c", "user.email=test@example.test", ...args], { stdio: "ignore" });
    git(["init", "-q", "--template="]);
    git(["add", "-f", ".env.local", ".gitignore", "package.json", "next.config.ts"]);
    git(["commit", "-q", "-m", "fixture"]);

    const res = run(detectScript, [dir]);
    assert.equal(res.status, 0, res.stderr);
    assert.ok(!res.stdout.includes(FAKE_ENV_VALUE), "detect output leaked an env value");
    const data = JSON.parse(res.stdout);
    assert.equal(data.isGitRepo, true);
    const local = data.envFiles.find((e) => e.file === ".env.local");
    const prod = data.envFiles.find((e) => e.file === ".env.production");
    assert.equal(local.trackedByGit, true);
    assert.equal(local.gitignored, false);
    assert.equal(prod.trackedByGit, false);
    assert.equal(prod.gitignored, true);
    assert.ok(data.recommendations.some((r) => /tracked by git/.test(r)));
  });

  test("detect.mjs does not consult an enclosing repository for a sub-directory target", () => {
    const outer = makeProject("outer-repo", {
      "sub/package.json": JSON.stringify({ name: "sub", dependencies: { next: "15.5.0" } }),
      "sub/.env.local": `X=${FAKE_ENV_VALUE}\n`,
    });
    execFileSync("git", ["-C", outer, "init", "-q", "--template="], { stdio: "ignore" });
    const res = run(detectScript, [path.join(outer, "sub")]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.isGitRepo, false, "sub-directory must not be treated as its own repo root");
    assert.equal(data.envFiles[0].trackedByGit, null);
  });
} else {
  console.log("SKIP  git-dependent tests: cannot create a git repository in the temp dir here (sandboxed or git missing). Re-run unsandboxed to cover them.");
}

// Cleanup
fs.rmSync(tmpRoot, { recursive: true, force: true });

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
