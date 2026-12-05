#!/usr/bin/env node
/**
 * QA suite for add-pqc scripts and fixtures.
 * Offline, zero dependencies (probe-tls network test is optional / skipped offline).
 *
 * Usage: node test-fixtures.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(__dirname, "..");
const detectScript = path.join(__dirname, "detect.mjs");
const auditScript = path.join(__dirname, "static-audit.mjs");
const probeScript = path.join(__dirname, "probe-tls.mjs");
const vulnerableDir = path.join(skillRoot, "fixtures", "vulnerable");
const baselineDir = path.join(skillRoot, "fixtures", "baseline-ok");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "add-pqc-test-"));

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

function makeProject(name, files) {
  const dir = path.join(tmpRoot, name);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return dir;
}

test("detect.mjs refuses to run against the skill package directory itself", () => {
  const res = run(detectScript, [skillRoot]);
  assert.equal(res.status, 2, `expected exit 2, got ${res.status}`);
  assert.match(res.stderr, /refusing to run against the skill package/i);
});

test("detect.mjs inventories the vulnerable fixture", () => {
  const res = run(detectScript, [vulnerableDir]);
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.stack.router, "app");
  assert.equal(data.stack.enginesNode, ">=18.18.0");
  assert.equal(data.runtime.projectEnginesAssessment.status, "likely-too-old");
  assert.ok(data.cryptography.dependencies.some((d) => d.name === "jsonwebtoken"));
  assert.ok(data.cryptography.dependencies.some((d) => d.name === "crypto-js"));
  assert.equal(data.standards.hybridTlsGroup, "X25519MLKEM768");
  assert.match(data.standards.reminder, /never a signature replacement/i);
});

test("detect.mjs inventories the baseline-ok fixture", () => {
  const res = run(detectScript, [baselineDir]);
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.stack.enginesNode, ">=22.20.0");
  assert.equal(data.runtime.projectEnginesAssessment.status, "ok-or-modern");
  assert.ok(data.cryptography.dependencies.some((d) => d.name === "jose"));
});

test("detect.mjs never reads .env values", () => {
  const secret = "pqc-env-secret-should-not-appear-7f3a";
  const dir = makeProject("env-safe", {
    "package.json": JSON.stringify({ name: "env-safe", engines: { node: ">=22.20.0" }, dependencies: { next: "15.5.0" } }),
    "app/page.tsx": "export default function P(){return null}\n",
    ".env.local": `API_SECRET=${secret}\n`,
  });
  const res = run(detectScript, [dir]);
  assert.equal(res.status, 0, res.stderr);
  assert.doesNotMatch(res.stdout, new RegExp(secret));
});

test("static-audit fires expected rules on vulnerable fixture", () => {
  const report = audit(vulnerableDir);
  const ids = new Set(report.findings.map((f) => f.ruleId));
  for (const id of [
    "PQC-RSA-KEYGEN",
    "PQC-RSA-JWT",
    "PQC-HARDCODED-TLS-CURVES",
    "PQC-LEGACY-TLS-MAX",
    "PQC-WEAK-HASH",
    "PQC-SECRET-PRIVATE-KEY",
    "PQC-ENGINES-OLD",
    "PQC-DEP-CRYPTOJS",
    "PQC-DEP-JSONWEBTOKEN",
  ]) {
    assert.ok(ids.has(id), `missing rule ${id}; got ${[...ids].join(", ")}`);
  }
});

test("static-audit redacts private key material", () => {
  const report = audit(vulnerableDir);
  const keyFindings = report.findings.filter((f) => f.ruleId === "PQC-SECRET-PRIVATE-KEY");
  assert.ok(keyFindings.length >= 1);
  for (const f of keyFindings) {
    assert.match(f.excerpt, /REDACTED/i);
    assert.doesNotMatch(f.excerpt, /FIXTURE_NOT_A_REAL_KEY/);
  }
  const blob = JSON.stringify(report);
  assert.doesNotMatch(blob, /FIXTURE_NOT_A_REAL_KEY_MATERIAL/);
});

test("static-audit baseline-ok has no high/critical and no RSA JWT", () => {
  const report = audit(baselineDir);
  const bad = report.findings.filter((f) => ["critical", "high"].includes(f.severity));
  assert.equal(bad.length, 0, `unexpected high/critical: ${JSON.stringify(bad)}`);
  assert.ok(!report.findings.some((f) => f.ruleId === "PQC-RSA-JWT"));
  assert.ok(!report.findings.some((f) => f.ruleId === "PQC-ENGINES-OLD"));
});

test("static-audit does not treat HS256 as RSA", () => {
  const dir = makeProject("hs256", {
    "package.json": JSON.stringify({ name: "hs256", engines: { node: ">=22.20.0" }, dependencies: { jose: "6.0.0" } }),
    "lib/token.ts": `export const alg = "HS256";\n`,
  });
  const report = audit(dir);
  assert.ok(!report.findings.some((f) => f.ruleId === "PQC-RSA-JWT"));
  assert.ok(!report.findings.some((f) => f.ruleId === "PQC-EC-JWT"));
});

test("static-audit flags experimental oqs dependency", () => {
  const dir = makeProject("oqs", {
    "package.json": JSON.stringify({
      name: "oqs",
      engines: { node: ">=22.20.0" },
      dependencies: { oqs: "0.0.0" },
    }),
  });
  const report = audit(dir);
  assert.ok(report.findings.some((f) => f.ruleId === "PQC-DEP-EXPERIMENTAL-PQ"));
});

test("probe-tls.mjs usage error without host", () => {
  const res = run(probeScript, []);
  assert.equal(res.status, 1);
  assert.match(res.stderr, /usage:/i);
});

// Optional live probe — skipped when SKIP_NETWORK=1 or when handshake fails (offline CI).
if (process.env.SKIP_NETWORK !== "1") {
  test("probe-tls.mjs can handshake cloudflare.com (optional network)", () => {
    const res = run(probeScript, ["cloudflare.com"], { timeout: 15000 });
    if (res.status !== 0) {
      console.log(`SKIP  live probe (exit ${res.status}): ${res.stderr.trim()}`);
      // Do not fail the suite offline; count as pass with skip note by not asserting failure.
      return;
    }
    const data = JSON.parse(res.stdout);
    assert.ok(data.protocol);
    assert.ok(data.ephemeralKeyInfo !== undefined);
    assert.equal(data.verificationStatus === "Verified" || data.verificationStatus === "Partially verified", true);
  });
}

test("markdown format works", () => {
  const res = run(auditScript, [vulnerableDir, "--include-fixtures", "--format", "md"]);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /PQC-RSA-JWT/);
});

// Cleanup
try {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
} catch {
  // ignore
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
