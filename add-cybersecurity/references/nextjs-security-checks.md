# Next.js security checks

Reference for the add-cybersecurity audit. The scripts produce candidates. This file says what each one means, what to trace, and which attack categories apply to a given architecture.

## 1. Severity and status

| Severity | Use when |
| --- | --- |
| Critical | Direct compromise of the application, its infrastructure, or highly sensitive data, reachable without meaningful preconditions (e.g. unauthenticated code execution, live secret in a public repo) |
| High | Significant unauthorized access, privilege escalation, or data exposure, with realistic preconditions (e.g. any signed-in user can read or change another user's records) |
| Medium | Exploitable weakness with limited or conditional impact (e.g. open redirect used for phishing, a write endpoint that needs a stolen token, reflected error detail) |
| Low | Minor weakness or defense-in-depth gap (e.g. missing security headers with other controls in place) |
| Informational | An observation that is not a vulnerability on its own |

Status values for findings:

| Status | Meaning |
| --- | --- |
| Confirmed (reproduced) | Trace shows the path, and a non-destructive request against a local server produced the impact |
| Confirmed (traced) | Trace shows the path and the missing control, but no runtime run was done |
| Potential: needs investigation | Cannot be established from code alone (platform setting, external service, runtime config) |
| Ruled out | Trace shows the control is present and effective |
| Informational | Not a vulnerability |
| Static signal: trace required | Scanner output only; not yet a finding |

Priorities:

| Priority | Meaning |
| --- | --- |
| P0 | Fix before production. Exploitable now, or exposes secrets or cross-user data |
| P1 | Fix before handling sensitive user data |
| P2 | Important hardening |
| P3 | Longer-term improvement |

## 2. Architecture checks that change what applies

Run these questions first. The answers decide which categories below are in scope.

- **Router:** App Router (`app/`) or Pages Router (`pages/`)? Pages Router route handlers are `pages/api/*`; the rules here still apply to them.
- **Server Actions:** any module with `"use server"` is a public HTTP endpoint. Each exported function is callable by anyone who can reach the app and can forge the action id.
- **Route Handlers:** every `route.ts` exports the HTTP methods it accepts. Each method is a separate endpoint.
- **Proxy or middleware:** `proxy.ts` (Next.js 16 naming) or `middleware.ts` (earlier). Confirm whether it gates routes or only sets headers, and whether the matcher covers the routes you care about. Route protection in a proxy is an optimization, not the only authorization layer. Every Server Action and Route Handler must enforce its own identity and ownership checks.
- **Auth provider:** Clerk, Auth.js, Better Auth, or custom. Where does `auth()` or `getSession()` read identity from, and is it verified server-side?
- **Data layer:** ORM (Prisma, Drizzle) or raw SQL. Where are the access rules, in code or in the database?
- **Uploads, webhooks, outbound fetches, image optimization:** each one adds an attack category.
- **Hosting:** Vercel, Node server, container. Some headers, WAF rules, and body-size limits are platform-level. Mark them **Potential** until confirmed in the platform config.

## 3. Attack categories

For each category: when it applies, what to trace, and what counts as ruled out.

### 3.1 Authentication and authorization

Applies to every app with any user-specific data.

- **Trace:** for each Server Action export and each Route Handler method, is there an identity check that reads from a verified source (session cookie validated server-side, a verified JWT, the provider's `auth()`), and does it run **before** the first read or write?
- **Ownership:** after identity, does the record lookup include the caller (`where: { id, userId }`), or is it only `where: { id }`? The second form is an IDOR when any signed-in user can supply any id.
- **Privilege:** role or plan checks happen on the server, against a value the client cannot set. Client-sent `role` or `isAdmin` fields must never be trusted.
- **Session:** expiry, rotation on login, invalidation on logout, cookie flags (`httpOnly`, `secure`, `sameSite`).
- **Password reset and account recovery:** token generation uses a CSPRNG, tokens are single-use, expire, and are bound to one account. Reset emails do not reveal whether an account exists unless that is intended. Out of scope if the app delegates auth fully to a managed provider; say so and check the provider's recovery settings instead.
- **Ruled out:** identity check first, ownership in the query, server-side role check, no client-trusted privilege fields.

Scanner rules: `AUTHZ-SERVER-ACTION-NO-AUTH`, `AUTHZ-ROUTE-MUTATION-NO-AUTH`, `AUTHZ-POSSIBLE-IDOR`, `AUTHZ-MASS-ASSIGNMENT`.

### 3.2 Injection

- **SQL:** parameterized queries and tagged templates (`prisma.$queryRaw\`...\``, `sql\`...\`` in Drizzle) are safe. String interpolation into `$queryRawUnsafe`, `$executeRawUnsafe`, `sql.raw`, or template strings passed to a query call is not. Trace each interpolated value.
- **Command injection:** any `exec`, `execSync`, or `shell: true` with request-influenced data. `execFile` or `spawn` with an argument array and no shell is the safe form.
- **XSS:** React escapes text by default. The exposures are `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, `insertAdjacentHTML`, unsafe URL schemes in `href` or `src` (e.g. `javascript:`), and Markdown or HTML rendered from user content without a sanitizer. Trace whether the value is constant, sanitized, or user-controlled.
- **Template injection:** server-side template engines or `eval`, `new Function`, `vm` with input. Expected to be absent in a typical Next.js app; confirm.
- **Unsafe deserialization:** `JSON.parse` of trusted-shape data is safe. Trace any custom serializer, `eval`-based parser, or YAML loader with untrusted input.
- **NoSQL:** if MongoDB or similar is used, check for operator injection (`$ne`, `$where`) from request objects passed straight into filters.

Scanner rules: `INJ-RAW-SQL`, `INJ-SHELL-COMMAND`, `INJ-DANGEROUS-HTML`, `INJ-DOM-SINK`, `INJ-EVAL`, `INJ-PATH-TRAVERSAL`.

### 3.3 Next.js specific

- **Server Actions exposed:** each exported action is an endpoint. Check auth, ownership, validation, and that the return value does not include data the caller should not see.
- **Route Handlers unprotected:** check every method, including `GET` on data routes. `GET` is often forgotten.
- **Server-to-client data leakage:** a Server Component passing a full database row to a Client Component serializes every field into the page payload. Trace props from server to client for private fields.
- **Client bundle and environment:** only `NEXT_PUBLIC_*` names are inlined into the browser bundle. A secret placed in a `NEXT_PUBLIC_` name is published. A server-only name read in a Client Component is `undefined` in the browser, so it does not leak by itself, but it signals a design mistake.
- **Caching of user-specific data:** a route that reads cookies, headers, or `searchParams` is dynamic, but a `fetch` with `cache: "force-cache"`, an `unstable_cache` call, or a static `generateStaticParams` page that reads user data can serve one user's data to another. Trace each cache boundary.
- **Proxy or middleware bypass:** CVE-2025-29927 allowed bypassing middleware-based authorization with a crafted `x-middleware-subrequest` header in affected 15.x, 14.x, 13.x, and 12.x releases. Fixed in 15.2.3, 14.2.25, 13.5.9, and 12.3.5. The authoritative source is the GitHub Advisory Database and NVD. Confirm the installed version against it. `detect.mjs` carries a snapshot, not the full history.
- **Unsafe redirects:** `redirect()`, `permanentRedirect()`, `NextResponse.redirect()` with request input. Relative targets only, or an allowlist.
- **Image optimization:** `images.remotePatterns` with a wildcard hostname, or `images.domains` with broad entries, turns the optimizer into an open proxy and spends compute. Restrict to known hosts.
- **SSR issues:** data fetched on the server and rendered into HTML without escaping, or user-influenced `metadata` values. Trace with the XSS rules.
- **Source maps and debug output:** check whether production source maps are published (`productionBrowserSourceMaps`) and whether error pages render stack traces in production.

Scanner rules: `SEC-PUBLIC-SECRET-NAME`, `SEC-CLIENT-SERVER-ENV`, `CFG-IMAGE-WILDCARD-HOST`, `AUTHZ-OPEN-REDIRECT`, `CFG-ERROR-DETAIL-LEAK`.

### 3.4 API security

- **Authentication and authorization:** section 3.1.
- **Input validation:** every request body, query string, and header is untrusted. A schema (zod, valibot) with `.strict()` or an explicit allowlist, applied before use. Check size and type on uploads.
- **Excessive data exposure:** responses should return an explicit field list, not the whole record.
- **Rate limiting:** search for any limiter (middleware, a shared helper, the platform). Expensive or credential-bearing endpoints (login, reset, OTP, search, AI calls) need one. Confirm whether the limiter is per user, per IP, or global, and whether it can be bypassed by changing a header.
- **CORS:** `Access-Control-Allow-Origin: *` is safe only for fully public, uncredentialed reads. Reflecting the request `Origin` header with `Access-Control-Allow-Credentials: true` lets any site read authenticated responses.
- **Request size limits:** a route that reads the whole body (`req.json()`, `req.formData()`) with no limit is a memory-exhaustion path. Confirm the platform's body limit, or add one.
- **Replay:** signed webhooks and signed links need a timestamp window and a nonce or idempotency record. Without them a captured request can be replayed.

Scanner rules: `CFG-CORS-WILDCARD`, `CFG-CORS-REFLECTED-ORIGIN`, `UPLOAD-NO-LIMITS`.

### 3.5 Infrastructure and configuration

- **Exposed credentials:** a secret literal in source, in a committed `.env*` file, in a log line, or in a `NEXT_PUBLIC_` name. Scanner reports names and locations only; the value must be rotated if it is real.
- **Database permissions:** the app's database role should not be a superuser, and row-level policies should exist if the database is reachable from the client. Mark **Potential** if the database config is outside the repository.
- **Storage:** public buckets, public blob URLs for private files, and predictable object names. Trace the upload path and the read path.
- **Security headers:** CSP, `frame-ancestors` or `X-Frame-Options`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`. `detect.mjs` checks the project's config only. A host may set them; confirm in the deployment.
- **Debug information:** stack traces and internal messages in responses, `NODE_ENV` not set to production, verbose logs.
- **Dependencies:** `pnpm audit` (only when requested), the advisory snapshot, and lockfile presence.
- **Deployment:** Dockerfile running as root, workflows with `pull_request_target` checking out PR code with secrets, unpinned build tools (`@latest`), disabled dependency build-script review (`strict-dep-builds=false`).

Scanner rules: `SEC-SECRET-*`, `CFG-HEADERS-ABSENT`, `CFG-ERROR-DETAIL-LEAK`, `CFG-SECRET-IN-LOG`, `CFG-SUPPLY-CHAIN-LATEST`, `CFG-SUPPLY-CHAIN-STRICT-BUILDS-OFF`.

### 3.6 Advanced scenarios

- **SSRF:** any server-side fetch whose URL may come from input. Check for allowlists, scheme checks, and blocking of private and link-local ranges, including after redirects (`redirect: "error"` or a manual redirect check). Cloud metadata endpoints are the usual high-impact target.
- **CSRF:** cookie-authenticated state-changing requests. Server Actions in Next.js have an origin check built in, but confirm it is enabled and that the app is not behind a proxy that rewrites the host without `serverActions.allowedOrigins`. Route Handlers do not get that check automatically: a `POST` route that reads a cookie and writes is a CSRF candidate unless it checks `Origin` or uses same-site cookies plus a token.
- **Path traversal:** any file read or write with a request-influenced name. Trace the resolved path against a fixed root.
- **Open redirects:** section 3.3.
- **File upload:** size and type checks on the server, content sniffing, random storage names, no execution path for uploaded files, and a storage location that is not served as executable.
- **Denial of service:** unbounded loops or queries on request input, unbounded `take`, regex on unbounded input (ReDoS), expensive AI or PDF operations with no quota.
- **Webhook signature bypass:** the signature must be verified over the raw body before any side effect, compared in constant time, with a timestamp tolerance. Parsing the JSON first and re-serializing for the HMAC is a common bypass.
- **Business logic:** price or quantity trusted from the client, coupon reuse, state-machine skips (e.g. marking an order paid without a payment record), and negative amounts.
- **Race conditions:** check-then-act without a transaction or unique constraint (double spend, double redeem). Trace the read-modify-write.
- **Multi-tenant isolation:** every query on tenant data includes the tenant key from the verified session, not from the request body.

### 3.7 Excluded categories

Record each exclusion with a reason. Examples:

- **Webhook signature bypass:** excluded when the project has no webhook routes (detect shows none).
- **File upload exploitation:** excluded when there is no upload handler and no storage integration.
- **Database injection:** excluded when the app has no database layer.

## 4. Scanner rule glossary

Each rule is a candidate generator. The trace named in its output is the actual test.

| Rule | Meaning | Typical false positive |
| --- | --- | --- |
| `SEC-SECRET-PRIVATE-KEY` | Private key block in a source file | Public test fixture; confirm |
| `SEC-SECRET-PROVIDER-TOKEN` | Known provider token shape (live Stripe, GitHub, Slack, AWS key id) | Obvious placeholder; confirm |
| `SEC-SECRET-GENERIC-LITERAL` | Credential-named variable with a long literal | Test data; confirm and rotate if real |
| `SEC-PUBLIC-SECRET-NAME` | Secret-named variable under `NEXT_PUBLIC_` | None expected |
| `SEC-CLIENT-SERVER-ENV` | Client Component reads a non-public variable | Harmless `undefined` read |
| `INJ-DANGEROUS-HTML` | `dangerouslySetInnerHTML` | Constant or sanitized value |
| `INJ-DOM-SINK` | `innerHTML` and similar | Constant value |
| `INJ-EVAL` | `eval`, `new Function`, `vm` | Constant argument |
| `INJ-SHELL-COMMAND` | `exec` with template or concatenation | Constant command |
| `INJ-RAW-SQL` | Interpolated raw SQL | Constant text |
| `INJ-PATH-TRAVERSAL` | File call with request-looking name | Name validated against an allowlist |
| `AUTHZ-SERVER-ACTION-NO-AUTH` | Server Action module with no identity call in the file | Auth in an imported helper; trace imports |
| `AUTHZ-ROUTE-MUTATION-NO-AUTH` | `POST`/`PUT`/`PATCH`/`DELETE` with no identity call in the file | Auth in middleware or by API key; trace |
| `AUTHZ-POSSIBLE-IDOR` | Lookup by request id with no owner field in the file | Ownership in a helper or the query builder; trace |
| `AUTHZ-MASS-ASSIGNMENT` | Raw body passed to a database write | Schema allowlist in the validator |
| `AUTHZ-OPEN-REDIRECT` | Redirect target from request input | Relative-path check |
| `SSRF-REQUEST-CONTROLLED-FETCH` | Fetch to a variable named like a URL, in a file that reads the request body | Allowlisted map (the secure fixture trips this on purpose) |
| `CFG-TLS-VERIFICATION-OFF` | Certificate verification disabled | Development-only branch; confirm |
| `CFG-CORS-WILDCARD` | `Access-Control-Allow-Origin: *` | Public uncredentialed read |
| `CFG-CORS-REFLECTED-ORIGIN` | Origin reflected from request | Checked against an allowlist first |
| `CFG-IMAGE-WILDCARD-HOST` | `hostname: "**"` in image config | None expected |
| `CFG-SUPPLY-CHAIN-LATEST` | Executable run as `@latest` | None expected in build or install scripts |
| `CFG-SUPPLY-CHAIN-STRICT-BUILDS-OFF` | pnpm build review gate disabled | Reviewed package with a recorded reason |
| `CFG-COOKIE-NOT-HTTPONLY` | Session-like cookie set without `httpOnly` nearby | Cookie set with options on a later line |
| `CFG-WEBHOOK-UNVERIFIED` | Webhook route with no verification primitive | Verified in a shared helper; trace |
| `CFG-WEBHOOK-NONCONSTANT-COMPARE` | Signature compared with `===` | Compared with `timingSafeEqual` in a different line |
| `CFG-INSECURE-RANDOM` | `Math.random` in a file that mentions sensitive names | Non-security use (layout jitter) |
| `CFG-ERROR-DETAIL-LEAK` | `stack` or error message in a response | Only logged, not returned |
| `CFG-SECRET-IN-LOG` | Log call that names a credential-like variable | Logs the name, not the value |
| `UPLOAD-NO-LIMITS` | `formData()` read with no size or type check in the file | Limit applied in a shared helper or platform |
| `CFG-HEADERS-ABSENT` | No security headers found in project config | Platform sets them |

## 5. Scope limits

- The scanner is line- and file-oriented. It cannot follow imports, resolve types, or know what a helper does. Every auth, ownership, or validation claim needs a trace.
- Platform controls (WAF, body limits, CDN caching rules, database roles, backups) are outside the repository. Report them as **Potential** unless evidence is provided.
- Runtime behavior (rate limiting under load, race windows, cache timing) needs a runtime check, which this skill does only when the user asks for one.
