#!/usr/bin/env node
/**
 * Offline, zero-dependency static security-signal scanner for Next.js App Router projects.
 *
 * It produces CANDIDATE findings with a rule id, file:line, and a confidence level. It cannot
 * prove exploitability: every candidate must be traced (see SKILL.md, Phase 3) before it is
 * reported as a confirmed vulnerability. Read-only. Never prints secret values or .env contents.
 *
 * Usage:
 *   node static-audit.mjs <target> [--format json|md] [--out <file>] [--fail-on <critical|high|medium|low>] [--include-fixtures]
 *
 * Exit codes:
 *   0 = ran cleanly
 *   1 = usage or execution error
 *   2 = a finding at or above --fail-on was reported
 */

import fs from "node:fs";
import path from "node:path";

const TOOL_NAME = "add-cybersecurity/scripts/static-audit.mjs";
const TOOL_VERSION = "1.0.0";
const FIXTURE_MARKER = "add-cybersecurity-fixture: intentionally vulnerable";

const IGNORED_DIRS = new Set([
  "node_modules", ".next", ".git", "dist", "build", "out", "coverage", ".turbo", ".vercel",
]);

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "informational"];
const SCANNABLE_EXT = /\.(tsx?|jsx?|mjs|cjs|mts|cts|sh|ya?ml|json|html?|css)$/i;
const SKIP_FILES = new Set(["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"]);

// ---------- CLI ----------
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
  console.error(`add-cybersecurity: --format must be json or md (got ${format})`);
  process.exit(1);
}
if (failOn && !SEVERITY_ORDER.slice(0, 4).includes(failOn)) {
  console.error(`add-cybersecurity: --fail-on must be one of critical, high, medium, low (got ${failOn})`);
  process.exit(1);
}

const target = path.resolve(targetArg);
if (!fs.existsSync(target)) {
  console.error(`add-cybersecurity: target does not exist: ${target}`);
  process.exit(1);
}

// ---------- file collection ----------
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
      // `fixtures/` trees are scanned only when asked, so the self-scan reports the real project.
      if (item.name === "fixtures" && !includeFixtures) continue;
      collect(full, out);
    } else if (item.isFile()) {
      if (path.basename(full).startsWith(".env")) continue; // values are never read
      if (SCANNABLE_EXT.test(full) && !SKIP_FILES.has(item.name)) out.push(full);
    }
  }
  return out;
}

const baseDir = fs.statSync(target).isDirectory() ? target : path.dirname(target);
const files = collect(target);

// ---------- context helpers ----------
const CLIENT_DIRECTIVE = /^\s*["']use client["'];?\s*$/m;
const SERVER_DIRECTIVE = /^\s*["']use server["'];?\s*$/m;
const AUTH_CALL = /\b(auth\s*\(|auth\.protect\(|currentUser\s*\(|getAuth\s*\(|getServerSession\s*\(|getSession\s*\(|requireUser\s*\(|requireAuth\s*\(|verifySession\s*\(|withAuth\s*\(|getUser\s*\(|validateRequest\s*\()/;
const OWNERSHIP = /\b(userId|ownerId|owner_id|user_id|organizationId|orgId|tenantId|createdBy|authorId)\b/;
const VALIDATION = /\b(safeParse|\.parse\(|z\.object|v\.object|Schema\.parse)/;

function rel(file) {
  return path.relative(baseDir, file).split(path.sep).join("/");
}

const PLACEHOLDER = /(example|changeme|change-me|your[_-]|xxx|<[^>]+>|placeholder|dummy|redacted|\*\*\*|\$\{|process\.env|import\.meta|localhost)/i;

// ---------- rules ----------
// Each rule: id, title, severity, confidence, match(line, ctx) -> bool, optional scope(ctx) -> bool,
// optional redact (true = never print the matched line), and a note with the trace the reader must do.
const RULES = [
  // Secrets: never print the value.
  {
    id: "SEC-SECRET-PRIVATE-KEY",
    title: "Private key material in source",
    severity: "critical",
    confidence: "high",
    redact: true,
    match: (l) => /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/.test(l),
    trace: "Confirm the key is real (not a test fixture). If real, rotate it and purge it from git history.",
  },
  {
    id: "SEC-SECRET-PROVIDER-TOKEN",
    title: "Provider-issued secret token literal",
    severity: "critical",
    confidence: "high",
    redact: true,
    match: (l) => /\b(sk_live_|rk_live_)[0-9A-Za-z]{16,}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bxox[baprs]-[0-9A-Za-z-]{10,}\b|\bAKIA[0-9A-Z]{16}\b/.test(l),
    trace: "Confirm the token is live. If so, revoke and rotate it, then move it to the server env.",
  },
  {
    id: "SEC-SECRET-GENERIC-LITERAL",
    title: "Hard-coded credential-like string literal",
    severity: "high",
    confidence: "medium",
    redact: true,
    match: (l) => {
      const m = /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key)\b\s*[:=]\s*["'`]([^"'`\s]{12,})["'`]/i.exec(l);
      return !!m && !PLACEHOLDER.test(m[2]);
    },
    trace: "Confirm the value is a real credential. Move it to the server env (validated in lib/env) and rotate it.",
  },
  {
    id: "SEC-PUBLIC-SECRET-NAME",
    title: "Secret-like variable exposed through NEXT_PUBLIC_ prefix",
    severity: "high",
    confidence: "high",
    match: (l) => /process\.env\.NEXT_PUBLIC_[A-Z0-9_]*(SECRET|PASSWORD|PRIVATE|SERVICE_ROLE|TOKEN_KEY|API_KEY_SECRET)[A-Z0-9_]*/.test(l),
    trace: "NEXT_PUBLIC_ values are inlined into the client bundle. Rename it to a server-only name and rotate the value if it was ever deployed.",
  },
  {
    id: "SEC-CLIENT-SERVER-ENV",
    title: "Client Component reads a non-public environment variable",
    severity: "low",
    confidence: "medium",
    scope: (ctx) => ctx.isClient,
    match: (l) => /process\.env\.(?!NEXT_PUBLIC_|NODE_ENV\b)[A-Z][A-Z0-9_]*/.test(l),
    trace: "Next.js inlines only NEXT_PUBLIC_ names, so the value is undefined in the browser and does not leak by itself. Confirm the code is not expecting a secret there, and move the read to the server.",
  },

  // Injection and code execution.
  {
    id: "INJ-DANGEROUS-HTML",
    title: "dangerouslySetInnerHTML used",
    severity: "medium",
    confidence: "low",
    match: (l) => /dangerouslySetInnerHTML/.test(l),
    trace: "Trace the value back to its source. Constant or sanitized input is not exploitable. Request-controlled or database-stored input without a sanitizer is XSS.",
  },
  {
    id: "INJ-DOM-SINK",
    title: "Direct DOM HTML sink",
    severity: "medium",
    confidence: "low",
    match: (l) => /\.innerHTML\s*=|\bdocument\.write\(|\.insertAdjacentHTML\(|\.outerHTML\s*=/.test(l),
    trace: "Trace the assigned value. Request-controlled or stored data is XSS unless sanitized.",
  },
  {
    id: "INJ-EVAL",
    title: "Dynamic code evaluation",
    severity: "high",
    confidence: "medium",
    match: (l) => /(^|[^.\w])eval\s*\(|new\s+Function\s*\(|\bvm\.(runInNewContext|runInThisContext|Script)\b|setTimeout\(\s*["'`]/.test(l),
    trace: "Confirm whether any input reaches the evaluated string.",
  },
  {
    id: "INJ-SHELL-COMMAND",
    title: "Shell command built from a string or template",
    severity: "high",
    confidence: "medium",
    // Matches child_process.exec(...) and bare exec(...), not RegExp.prototype.exec(...).
    match: (l) =>
      (/(^|[^.\w])(exec|execSync)\s*\(|child_process\.(exec|execSync)\s*\(/.test(l) &&
        (/\$\{/.test(l) || /\(\s*[^,)\s"'`]+\s*\+/.test(l) || /["'`]\s*\+\s*\w/.test(l))) ||
      /\bshell\s*:\s*true\b/.test(l),
    trace: "Confirm whether any request-controlled value reaches the command. Prefer execFile/spawn with an argument array and no shell.",
  },
  {
    id: "INJ-RAW-SQL",
    title: "Raw SQL built with interpolation",
    severity: "high",
    confidence: "medium",
    match: (l) =>
      /\$(queryRaw|executeRaw)Unsafe\s*\(/.test(l) ||
      /\bsql\.raw\s*\(/.test(l) ||
      (/\b(query|execute|\$queryRaw|\$executeRaw|raw)\s*\(\s*`[^`]*\$\{/.test(l) && /\b(SELECT|INSERT|UPDATE|DELETE|WHERE)\b/i.test(l)),
    trace: "Trace each interpolated value. Parameterized tagged templates (Prisma $queryRaw``, drizzle sql``) are safe; string interpolation is not.",
  },
  {
    id: "INJ-PATH-TRAVERSAL",
    title: "File system path built from request-controlled name",
    severity: "high",
    confidence: "low",
    match: (l) =>
      /\b(readFile|readFileSync|writeFile|writeFileSync|createReadStream|createWriteStream|unlink|rm)\s*\(/.test(l) &&
      /(params|searchParams|filename|fileName|file\.name|upload|req\.|request\.|formData)/.test(l),
    trace: "Confirm the name is validated against an allowlist and resolved inside a fixed directory before use.",
  },

  // Authorization and access control (candidates: confirm with a trace).
  {
    id: "AUTHZ-SERVER-ACTION-NO-AUTH",
    title: "Server Action module with no identity check in file",
    severity: "high",
    confidence: "low",
    scope: (ctx) => ctx.isServerActionModule && !ctx.hasAuth,
    matchFile: true,
    match: (l) => /^\s*export\s+(async\s+)?function\s+\w+|^\s*export\s+const\s+\w+\s*=\s*(async\s*)?\(/.test(l),
    trace: "Auth may live in a helper imported here. Trace each exported action: identity check, then ownership check on the record, then the write. An action with none of these is an unauthenticated mutation.",
  },
  {
    id: "AUTHZ-ROUTE-MUTATION-NO-AUTH",
    title: "Mutating route handler with no identity check in file",
    severity: "medium",
    confidence: "low",
    scope: (ctx) => ctx.isRouteHandler && ctx.hasMutationExport && !ctx.hasAuth && !ctx.isWebhook,
    matchFile: true,
    match: (l) => /^\s*export\s+(async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/.test(l),
    trace: "Confirm whether the caller can be identified another way (API key, signed request). Otherwise this is an unauthenticated write.",
  },
  {
    id: "AUTHZ-POSSIBLE-IDOR",
    title: "Record looked up by request-supplied id with no ownership predicate",
    severity: "medium",
    confidence: "low",
    scope: (ctx) => (ctx.isRouteHandler || ctx.isServerActionModule) && ctx.usesRequestId && ctx.hasDbCall && !ctx.hasOwnership,
    matchFile: true,
    match: (l) => /\b(findUnique|findFirst|findUniqueOrThrow|findFirstOrThrow|update|delete|deleteMany|updateMany|findById|findOne|where)\b/.test(l),
    trace: "Trace the id from request to query. If the query does not also filter by the caller's identity, any authenticated user can read or change other users' records.",
  },
  {
    id: "AUTHZ-MASS-ASSIGNMENT",
    title: "Raw request body passed into a database write",
    severity: "medium",
    confidence: "medium",
    scope: (ctx) => (ctx.isRouteHandler || ctx.isServerActionModule) && ctx.hasDbCall,
    match: (l) => /\bdata\s*:\s*(body|input|parsed|json|formData|payload|req\.body)\b|\.\.\.(body|input|payload|json)\b\s*[,}]/.test(l),
    trace: "Confirm the schema allowlists writable fields. A raw body lets clients set role, owner, or price fields.",
  },
  {
    id: "AUTHZ-OPEN-REDIRECT",
    title: "Redirect target taken from request input",
    severity: "medium",
    confidence: "medium",
    match: (l) =>
      /\b(redirect|permanentRedirect|NextResponse\.redirect|Response\.redirect)\s*\(/.test(l) &&
      /(searchParams|\.get\s*\(|params\.|body\.|nextUrl|request\.|req\.|returnTo|callback|next\b)/.test(l),
    trace: "Confirm the target is a relative path (starts with a single slash, no protocol) or matched against an allowlist.",
  },
  {
    id: "SSRF-REQUEST-CONTROLLED-FETCH",
    title: "Outbound fetch to a URL that may come from request input",
    severity: "medium",
    confidence: "low",
    scope: (ctx) => (ctx.isRouteHandler || ctx.isServerActionModule) && ctx.usesRequestBody,
    match: (l) => /\bfetch\s*\(\s*(url|target|endpoint|href|link|src|uri|webhookUrl|callbackUrl)\b/.test(l),
    trace: "Confirm the URL is fixed or allowlisted. Otherwise an attacker can reach internal hosts and cloud metadata endpoints.",
  },

  // Transport, headers, and configuration.
  {
    id: "CFG-TLS-VERIFICATION-OFF",
    title: "TLS certificate verification disabled",
    severity: "high",
    confidence: "high",
    match: (l) => /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*[=:]\s*["']?0/.test(l),
    trace: "Confirm whether this is a development-only path. If it runs in production, any network attacker can impersonate the upstream.",
  },
  {
    id: "CFG-CORS-WILDCARD",
    title: "CORS allows any origin",
    severity: "medium",
    confidence: "medium",
    match: (l) => /Access-Control-Allow-Origin["']?\s*[,:]\s*["']\*["']/.test(l) || /\borigin\s*:\s*["']\*["']/.test(l),
    trace: "Wildcard origin is safe for fully public, unauthenticated read APIs only. Any credentialed endpoint needs an explicit origin allowlist.",
  },
  {
    id: "CFG-CORS-REFLECTED-ORIGIN",
    title: "CORS origin reflected from the request",
    severity: "high",
    confidence: "medium",
    match: (l) => /Access-Control-Allow-Origin/.test(l) && /(request|req)\.(headers|get)|\borigin\b\s*[,)]|headers\.get\(\s*["']origin["']/i.test(l),
    trace: "Confirm the reflected origin is checked against an allowlist. Reflection with credentials lets any site read authenticated responses.",
  },
  {
    id: "CFG-IMAGE-WILDCARD-HOST",
    title: "Image optimizer allows any remote host",
    severity: "medium",
    confidence: "high",
    match: (l) => /hostname\s*:\s*["']\*\*?["']/.test(l),
    trace: "Restrict remotePatterns to hosts you control. A wildcard lets anyone use your optimizer as a proxy and spend your compute.",
  },
  {
    id: "CFG-SUPPLY-CHAIN-LATEST",
    title: "Executable fetched unpinned at run time (@latest)",
    severity: "medium",
    confidence: "high",
    match: (l) => /(dlx|npx|bunx|pnpm\s+dlx|yarn\s+dlx)\b[^\n]*@latest\b|create-[\w-]+@latest/.test(l),
    trace: "Pin the version (or the exact version range the CLI supports) so a compromised new release does not run in your build or on a developer machine.",
  },
  {
    id: "CFG-SUPPLY-CHAIN-STRICT-BUILDS-OFF",
    title: "pnpm build-script review gate disabled",
    severity: "low",
    confidence: "high",
    match: (l) => /strict-dep-builds\s*=\s*false/.test(l),
    trace: "This lets unreviewed dependency install scripts run. Acceptable only when the specific package has been reviewed; record the reason next to it.",
  },
  {
    id: "CFG-COOKIE-NOT-HTTPONLY",
    title: "Session-like cookie set without httpOnly",
    severity: "medium",
    confidence: "low",
    match: (l) =>
      (/\b(cookies\(\)\.set|cookies\.set|setCookie)\s*\(/.test(l) && /(session|token|auth|sid|jwt)/i.test(l)) ||
      // Generic `store.set("session", ...)` style: the cookie name itself must be session-like.
      /\.set\(\s*["'`][\w.-]*(session|sid|jwt|token)[\w.-]*["'`]/i.test(l),
    windowCheck: (lines, idx) => !lines.slice(idx, idx + 6).some((x) => /httpOnly\s*:\s*true|httponly/i.test(x)),
    trace: "Confirm the cookie is not readable by page scripts. Set httpOnly, secure, and sameSite explicitly.",
  },
  {
    id: "CFG-WEBHOOK-UNVERIFIED",
    title: "Webhook route with no signature verification in file",
    severity: "high",
    confidence: "medium",
    scope: (ctx) => ctx.isWebhook && !ctx.hasSignatureCheck,
    matchFile: true,
    match: (l) => /^\s*export\s+(async\s+)?function\s+POST\b/.test(l),
    trace: "Confirm the signature is verified over the raw body before any side effect, with a timing-safe comparison and a timestamp tolerance (replay protection).",
  },
  {
    id: "CFG-WEBHOOK-NONCONSTANT-COMPARE",
    title: "Signature compared with a non-constant-time operator",
    severity: "medium",
    confidence: "medium",
    match: (l) => /(signature|sig|digest|hmac|mac)\w*\s*(===|!==|==|!=)/i.test(l) && !/timingSafeEqual/.test(l),
    trace: "Use crypto.timingSafeEqual on equal-length buffers.",
  },
  {
    id: "CFG-INSECURE-RANDOM",
    title: "Math.random used near security-sensitive identifiers",
    severity: "medium",
    confidence: "medium",
    scope: (ctx) => ctx.mentionsSensitiveNames,
    match: (l) => /Math\.random\s*\(/.test(l),
    trace: "Use crypto.randomUUID() or crypto.randomBytes() for tokens, codes, nonces, and reset links.",
  },
  {
    id: "CFG-ERROR-DETAIL-LEAK",
    title: "Stack trace or raw error returned in a response",
    severity: "medium",
    confidence: "medium",
    match: (l) => /(\.stack\b|err(or)?\.message)/.test(l) && /(Response|json\(|NextResponse|send\()/.test(l),
    trace: "Return a generic message to clients and log the detail server-side.",
  },
  {
    id: "CFG-SECRET-IN-LOG",
    title: "Logging call references a credential-like name",
    severity: "low",
    confidence: "low",
    redact: true,
    match: (l) => /console\.(log|info|debug|warn|error)\s*\(/.test(l) && /\b(password|passwd|secret|authorization|cookie|apiKey|accessToken)\b/i.test(l),
    trace: "Confirm the logged value is not the secret itself. Log an identifier or a length instead.",
  },
  {
    id: "UPLOAD-NO-LIMITS",
    title: "Upload handled without size or type checks in file",
    severity: "medium",
    confidence: "low",
    scope: (ctx) => (ctx.isRouteHandler || ctx.isServerActionModule) && ctx.readsFormData && !ctx.hasUploadLimits,
    matchFile: true,
    match: (l) => /formData\s*\(\)|\.get\s*\(\s*["'][^"']*file[^"']*["']\s*\)/.test(l),
    trace: "Confirm the upload has a size limit (route body limit or a check on file.size) and an allowlist of MIME types checked on content, not only on the client-supplied type.",
  },
  {
    id: "CFG-HEADERS-ABSENT",
    title: "No security response headers configured in project",
    severity: "low",
    confidence: "low",
    matchFile: true,
    scope: (ctx) => ctx.isProjectRoot,
    match: () => false,
    trace: "Confirm whether the host sets them. Defense in depth: CSP, frame-ancestors, HSTS, nosniff, Referrer-Policy.",
  },
];

// ---------- scanning ----------
const findings = [];
const scannedFiles = [];

const isProjectRoot = ["next.config.ts", "next.config.mjs", "next.config.js"].some((f) =>
  fs.existsSync(path.join(target, f)),
);

let configHeaderSeen = false;

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const relPath = rel(file);
  const lines = text.split(/\r?\n/);
  // The marker must sit in the first lines of a file, so a scanner or doc that merely mentions it is still scanned.
  const isFixture = lines.slice(0, 3).some((l) => l.includes(FIXTURE_MARKER));
  if (!includeFixtures && isFixture) continue;
  scannedFiles.push(relPath);
  const head = lines.slice(0, 5).join("\n");

  const isRouteHandler = /(^|\/)(app|src\/app)\/(.*\/)?route\.(t|j)sx?$/.test(relPath);
  const isWebhook = isRouteHandler && (/webhook/i.test(relPath) || /(stripe-signature|svix-|x-[\w-]*signature|x-hub-signature)/i.test(text));
  const isServerActionModule = SERVER_DIRECTIVE.test(text) && /\.(t|j)sx?$/.test(relPath);
  const hasAuth = AUTH_CALL.test(text);
  const hasOwnership = OWNERSHIP.test(text);
  const hasDbCall = /\b(prisma|db|sql|drizzle|query|execute|insert|update|delete|findUnique|findFirst|findMany|create|upsert)\b/.test(text) && /\b(prisma\.|db\.|sql`|\.query\(|\.execute\(|\$queryRaw|\$executeRaw|\.insert\(|\.update\(|\.delete\(|\.upsert\()/.test(text);
  const ctx = {
    isClient: CLIENT_DIRECTIVE.test(head),
    isRouteHandler,
    isWebhook,
    isServerActionModule,
    hasAuth,
    hasOwnership,
    hasDbCall,
    hasMutationExport: /export\s+(async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/.test(text),
    usesRequestId: /(params\.\w*id\b|params\[["']\w*id["']\]|searchParams\.get\(["']\w*id["']\)|\bparams\s*\.\s*id\b|\bparams\b\s*\)|\bformData\.get\(["']id["']\)|body\.id\b|\{\s*id\s*\}\s*=\s*(await\s+)?params)/.test(text),
    usesRequestBody: /(req|request)\.(json|formData|text)\(|\bformData\(\)|\bawait\s+request\.json\(/.test(text),
    readsFormData: /formData\s*\(\)/.test(text),
    hasUploadLimits: /\b(file\.size|maxSize|MAX_\w*SIZE|bodySizeLimit|\.type\s*(===|!==|\.startsWith|\.includes)|ALLOWED_\w*|allowedTypes|accept)/.test(text),
    // Verification primitives only. A bare header read or a comparison is not verification.
    hasSignatureCheck: /constructEvent|timingSafeEqual|createHmac|verifyWebhook|verifySignature|svix\.|Webhook\(/.test(text),
    mentionsSensitiveNames: /\b(token|secret|otp|reset|session|nonce|apiKey|password|verificationCode|inviteCode)\b/i.test(text),
    isProjectRoot,
  };

  if (/Content-Security-Policy|X-Frame-Options|Strict-Transport-Security|X-Content-Type-Options|Referrer-Policy|Permissions-Policy/.test(text)) {
    configHeaderSeen = true;
  }

  for (const rule of RULES) {
    if (rule.scope && !rule.scope(ctx)) continue;

    if (rule.matchFile) {
      // File-level rules: report once, on the first line the rule's pattern matches (or line 1).
      if (rule.id === "CFG-HEADERS-ABSENT") continue; // evaluated once, below
      let firstIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (rule.match(lines[i])) {
          firstIdx = i;
          break;
        }
      }
      if (firstIdx === -1) continue;
      findings.push(makeFinding(rule, relPath, firstIdx + 1, lines[firstIdx]));
      continue;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!rule.match(line)) continue;
      if (rule.windowCheck && !rule.windowCheck(lines, i)) continue;
      findings.push(makeFinding(rule, relPath, i + 1, line));
    }
  }
}

// Project-level header check: only when the project has a Next config and no header source sets them.
const headerRule = RULES.find((r) => r.id === "CFG-HEADERS-ABSENT");
if (isProjectRoot && !configHeaderSeen) {
  findings.push({
    ruleId: headerRule.id,
    title: headerRule.title,
    severity: headerRule.severity,
    confidence: headerRule.confidence,
    status: "Static signal: trace required",
    file: "next.config.*",
    line: 1,
    evidence: "No Content-Security-Policy, frame, HSTS, nosniff, referrer, or permissions header found in the project.",
    trace: headerRule.trace,
  });
}

// Safety net: a quoted literal that looks like a token (no whitespace, and either contains a digit
// or is very long) is masked before printing, even on lines flagged for a different reason.
// Plain header or identifier names such as "Access-Control-Allow-Origin" are left readable.
function scrub(text) {
  return text.replace(/(["'`])([^"'`\s]{16,})\1/g, (m, q, v) =>
    /\d/.test(v) || v.length >= 32 ? `${q}[redacted-literal]${q}` : m,
  );
}

function makeFinding(rule, file, line, text) {
  const evidence = rule.redact
    ? `[redacted: ${rule.title.toLowerCase()}; value not printed]`
    : scrub(text.trim()).slice(0, 160);
  return {
    ruleId: rule.id,
    title: rule.title,
    severity: rule.severity,
    confidence: rule.confidence,
    status: "Static signal: trace required",
    file,
    line,
    evidence,
    trace: rule.trace,
  };
}

// Sort: severity, then file, then line.
findings.sort((a, b) =>
  SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
  a.file.localeCompare(b.file) ||
  a.line - b.line,
);

const summary = Object.fromEntries(SEVERITY_ORDER.map((s) => [s, findings.filter((f) => f.severity === s).length]));

const report = {
  tool: TOOL_NAME,
  version: TOOL_VERSION,
  target,
  filesScanned: scannedFiles.length,
  includeFixtures,
  guarantee: "Static signals only. Each finding needs a trace before it is reported as a vulnerability. Zero findings is not proof of security.",
  summary,
  findings,
};

function renderMarkdown(r) {
  const lines = [];
  lines.push(`# Static security signals`, "");
  lines.push(`- Target: \`${r.target}\``);
  lines.push(`- Files scanned: ${r.filesScanned}`);
  lines.push(`- ${r.guarantee}`, "");
  lines.push("| Severity | Count |", "| --- | --- |");
  for (const s of SEVERITY_ORDER) lines.push(`| ${s} | ${r.summary[s]} |`);
  lines.push("", "| Severity | Confidence | Rule | Location | Evidence | Trace before reporting |", "| --- | --- | --- | --- | --- | --- |");
  for (const f of r.findings) {
    const ev = f.evidence.replace(/\|/g, "\\|");
    lines.push(`| ${f.severity} | ${f.confidence} | \`${f.ruleId}\` | \`${f.file}:${f.line}\` | \`${ev}\` | ${f.trace.replace(/\|/g, "\\|")} |`);
  }
  if (!r.findings.length) lines.push("", "_No static signals. This does not mean the project is secure._");
  return lines.join("\n") + "\n";
}

const output = format === "md" ? renderMarkdown(report) : JSON.stringify(report, null, 2) + "\n";
if (outPath) {
  fs.writeFileSync(outPath, output);
  console.error(`add-cybersecurity: wrote ${outPath} (${findings.length} signals)`);
} else {
  process.stdout.write(output);
}

if (failOn) {
  const threshold = SEVERITY_ORDER.indexOf(failOn);
  if (findings.some((f) => SEVERITY_ORDER.indexOf(f.severity) <= threshold)) process.exit(2);
}
