#!/usr/bin/env node
/**
 * Offline, zero-dependency static cryptography / PQC-signal scanner.
 *
 * Emits CANDIDATE findings. Agents must classify ownership (app vs host vs IdP)
 * and verification status before reporting. Never prints secret or private-key values.
 *
 * Usage:
 *   node static-audit.mjs <target> [--format json|md] [--out <file>] [--fail-on <severity>] [--include-fixtures]
 *
 * Exit codes:
 *   0 = ran cleanly
 *   1 = usage or execution error
 *   2 = a finding at or above --fail-on was reported
 */

import fs from "node:fs";
import path from "node:path";

const TOOL_NAME = "add-pqc/scripts/static-audit.mjs";
const TOOL_VERSION = "1.0.0";
const FIXTURE_MARKER = "add-pqc-fixture:";

const IGNORED_DIRS = new Set([
  "node_modules", ".next", ".git", "dist", "build", "out", "coverage", ".turbo", ".vercel",
]);

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "informational"];
const SCANNABLE_EXT = /\.(tsx?|jsx?|mjs|cjs|mts|cts|json|ya?ml|toml|env\.example|md|sh)$/i;
const SKIP_FILES = new Set(["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"]);

const args = process.argv.slice(2);
let targetArg = null;
let format = "json";
let outPath = null;
let failOn = null;
let includeFixtures = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--format" && args[i + 1]) format = args[++i];
  else if (a === "--out" && args[i + 1]) outPath = args[++i];
  else if (a === "--fail-on" && args[i + 1]) failOn = args[++i];
  else if (a === "--include-fixtures") includeFixtures = true;
  else if (!a.startsWith("--") && !targetArg) targetArg = a;
  else {
    console.error(`Unknown argument: ${a}`);
    process.exit(1);
  }
}

if (!targetArg) {
  console.error("usage: static-audit.mjs <target> [--format json|md] [--out <file>] [--fail-on <severity>] [--include-fixtures]");
  process.exit(1);
}
if (!["json", "md"].includes(format)) {
  console.error(`add-pqc: --format must be json or md (got ${format})`);
  process.exit(1);
}
if (failOn && !SEVERITY_ORDER.slice(0, 4).includes(failOn)) {
  console.error(`add-pqc: --fail-on must be one of critical, high, medium, low (got ${failOn})`);
  process.exit(1);
}

const target = path.resolve(targetArg);
if (!fs.existsSync(target)) {
  console.error(`add-pqc: target does not exist: ${target}`);
  process.exit(1);
}

function collect(entry, out = []) {
  const stat = fs.statSync(entry);
  if (stat.isFile()) {
    if (SCANNABLE_EXT.test(entry) && !SKIP_FILES.has(path.basename(entry))) out.push(entry);
    return out;
  }
  for (const item of fs.readdirSync(entry, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(item.name)) continue;
    const full = path.join(entry, item.name);
    if (item.isDirectory()) {
      if (item.name === "fixtures" && !includeFixtures) continue;
      collect(full, out);
    } else if (item.isFile()) {
      if (path.basename(full).startsWith(".env") && !path.basename(full).endsWith(".example")) continue;
      if (SCANNABLE_EXT.test(full) && !SKIP_FILES.has(item.name)) out.push(full);
    }
  }
  return out;
}

const baseDir = fs.statSync(target).isDirectory() ? target : path.dirname(target);
const files = collect(target);

function rel(file) {
  return path.relative(baseDir, file).split(path.sep).join("/");
}

function isCommentOrStringNoise(line) {
  const t = line.trim();
  return t.startsWith("//") || t.startsWith("*") || t.startsWith("<!--");
}

/**
 * Rules emit candidates. role must be one of:
 * key-establishment | signature | symmetric | configuration | inventory
 */
const RULES = [
  {
    id: "PQC-SECRET-PRIVATE-KEY",
    title: "Private key PEM header in source (value redacted)",
    severity: "critical",
    confidence: "high",
    role: "inventory",
    redact: true,
    match: (l) => /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/.test(l),
    note: "Do not print the key. Confirm whether it is a fixture. If real: rotate, purge history, move to a secret store. Classical private keys are quantum-vulnerable for signatures/KE depending on type.",
  },
  {
    id: "PQC-RSA-KEYGEN",
    title: "RSA key generation or RSA key-pair usage",
    severity: "medium",
    confidence: "medium",
    role: "signature",
    match: (l) =>
      /\bgenerateKeyPair(?:Sync)?\s*\(\s*['"]rsa['"]/i.test(l) ||
      /\bcreatePrivateKey\b/.test(l) && /rsa/i.test(l) ||
      /\bRSA[_-]?OAEP\b/i.test(l) ||
      /\bmodulusLength\s*:\s*(2048|3072|4096)\b/.test(l) ||
      /\balgorithm:\s*['"]RSASSA-PKCS1-v1_5['"]/i.test(l) ||
      /\bname:\s*['"]RSA-OAEP['"]/i.test(l),
    note: "Inventory RSA use. Plan signature migration toward ML-DSA when ecosystem allows; do not replace RSA signatures with ML-KEM. Require approval before changing key formats.",
  },
  {
    id: "PQC-RSA-JWT",
    title: "JWT algorithm uses RSA (RS*/PS*)",
    severity: "medium",
    confidence: "high",
    role: "signature",
    match: (l) =>
      /\balg(?:orithm)?\s*[:=]\s*['"`](RS256|RS384|RS512|PS256|PS384|PS512)['"`]/i.test(l) ||
      /\balgorithms\s*:\s*\[[^\]]*(RS256|PS256)/i.test(l) ||
      /\bSignJWT\b[\s\S]{0,80}['"`]RS256['"`]/.test(l),
    note: "Classical public-key JWT signatures. If an IdP issues these tokens, mark ownership external. If the app signs them, plan migration with client compatibility and explicit approval.",
  },
  {
    id: "PQC-EC-JWT",
    title: "JWT algorithm uses ECDSA or EdDSA",
    severity: "low",
    confidence: "high",
    role: "signature",
    match: (l) =>
      /\balg(?:orithm)?\s*[:=]\s*['"`](ES256|ES384|ES512|EdDSA|Ed25519)['"`]/i.test(l) ||
      /\balgorithms\s*:\s*\[[^\]]*(ES256|EdDSA)/i.test(l),
    note: "Classical elliptic-curve / Ed25519 signatures — quantum-vulnerable long-term, often acceptable interim. Not a cue to install experimental PQ JWT libraries.",
  },
  {
    id: "PQC-ECDSA-KEYGEN",
    title: "ECDSA / Ed25519 key generation in application code",
    severity: "low",
    confidence: "medium",
    role: "signature",
    match: (l) =>
      /\bgenerateKeyPair(?:Sync)?\s*\(\s*['"](ec|ed25519|ed448)['"]/i.test(l) ||
      /\bnamedCurve\s*:\s*['"](P-256|P-384|P-521|prime256v1|secp256k1)['"]/i.test(l),
    note: "Inventory classical asymmetric signing/KE keys owned by the app.",
  },
  {
    id: "PQC-HARDCODED-TLS-CURVES",
    title: "TLS curve/group list may exclude hybrid PQ groups",
    severity: "medium",
    confidence: "medium",
    role: "key-establishment",
    match: (l) => {
      if (!/\b(ecdhCurve|curves|supportedGroups|tlsGroup)/i.test(l)) return false;
      if (/X25519MLKEM768|SecP256r1MLKEM768/i.test(l)) return false;
      return /['"`][^'"`]*(X25519|P-256|P-384|prime256v1)[^'"`]*['"`]/.test(l);
    },
    note: "Custom classical-only group lists can disable hybrid X25519MLKEM768. Prefer defaults on OpenSSL 3.5+ / modern Node, or explicitly include X25519MLKEM768.",
  },
  {
    id: "PQC-LEGACY-TLS-MAX",
    title: "TLS maximum version pinned below TLS 1.3",
    severity: "high",
    confidence: "medium",
    role: "configuration",
    match: (l) =>
      /\bmaxVersion\s*:\s*['"`]TLSv1\.[01]['"`]/i.test(l) ||
      /\bsecureProtocol\s*:\s*['"`]TLSv1_1_method['"`]/i.test(l) ||
      /\bminVersion\s*:\s*['"`]TLSv1['"`]/i.test(l) && !/TLSv1\.2|TLSv1\.3/.test(l),
    note: "Hybrid PQ key exchange requires TLS 1.3. Raise min/max to modern TLS with approval and compatibility checks.",
  },
  {
    id: "PQC-WEAK-HASH",
    title: "Weak hash used in a cryptographic context",
    severity: "medium",
    confidence: "low",
    role: "symmetric",
    match: (l) => {
      if (isCommentOrStringNoise(l)) return false;
      if (/\b(createHash|createHmac|hash\.(md5|sha1)|algorithm:\s*['"]md5)/i.test(l) && /\b(md5|sha1)\b/i.test(l)) {
        // Allow obvious non-crypto checksum comments elsewhere via confidence=low
        return true;
      }
      return /\bcreateHash\s*\(\s*['"]md5['"]|\bcreateHash\s*\(\s*['"]sha1['"]|\bcreateHmac\s*\(\s*['"]md5['"]/.test(l);
    },
    note: "Prefer SHA-256+. Confirm whether this is integrity for security or a non-security checksum.",
  },
  {
    id: "PQC-CRYPTOJS",
    title: "crypto-js dependency pattern in code",
    severity: "low",
    confidence: "medium",
    role: "inventory",
    match: (l) => /\bfrom\s+['"]crypto-js['"]|\brequire\s*\(\s*['"]crypto-js['"]/.test(l),
    note: "Prefer platform Web Crypto or Node crypto. Inventory algorithms crypto-js is used for.",
  },
  {
    id: "PQC-NODE-FORGE",
    title: "node-forge usage",
    severity: "low",
    confidence: "medium",
    role: "inventory",
    match: (l) => /\bfrom\s+['"]node-forge['"]|\brequire\s*\(\s*['"]node-forge['"]/.test(l),
    note: "Often wraps classical RSA/certs. Inventory; prefer maintained platform crypto for new work.",
  },
  {
    id: "PQC-EXPERIMENTAL-OQS",
    title: "Experimental / research PQ library referenced",
    severity: "high",
    confidence: "high",
    role: "configuration",
    match: (l) =>
      /\b(liboqs|oqs-provider|@openquantumsafe|require\(['"]oqs['"])\b/i.test(l) ||
      /\bfrom\s+['"]oqs['"]/.test(l),
    note: "Do not blindly adopt research PQ bindings in production Next.js apps. Prefer runtime/host hybrid TLS and standardized APIs when mature.",
  },
  {
    id: "PQC-ENGINES-OLD",
    title: "package.json engines.node appears below hybrid-capable floors",
    severity: "medium",
    confidence: "medium",
    role: "configuration",
    scope: (ctx) => path.basename(ctx.file) === "package.json",
    match: (l, ctx) => {
      if (!/"node"\s*:/.test(l)) return false;
      // Flag explicit 16.x / 18.x / 20.x floors common in older apps when 22/24 are absent.
      if (/22|24/.test(l)) return false;
      if (/\b1[68](\.\d+)*\b/.test(l) || /\b20(\.\d+)*\b/.test(l)) return true;
      void ctx;
      return false;
    },
    note: "Recommend engines.node \">=22.20.0\" (floor) or \">=24.5.0\" (preferred). Align hosting runtime. Non-breaking when host already supports the range.",
  },
];

const findings = [];

function pushFinding(rule, file, line, lineNo, extra = {}) {
  findings.push({
    ruleId: rule.id,
    title: rule.title,
    severity: rule.severity,
    confidence: rule.confidence,
    role: rule.role,
    file: rel(file),
    line: lineNo,
    excerpt: rule.redact ? "[REDACTED private key or secret material]" : line.trim().slice(0, 240),
    note: rule.note,
    ...extra,
  });
}

for (const file of files) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    continue;
  }
  // Skip our own intentional fixtures unless --include-fixtures (already gated by dir walk).
  const lines = text.split(/\r?\n/);
  const ctx = { file, text };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of RULES) {
      if (rule.scope && !rule.scope(ctx)) continue;
      let matched = false;
      try {
        matched = rule.match(line, ctx);
      } catch {
        matched = false;
      }
      if (matched) pushFinding(rule, file, line, i + 1);
    }
  }
}

// Package.json dependency-level signals (once per project)
const pkgPath = path.join(baseDir, "package.json");
if (fs.existsSync(pkgPath)) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    if (deps["crypto-js"]) {
      findings.push({
        ruleId: "PQC-DEP-CRYPTOJS",
        title: "crypto-js listed in package.json",
        severity: "low",
        confidence: "high",
        role: "inventory",
        file: "package.json",
        line: null,
        excerpt: `crypto-js@${deps["crypto-js"]}`,
        note: "Inventory algorithms; prefer Node crypto / Web Crypto for new code.",
      });
    }
    if (deps["jsonwebtoken"]) {
      findings.push({
        ruleId: "PQC-DEP-JSONWEBTOKEN",
        title: "jsonwebtoken listed — verify signing algorithms in code",
        severity: "informational",
        confidence: "high",
        role: "inventory",
        file: "package.json",
        line: null,
        excerpt: `jsonwebtoken@${deps["jsonwebtoken"]}`,
        note: "Trace sign/verify calls for alg. Prefer jose in modern Next.js apps when touching this area.",
      });
    }
    for (const name of Object.keys(deps)) {
      if (/oqs|openquantumsafe|liboqs/i.test(name)) {
        findings.push({
          ruleId: "PQC-DEP-EXPERIMENTAL-PQ",
          title: "Experimental PQ package in dependencies",
          severity: "high",
          confidence: "high",
          role: "configuration",
          file: "package.json",
          line: null,
          excerpt: `${name}@${deps[name]}`,
          note: "Do not expand experimental PQ deps without an explicit security review and approval.",
        });
      }
    }
  } catch {
    // ignore invalid package.json
  }
}

findings.sort((a, b) => {
  const ds = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
  if (ds !== 0) return ds;
  return `${a.file}:${a.line}`.localeCompare(`${b.file}:${b.line}`);
});

const summary = {
  tool: TOOL_NAME,
  version: TOOL_VERSION,
  target: baseDir,
  scannedAt: new Date().toISOString(),
  filesScanned: files.length,
  findingCount: findings.length,
  bySeverity: Object.fromEntries(SEVERITY_ORDER.map((s) => [s, findings.filter((f) => f.severity === s).length])),
  byRole: findings.reduce((acc, f) => {
    acc[f.role] = (acc[f.role] || 0) + 1;
    return acc;
  }, {}),
  disclaimer:
    "Candidates only. Not a quantum-safety certification. Hybrid TLS and signatures are separate migrations.",
};

const report = { summary, findings };

function toMd(r) {
  const lines = [
    `# PQC static audit`,
    ``,
    `- Target: \`${r.summary.target}\``,
    `- Findings: ${r.summary.findingCount}`,
    `- Disclaimer: ${r.summary.disclaimer}`,
    ``,
  ];
  for (const f of r.findings) {
    lines.push(`## ${f.ruleId} (${f.severity})`);
    lines.push(`- ${f.title}`);
    lines.push(`- ${f.file}${f.line ? `:${f.line}` : ""}`);
    lines.push(`- Role: ${f.role}`);
    lines.push(`- Excerpt: \`${f.excerpt}\``);
    lines.push(`- Note: ${f.note}`);
    lines.push(``);
  }
  return lines.join("\n");
}

const output = format === "md" ? toMd(report) : JSON.stringify(report, null, 2) + "\n";
if (outPath) fs.writeFileSync(outPath, output);
else process.stdout.write(output);

if (failOn) {
  const threshold = SEVERITY_ORDER.indexOf(failOn);
  const hit = findings.some((f) => SEVERITY_ORDER.indexOf(f.severity) <= threshold && f.severity !== "informational");
  if (hit) process.exit(2);
}
