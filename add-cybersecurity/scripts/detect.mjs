#!/usr/bin/env node
/**
 * Read-only architecture & attack-surface inventory for add-cybersecurity.
 * Zero external dependencies. Never modifies files, never installs, never opens the network.
 * Never reads the VALUES of .env* files: only their names, git-tracking status, and ignore status.
 *
 * Usage: node detect.mjs <target-directory>
 * Output: JSON on stdout.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const VERSION = "1.0.0";

// Advisory snapshot for the version check. A starting point only: confirm every entry against the
// GitHub Advisory Database or `pnpm audit` before reporting it. Last reviewed: 2026-12-01.
const ADVISORY_SNAPSHOT = [
  {
    id: "CVE-2025-29927",
    package: "next",
    title: "Middleware authorization bypass via x-middleware-subrequest header",
    fixedIn: { "15": "15.2.3", "14": "14.2.25", "13": "13.5.9", "12": "12.3.5" },
    source: "https://nvd.nist.gov/vuln/detail/CVE-2025-29927",
  },
];

const IGNORED_DIRS = new Set([
  "node_modules", ".next", ".git", "dist", "build", "out", "coverage", ".turbo", ".vercel", "fixtures",
]);

function usage() {
  console.error("usage: detect.mjs <target-directory>");
  process.exit(2);
}

const rawTarget = process.argv[2];
if (!rawTarget) usage();

const target = path.resolve(rawTarget);
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
  console.error(`add-cybersecurity: target directory does not exist: ${target}`);
  process.exit(1);
}

// Self-hit guard: refuse to target this skill package root itself.
const skillMd = path.join(target, "SKILL.md");
if (fs.existsSync(skillMd)) {
  const head = fs.readFileSync(skillMd, "utf8").slice(0, 400);
  if (/^name:\s*add-cybersecurity\b/m.test(head)) {
    console.error("add-cybersecurity: refusing to run against the skill package directory itself.");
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

function gitRun(args) {
  try {
    return execFileSync("git", ["-C", target, ...args], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch (err) {
    // `git check-ignore` exits 1 when a path is NOT ignored; treat that as a normal answer.
    return err.status === 1 ? "" : null;
  }
}

// Git answers only count when the target IS the repository root. Otherwise an enclosing repo's
// .gitignore and index would be consulted for files that belong to a different project.
const gitTop = (gitRun(["rev-parse", "--show-toplevel"]) ?? "").trim();
const isGitRepo = gitTop !== "" && fs.realpathSync(gitTop) === fs.realpathSync(target);

// ---------- package.json & stack ----------
const pkg = readJsonSafe(path.join(target, "package.json"));
const allDeps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
const has = (name) => Object.prototype.hasOwnProperty.call(allDeps, name);

const lockfiles = ["pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lockb", "bun.lock"].filter((f) =>
  fs.existsSync(path.join(target, f)),
);

const AUTH_LIBS = ["@clerk/nextjs", "@clerk/clerk-react", "next-auth", "@auth/core", "better-auth", "@auth0/nextjs-auth0", "@descope/nextjs-sdk", "@kinde-oss/kinde-auth-nextjs", "@supabase/ssr", "lucia"];
const DB_LIBS = ["prisma", "@prisma/client", "drizzle-orm", "@neondatabase/serverless", "pg", "postgres", "mongoose", "mongodb", "@supabase/supabase-js", "better-sqlite3", "kysely"];
const PAYMENT_LIBS = ["stripe", "@stripe/stripe-js"];
const UPLOAD_LIBS = ["@vercel/blob", "uploadthing", "@aws-sdk/client-s3", "multer", "formidable"];

const detected = (list) => list.filter(has);

const versions = {
  next: allDeps.next ?? null,
  react: allDeps.react ?? null,
  "react-dom": allDeps["react-dom"] ?? null,
};

// ---------- router & file inventory ----------
const roots = ["app", "src/app", "pages", "src/pages"].filter((d) => fs.existsSync(path.join(target, d)));
const appRouter = roots.some((d) => d.endsWith("app"));
const pagesRouter = roots.some((d) => d.endsWith("pages"));

const files = walk(target);
const sourceFiles = files.filter((f) => /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(f));

const routeHandlers = [];
const pages = [];
const serverActionModules = [];
const clientComponents = [];
const middlewareFiles = [];
const webhookRoutes = [];
const envNamesServer = new Set();
const envNamesPublic = new Set();
const externalHosts = new Set();

const SERVER_ACTION_RE = /^\s*["']use server["'];?\s*$/m;
const CLIENT_RE = /^\s*["']use client["'];?\s*$/m;

for (const f of sourceFiles) {
  const r = rel(f);
  const text = fs.readFileSync(f, "utf8");
  if (/(^|\/)(app|src\/app)\/.*\/route\.(t|j)sx?$/.test(r) || /(^|\/)(app|src\/app)\/route\.(t|j)sx?$/.test(r)) {
    routeHandlers.push(r);
    if (/webhook/i.test(r)) webhookRoutes.push(r);
  }
  if (/(^|\/)(app|src\/app)\/.*\/page\.(t|j)sx?$/.test(r) || /(^|\/)(app|src\/app)\/page\.(t|j)sx?$/.test(r)) {
    pages.push(r);
  }
  if (/(^|\/)(middleware|proxy)\.(t|j)s$/.test(r) || /(^|\/)src\/(middleware|proxy)\.(t|j)s$/.test(r)) {
    middlewareFiles.push(r);
  }
  if (SERVER_ACTION_RE.test(text.split("\n").slice(0, 5).join("\n")) || SERVER_ACTION_RE.test(text)) {
    serverActionModules.push(r);
  }
  if (CLIENT_RE.test(text.split("\n").slice(0, 5).join("\n"))) clientComponents.push(r);

  for (const m of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
    (m[1].startsWith("NEXT_PUBLIC_") ? envNamesPublic : envNamesServer).add(m[1]);
  }
  for (const m of text.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) {
    externalHosts.add(m[1]);
  }
}

// ---------- configuration ----------
const nextConfig = ["next.config.ts", "next.config.mjs", "next.config.js"].find((f) => fs.existsSync(path.join(target, f)));
const nextConfigText = nextConfig ? fs.readFileSync(path.join(target, nextConfig), "utf8") : "";
const SECURITY_HEADER_NAMES = [
  "Content-Security-Policy",
  "X-Frame-Options",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
];
const headerSourceFiles = [...(nextConfig ? [nextConfig] : []), ...middlewareFiles];
const configuredHeaders = SECURITY_HEADER_NAMES.filter((h) =>
  headerSourceFiles.some((r) => fs.readFileSync(path.join(target, r), "utf8").includes(h)),
);
const imageWildcard = /hostname\s*:\s*["']\*\*?["']/.test(nextConfigText);

const vercelJson = fs.existsSync(path.join(target, "vercel.json"));
const dockerfile = fs.existsSync(path.join(target, "Dockerfile"));
const workflowFiles = files.filter((f) => rel(f).startsWith(".github/workflows/") && /\.ya?ml$/.test(f));
const pullRequestTargetWorkflows = workflowFiles
  .filter((f) => fs.readFileSync(f, "utf8").includes("pull_request_target"))
  .map(rel);

// ---------- auth gate ----------
let authGate = "none-detected";
for (const m of middlewareFiles) {
  const text = fs.readFileSync(path.join(target, m), "utf8");
  if (/createRouteMatcher|auth\.protect\(|getAuth\(|auth\(\)/.test(text)) authGate = `route-protection-in-${m}`;
  else if (/clerkMiddleware\(/.test(text) && authGate === "none-detected") authGate = `public-by-default-in-${m}`;
}

// ---------- env files: names and git status only, never values ----------
const envFiles = files
  .map(rel)
  .filter((r) => !r.includes("/") && /^\.env(\.|$)/.test(r));
const envFileReport = envFiles.map((r) => {
  const tracked = isGitRepo ? (gitRun(["ls-files", "--error-unmatch", r]) ?? "").trim() !== "" : null;
  // `git check-ignore -q` prints nothing; the exit status carries the answer.
  let isIgnored = null;
  if (isGitRepo) {
    try {
      execFileSync("git", ["-C", target, "check-ignore", "-q", r], { stdio: "ignore", timeout: 5000 });
      isIgnored = true;
    } catch (err) {
      isIgnored = err.status === 1 ? false : null;
    }
  }
  return { file: r, trackedByGit: tracked, gitignored: isIgnored };
});

// ---------- advisories (version snapshot) ----------
function majorOf(v) {
  const m = /(\d+)\./.exec(String(v ?? "").replace(/^[^\d]*/, ""));
  return m ? m[1] : null;
}
function minorPatchOf(v) {
  const m = /^[^\d]*(\d+)\.(\d+)\.(\d+)/.exec(String(v ?? ""));
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
const advisoryChecks = ADVISORY_SNAPSHOT.map((a) => {
  const installed = versions[a.package];
  const major = majorOf(installed);
  const fixed = major ? a.fixedIn[major] : undefined;
  let status = "not-applicable";
  if (installed && fixed) {
    const cur = minorPatchOf(installed);
    const fix = minorPatchOf(fixed);
    if (cur && fix) {
      const lt = cur[0] < fix[0] || (cur[0] === fix[0] && (cur[1] < fix[1] || (cur[1] === fix[1] && cur[2] < fix[2])));
      status = lt ? "installed-below-fixed-version" : "installed-at-or-above-fixed-version";
    }
  } else if (installed && !fixed) {
    status = "unknown-major-check-advisory-database";
  }
  return { id: a.id, package: a.package, installed, fixedIn: fixed ?? null, status, source: a.source, title: a.title };
});

// ---------- recommendations (read-only hints for the report) ----------
const recommendations = [];
if (routeHandlers.length + serverActionModules.length > 0 && authGate === "none-detected") {
  recommendations.push("No route-protection gate detected in proxy/middleware. Confirm each route handler and server action checks identity and ownership itself.");
}
if (envFileReport.some((e) => e.trackedByGit === true)) {
  recommendations.push("One or more .env* files are tracked by git. Confirm whether they contain real values and rotate if so. Values were not read.");
}
if (envFileReport.some((e) => e.gitignored === false)) {
  recommendations.push("One or more .env* files are not gitignored. Add an ignore rule for them.");
}
if (configuredHeaders.length === 0 && nextConfig) {
  recommendations.push("No security response headers found in next.config or proxy/middleware. Confirm whether the host sets them.");
}
if (imageWildcard) {
  recommendations.push("next.config sets a wildcard image hostname. Restrict remotePatterns to known hosts.");
}
if (pullRequestTargetWorkflows.length) {
  recommendations.push("A workflow uses pull_request_target. Check that it never checks out or runs untrusted PR code with secrets.");
}
if (advisoryChecks.some((a) => a.status === "installed-below-fixed-version")) {
  recommendations.push("An installed framework version is below a listed fixed version. Confirm with the advisory database and upgrade.");
}
if (!nextConfig && (appRouter || pagesRouter)) {
  recommendations.push("No next.config found. Confirm there is no hidden config that sets headers, redirects, or image rules.");
}
if (!lockfiles.length && pkg) {
  recommendations.push("No lockfile found. Dependency versions are not pinned for review.");
}

const result = {
  tool: "add-cybersecurity/scripts/detect.mjs",
  version: VERSION,
  target,
  isGitRepo,
  stack: {
    packageName: pkg?.name ?? null,
    packageManager: pkg?.packageManager ?? (lockfiles.includes("pnpm-lock.yaml") ? "pnpm (lockfile)" : lockfiles[0] ?? "unknown"),
    lockfiles,
    versions,
    router: appRouter ? "app" : pagesRouter ? "pages" : "none",
    nextConfig: nextConfig ?? null,
  },
  libraries: {
    auth: detected(AUTH_LIBS),
    database: detected(DB_LIBS),
    payments: detected(PAYMENT_LIBS),
    uploads: detected(UPLOAD_LIBS),
  },
  attackSurface: {
    pages: pages.sort(),
    routeHandlers: routeHandlers.sort(),
    webhookRoutes: webhookRoutes.sort(),
    serverActionModules: serverActionModules.sort(),
    clientComponentCount: clientComponents.length,
    middlewareFiles,
    externalHostsReferenced: [...externalHosts].sort(),
    envNamesReferenced: {
      server: [...envNamesServer].sort(),
      public: [...envNamesPublic].sort(),
    },
  },
  controls: {
    authGate,
    securityHeadersConfigured: configuredHeaders,
    imageWildcardHostname: imageWildcard,
    vercelJson,
    dockerfile,
    githubWorkflows: workflowFiles.map(rel).sort(),
    pullRequestTargetWorkflows,
  },
  envFiles: envFileReport,
  advisories: advisoryChecks,
  recommendations,
};

process.stdout.write(JSON.stringify(result, null, 2) + "\n");
