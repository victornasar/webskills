#!/usr/bin/env node
/**
 * Read-only post-quantum readiness inventory for add-pqc.
 * Zero external dependencies. Never modifies files, never installs packages.
 * Never prints private key material or .env values.
 *
 * Usage: node detect.mjs <target-directory>
 * Output: JSON on stdout.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";

const VERSION = "1.0.0";
// Floors from OpenSSL 3.5 / Node release notes and Cloudflare PQC support matrix.
// Last reviewed: 2026-12-04.
const NODE_HYBRID_FLOORS = [
  { major: 24, minor: 5, patch: 0, note: "Node 24.5.0+ bundles OpenSSL 3.5; hybrid default + ML-DSA APIs" },
  { major: 22, minor: 20, patch: 0, note: "Node 22.20.0+ backports OpenSSL 3.5; hybrid default" },
];
const RECOMMENDED_ENGINES = ">=22.20.0";
const PREFERRED_ENGINES = ">=24.5.0";

const IGNORED_DIRS = new Set([
  "node_modules", ".next", ".git", "dist", "build", "out", "coverage", ".turbo", ".vercel", "fixtures",
]);

const CRYPTO_LIBS = [
  "jose", "jsonwebtoken", "jws", "jwa", "passport-jwt",
  "bcrypt", "bcryptjs", "argon2", "scrypt-js",
  "node-forge", "crypto-js", "sjcl",
  "@noble/hashes", "@noble/ciphers", "@noble/curves", "@noble/ed25519", "@noble/secp256k1",
  "tweetnacl", "libsodium-wrappers", "sodium-native",
  "openpgp", "pgp",
  "ssh2", "sshpk",
  "oqs", "liboqs-node", "@openquantumsafe/liboqs",
  "webcrypto", "@peculiar/webcrypto",
  "pkijs", "asn1js",
];

function usage() {
  console.error("usage: detect.mjs <target-directory>");
  process.exit(2);
}

const rawTarget = process.argv[2];
if (!rawTarget) usage();

const target = path.resolve(rawTarget);
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
  console.error(`add-pqc: target directory does not exist: ${target}`);
  process.exit(1);
}

const skillMd = path.join(target, "SKILL.md");
if (fs.existsSync(skillMd)) {
  const head = fs.readFileSync(skillMd, "utf8").slice(0, 400);
  if (/^name:\s*add-pqc\b/m.test(head)) {
    console.error("add-pqc: refusing to run against the skill package directory itself.");
    process.exit(2);
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (IGNORED_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) out.push(full);
  }
  return out;
}

const rel = (p) => path.relative(target, p).split(path.sep).join("/");

function parseSemver(input) {
  if (!input || typeof input !== "string") return null;
  const m = String(input).trim().match(/v?(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3] };
}

function cmpSemver(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

function nodeSupportsHybrid(versionStr) {
  const v = parseSemver(versionStr);
  if (!v) return { supported: null, reason: "unparsed-version" };
  for (const floor of NODE_HYBRID_FLOORS) {
    if (v.major === floor.major && cmpSemver(v, floor) >= 0) {
      return { supported: true, reason: floor.note, floor };
    }
  }
  if (v.major > 24) return { supported: true, reason: "Node major > 24 assumed OpenSSL 3.5+ lineage; confirm process.versions.openssl", floor: null };
  if (v.major === 23) return { supported: false, reason: "Node 23 predates the 24.5.0 OpenSSL 3.5 default story; treat as not supported unless openssl proves otherwise", floor: null };
  if (v.major === 22 && cmpSemver(v, { major: 22, minor: 20, patch: 0 }) < 0) {
    return { supported: false, reason: "Node 22 before 22.20.0 lacks the OpenSSL 3.5 hybrid backport", floor: NODE_HYBRID_FLOORS[1] };
  }
  if (v.major < 22) return { supported: false, reason: "Node < 22: upgrade required for default hybrid TLS", floor: NODE_HYBRID_FLOORS[1] };
  return { supported: false, reason: "below documented hybrid floors", floor: NODE_HYBRID_FLOORS[0] };
}

function opensslCliTlsGroups() {
  try {
    const out = execFileSync("openssl", ["list", "-tls-groups"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const groups = out.split(/[\s:]+/).map((s) => s.trim()).filter(Boolean);
    return {
      available: true,
      hasX25519MLKEM768: groups.some((g) => /x25519mlkem768/i.test(g)),
      groups: groups.filter((g) => /MLKEM|Kyber|X25519|P256|P384/i.test(g)),
    };
  } catch {
    return { available: false, hasX25519MLKEM768: null, groups: [] };
  }
}

function opensslVersionCli() {
  try {
    return execFileSync("openssl", ["version"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function detectHosting(files, pkg) {
  const signals = [];
  const hasFile = (name) => files.some((f) => rel(f) === name || rel(f).endsWith("/" + name));
  if (hasFile("vercel.json") || fs.existsSync(path.join(target, ".vercel"))) signals.push("vercel");
  if (hasFile("wrangler.toml") || hasFile("wrangler.json") || hasFile("wrangler.jsonc")) signals.push("cloudflare-workers");
  if (hasFile("netlify.toml")) signals.push("netlify");
  if (hasFile("fly.toml")) signals.push("fly");
  if (hasFile("railway.json") || hasFile("railway.toml")) signals.push("railway");
  if (hasFile("render.yaml")) signals.push("render");
  if (hasFile("amplify.yml")) signals.push("aws-amplify");
  if (hasFile("template.yaml") || hasFile("samconfig.toml")) signals.push("aws-sam");
  if (hasFile("serverless.yml") || hasFile("serverless.yaml")) signals.push("serverless");
  if (hasFile("Dockerfile") || hasFile("docker-compose.yml") || hasFile("compose.yml")) signals.push("container");
  if (pkg?.dependencies?.["@sveltejs/adapter-vercel"] || pkg?.devDependencies?.["@sveltejs/adapter-vercel"]) {
    signals.push("vercel");
  }
  // Dependency hints
  const allDeps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  if (allDeps["@vercel/blob"] || allDeps["@vercel/kv"] || allDeps["@vercel/postgres"]) signals.push("vercel");
  if (allDeps["@supabase/supabase-js"] || allDeps["@supabase/ssr"]) signals.push("supabase");
  if (allDeps["@neondatabase/serverless"]) signals.push("neon");
  if (allDeps["@aws-sdk/client-s3"] || allDeps["@aws-sdk/client-kms"]) signals.push("aws-sdk");
  return [...new Set(signals)];
}

function detectRouter(files) {
  const rels = files.map(rel);
  const hasApp = rels.some((p) => p === "app" || p.startsWith("app/") || p === "src/app" || p.startsWith("src/app/"));
  const hasPages = rels.some((p) => p === "pages" || p.startsWith("pages/") || p === "src/pages" || p.startsWith("src/pages/"));
  if (hasApp) return "app";
  if (hasPages) return "pages";
  return "none";
}

const pkg = readJsonSafe(path.join(target, "package.json"));
const allDeps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
const has = (name) => Object.prototype.hasOwnProperty.call(allDeps, name);

const files = walk(target);
const hosting = detectHosting(files, pkg);
const router = detectRouter(files);

const cryptoDeps = CRYPTO_LIBS.filter(has).map((name) => ({
  name,
  version: allDeps[name],
  experimentalPq: /oqs|openquantumsafe|liboqs/i.test(name),
}));

const localNode = process.version;
const localOpenSsl = process.versions.openssl ?? null;
const hybridFromNode = nodeSupportsHybrid(localNode);
const cliGroups = opensslCliTlsGroups();
const cliVersion = opensslVersionCli();

let cryptoApiMlKem = null;
let cryptoApiMlDsa = null;
try {
  cryptoApiMlKem = typeof crypto.generateKeyPairSync === "function" &&
    (() => {
      try {
        // Presence probe only — some builds expose via subtle or openssl.
        return typeof crypto.constants === "object";
      } catch {
        return false;
      }
    })();
} catch {
  cryptoApiMlKem = null;
}
try {
  const subtle = crypto.webcrypto?.subtle;
  cryptoApiMlDsa = Boolean(subtle);
} catch {
  cryptoApiMlDsa = null;
}

// Prefer openssl CLI group list when available; else infer from Node version floors.
const localHybrid = {
  x25519mlkem768:
    cliGroups.available
      ? cliGroups.hasX25519MLKEM768
      : hybridFromNode.supported,
  evidence: cliGroups.available
    ? "openssl list -tls-groups"
    : "inferred-from-node-version",
  nodeInference: hybridFromNode,
  opensslCli: cliGroups,
  opensslVersionCli: cliVersion,
};

const enginesNode = pkg?.engines?.node ?? null;

const certLike = files
  .map(rel)
  .filter((p) => /\.(pem|crt|cer|key|p12|pfx)$/i.test(p) || /(^|\/)(id_rsa|id_ed25519|id_ecdsa)(\.pub)?$/.test(p))
  .map((p) => {
    const base = path.basename(p);
    const looksPrivate = /\.key$/i.test(base) || /^id_(rsa|ed25519|ecdsa)$/.test(base) || /private/i.test(base);
    return {
      path: p,
      classification: looksPrivate ? "possible-private-material" : "possible-public-or-cert",
      // Never read file contents here.
    };
  });

const sshConfigPresent = files.some((f) => {
  const r = rel(f);
  return r === ".ssh/config" || r.endsWith("/.ssh/config") || r === "ssh_config";
});

const result = {
  tool: "add-pqc/scripts/detect.mjs",
  version: VERSION,
  target,
  scannedAt: new Date().toISOString(),
  stack: {
    packageName: pkg?.name ?? null,
    router,
    versions: {
      next: allDeps.next ?? null,
      react: allDeps.react ?? null,
    },
    enginesNode,
    packageManagerLock: ["pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lockb", "bun.lock"]
      .filter((f) => fs.existsSync(path.join(target, f))),
  },
  runtime: {
    scannerHost: {
      node: localNode,
      opensslBundled: localOpenSsl,
      hybridSupport: localHybrid,
      recommendedEngines: RECOMMENDED_ENGINES,
      preferredEngines: PREFERRED_ENGINES,
    },
    projectEnginesAssessment: (() => {
      if (!enginesNode) {
        return {
          status: "missing",
          message: `No engines.node; recommend setting "${PREFERRED_ENGINES}" (floor "${RECOMMENDED_ENGINES}")`,
        };
      }
      // Soft parse: if constraint clearly allows only ancient majors, flag it.
      const nums = String(enginesNode).match(/\d+/g)?.map(Number) ?? [];
      const maxHint = nums.length ? Math.max(...nums) : null;
      const minHint = nums.length ? Math.min(...nums) : null;
      if (minHint !== null && minHint <= 20 && !String(enginesNode).includes("22") && !String(enginesNode).includes("24")) {
        return {
          status: "likely-too-old",
          message: `engines.node "${enginesNode}" appears to allow Node ≤20 without hybrid-default OpenSSL 3.5`,
          maxHint,
          minHint,
        };
      }
      if (String(enginesNode).includes("22.20") || String(enginesNode).includes("24") || String(enginesNode).includes(">=22") || String(enginesNode).includes(">=24")) {
        return { status: "ok-or-modern", message: `engines.node "${enginesNode}" looks compatible with hybrid-capable Node lines`, maxHint, minHint };
      }
      return { status: "review", message: `Inspect engines.node "${enginesNode}" against ${RECOMMENDED_ENGINES}`, maxHint, minHint };
    })(),
  },
  hosting: {
    signals: hosting,
    responsibilityNote:
      "Incoming TLS is usually terminated by the host/edge. Outgoing TLS uses the app runtime's OpenSSL. See references/stack-responsibility.md.",
  },
  cryptography: {
    dependencies: cryptoDeps,
    certificateOrKeyFiles: certLike,
    sshConfigPresent,
    authLibraries: [
      "@clerk/nextjs", "@clerk/clerk-react", "next-auth", "@auth/core", "better-auth",
      "@auth0/nextjs-auth0", "@supabase/ssr", "lucia",
    ].filter(has),
    databaseLibraries: [
      "prisma", "@prisma/client", "drizzle-orm", "@neondatabase/serverless", "pg", "postgres",
      "@supabase/supabase-js",
    ].filter(has),
  },
  standards: {
    kem: "ML-KEM (FIPS 203)",
    signatures: ["ML-DSA (FIPS 204)", "SLH-DSA (FIPS 205)"],
    hybridTlsGroup: "X25519MLKEM768",
    reminder: "ML-KEM is key establishment only — never a signature replacement for RSA/ECDSA.",
  },
  limitations: [
    "This inventory does not prove production edge negotiation.",
    "Private key and .env values are never read.",
    "Provider capabilities must be re-checked against primary docs if this snapshot is stale.",
  ],
};

process.stdout.write(JSON.stringify(result, null, 2) + "\n");
