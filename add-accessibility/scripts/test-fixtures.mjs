#!/usr/bin/env node
/**
 * QA test suite for add-accessibility scripts and fixtures.
 * Runs completely offline using Node's built-in assert and child_process.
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
const reportScript = path.join(__dirname, "report.mjs");
const failingDir = path.join(skillRoot, "fixtures", "failing");
const passingDir = path.join(skillRoot, "fixtures", "passing");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "add-a11y-test-"));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

// 1. Self-hit guard on detect.mjs
test("detect.mjs refuses to run against the skill package directory itself", () => {
  const res = spawnSync(process.execPath, [detectScript, skillRoot], { encoding: "utf8" });
  assert.equal(res.status, 2, `Expected exit 2, got ${res.status}`);
  assert.match(res.stderr, /refusing to run against the skill package/i);
});

// 2. detect.mjs on failing fixtures (static-html detection, read-only)
test("detect.mjs detects static-html fixture directory without modifying files", () => {
  const out = execFileSync(process.execPath, [detectScript, failingDir], { encoding: "utf8" });
  const data = JSON.parse(out);
  assert.equal(data.framework, "static-html");
  assert.equal(data.packageManager, "unknown");
  assert.equal(data.recommendations.canRunStaticAudit, true);
});

// 3. static-audit.mjs detects all 8 required representative barrier classes on failing fixtures
test("static-audit.mjs detects all 8 representative accessibility barriers in failing fixtures", () => {
  const out = execFileSync(process.execPath, [auditScript, failingDir, "--format", "json"], { encoding: "utf8" });
  const data = JSON.parse(out);
  const rules = new Set(data.findings.map((f) => f.ruleId));

  // 1) Missing image alternatives
  assert.ok(rules.has("img-alt"), "Expected img-alt");
  // 2) Missing form labels
  assert.ok(rules.has("form-label"), "Expected form-label");
  // 3) Insufficient text contrast (both inline CSS and Tailwind arbitrary hex)
  assert.ok(rules.has("color-contrast-inline"), "Expected color-contrast-inline");
  assert.ok(rules.has("color-contrast-tailwind"), "Expected color-contrast-tailwind");
  // 4) Incorrect heading structure
  assert.ok(rules.has("heading-order"), "Expected heading-order");
  // 5) Keyboard-inaccessible controls
  assert.ok(rules.has("keyboard-inaccessible-control"), "Expected keyboard-inaccessible-control");
  // 6) Missing accessible names
  assert.ok(rules.has("button-name"), "Expected button-name");
  // 7) Broken dialog focus management & ARIA
  assert.ok(rules.has("dialog-focus-management"), "Expected dialog-focus-management");
  assert.ok(rules.has("dialog-aria-modal"), "Expected dialog-aria-modal");
  assert.ok(rules.has("dialog-accessible-name"), "Expected dialog-accessible-name");
  // 8) Missing status announcements
  assert.ok(rules.has("status-announcement-missing"), "Expected status-announcement-missing");

  // Extra HTML doc checks
  assert.ok(rules.has("html-has-lang"), "Expected html-has-lang");
  assert.ok(rules.has("document-title"), "Expected document-title");
  assert.ok(rules.has("meta-viewport-zoom"), "Expected meta-viewport-zoom");

  // Every finding includes required fields
  for (const f of data.findings) {
    assert.ok(f.id && f.wcag && f.severity && f.userImpact && f.rootCause && f.recommendation);
    assert.ok(
      [
        "Confirmed automated failure",
        "Potential barrier",
        "Manual verification required",
        "Not tested",
        "Not applicable",
        "Fixed and verified",
        "Fixed but not verified",
      ].includes(f.status),
      `Unexpected status: ${f.status}`
    );
  }
});

// 4. static-audit.mjs reports 0 confirmed failures on passing fixture
test("static-audit.mjs reports 0 findings on clean AccessiblePage.tsx fixture", () => {
  const out = execFileSync(process.execPath, [auditScript, passingDir, "--format", "json"], { encoding: "utf8" });
  const data = JSON.parse(out);
  assert.equal(data.findings.length, 0, `Expected 0 findings, got: ${JSON.stringify(data.findings, null, 2)}`);
  assert.equal(data.summary.statusCounts["Confirmed automated failure"], 0);
});

// 5. Regression comparison (--baseline) exits 2 when new findings appear, 0 when equal/improved
test("static-audit.mjs --baseline detects regressions (exit 2) and clean passes (exit 0)", () => {
  const passBaseline = path.join(tmpDir, "pass-baseline.json");
  execFileSync(process.execPath, [auditScript, passingDir, "--format", "json", "--out", passBaseline]);

  // Comparing failingDir against passing baseline -> regression (exit 2)
  const regRes = spawnSync(process.execPath, [auditScript, failingDir, "--baseline", passBaseline], { encoding: "utf8" });
  assert.equal(regRes.status, 2, `Expected exit 2 on regression, got ${regRes.status}`);
  const regData = JSON.parse(regRes.stdout);
  assert.ok(regData.regression.newCount > 0, "Expected newCount > 0");

  // Comparing passingDir against passing baseline -> no regression (exit 0)
  const okRes = spawnSync(process.execPath, [auditScript, passingDir, "--baseline", passBaseline], { encoding: "utf8" });
  assert.equal(okRes.status, 0, `Expected exit 0 when within baseline, got ${okRes.status}`);
});

// 6. report.mjs generates 55-criterion WCAG 2.2 AA ledger and never infers Passed
test("report.mjs generates 55-criterion ledger and never infers Passed from automation", () => {
  const failingJson = path.join(tmpDir, "failing.json");
  const detectJson = path.join(tmpDir, "detect.json");
  const reportJsonPath = path.join(tmpDir, "report.json");
  const reportMdPath = path.join(tmpDir, "report.md");

  execFileSync(process.execPath, [auditScript, failingDir, "--format", "json", "--out", failingJson]);
  fs.writeFileSync(detectJson, execFileSync(process.execPath, [detectScript, failingDir], { encoding: "utf8" }));

  execFileSync(process.execPath, [reportScript, "--audit", failingJson, "--detect", detectJson, "--format", "json", "--out", reportJsonPath]);
  execFileSync(process.execPath, [reportScript, "--audit", failingJson, "--detect", detectJson, "--format", "md", "--out", reportMdPath]);

  const rep = JSON.parse(fs.readFileSync(reportJsonPath, "utf8"));
  assert.equal(rep.criterionLedger.length, 55, `Expected 55 active WCAG 2.2 A/AA criteria, got ${rep.criterionLedger.length}`);
  assert.ok(!rep.criterionLedger.some((c) => c.criterion === "4.1.1"), "4.1.1 must not be in active WCAG 2.2 ledger");
  assert.ok(!rep.criterionLedger.some((c) => c.status === "Passed"), "Automation must never mark a criterion Passed");
  assert.ok(rep.criterionLedger.some((c) => c.criterion === "1.1.1" && c.status === "Confirmed automated failure"));
  assert.ok(rep.criterionLedger.some((c) => c.criterion === "1.4.3" && c.status === "Confirmed automated failure"));
  assert.ok(rep.criterionLedger.some((c) => c.criterion === "2.1.1" && c.status === "Confirmed automated failure"));
  assert.ok(rep.criterionLedger.some((c) => c.criterion === "4.1.3" && c.status === "Confirmed automated failure"));

  const md = fs.readFileSync(reportMdPath, "utf8");
  assert.match(md, /## Audit Scope/);
  assert.match(md, /## Tools & Versions Executed/);
  assert.match(md, /## WCAG 2\.2 Level A & AA Criterion Ledger \(55 Active Criteria\)/);
  assert.match(md, /## Manual Testing Still Required/);
  assert.match(md, /## Known Limitations/);
});

// Cleanup temp dir
fs.rmSync(tmpDir, { recursive: true, force: true });

if (!process.exitCode) {
  console.log(`\nAll ${passed} tests passed.`);
}
