# Stack responsibility map (Next.js web apps)

Last reviewed: **2026-12-04**. Ownership answers “who must change something?” Do not recommend application-level work for protections the host already owns.

## How to read a row

| Owner | Meaning |
| --- | --- |
| **Application** | Code, `package.json` engines, JWT library choices the app controls |
| **Runtime** | Node.js / OpenSSL bundled with the process that makes *outgoing* TLS |
| **Hosting / edge** | TLS termination for *incoming* browser/API traffic |
| **External service** | IdP, DB SaaS, payment API — negotiated on their side |

Always separate:

1. **Incoming** connections (clients → your edge)
2. **Outgoing** connections (your runtime → APIs, DB, webhooks)

## Provider snapshots

### Vercel

| Concern | Owner | Guidance |
| --- | --- | --- |
| Incoming HTTPS / TLS 1.3 | Hosting | Platform terminates TLS. Hybrid `X25519MLKEM768` enabled by default for Vercel network traffic (announced 2025-11-07). App code does not configure cipher suites. |
| Managed certificates | Hosting | Platform-managed; classical certs remain normal until PQ public trust lands. Do not invent app-level cert swapping. |
| Outgoing TLS from Node | Runtime + destination | Supported Node versions on Vercel can offer hybrid when the peer supports it. Apps on Node 20 or older: recommend upgrade to Node 24+. |
| App JWT / session crypto | Application or IdP | Unchanged by Vercel PQ TLS. |

Sources: [Vercel changelog](https://vercel.com/changelog/post-quantum-crypto), [Vercel NSA response](https://vercel.com/blog/vercels-response-to-the-nsa-guidance-on-post-quantum-cryptography).

### Cloudflare

| Concern | Owner | Guidance |
| --- | --- | --- |
| Visitor → Cloudflare | Hosting | Hybrid key agreement on TLS 1.3 since 2022 when client supports it. |
| Cloudflare → origin | Hosting + origin runtime | PQ to origin depends on origin support (or PQ Tunnel). |
| Application crypto | Application | Separate from edge TLS. |

Source: [Cloudflare PQC docs](https://developers.cloudflare.com/ssl/post-quantum-cryptography/).

### AWS (ALB / API Gateway / service endpoints)

| Concern | Owner | Guidance |
| --- | --- | --- |
| ALB/NLB TLS policies | Infrastructure | PQ hybrid via policies with `PQ` in the name (e.g. `ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09`). Opt-in at the load balancer — not in Next.js code. |
| AWS service HTTPS (KMS, ACM, Secrets Manager, …) | AWS + client SDK/runtime | Endpoints may support ML-KEM hybrids; client must offer them (modern Node/OpenSSL). |
| App in ECS/Lambda custom domain | Mixed | Inventory where TLS terminates. |

### Self-hosted Node / container

| Concern | Owner | Guidance |
| --- | --- | --- |
| Incoming TLS | Whoever terminates TLS (nginx, Caddy, Envoy, Node `https`) | Prefer TLS 1.3 + OpenSSL 3.5+ / equivalent with hybrid groups. Next.js alone rarely owns public TLS. |
| Outgoing TLS | Node runtime | `engines.node` ≥ 22.20.0 (floor) or ≥ 24.5.0 (preferred). |

## Common app stack pieces

### Next.js + React

- Framework does not pick TLS groups for Vercel/Cloudflare ingress.
- Focus on: Node engines, dependency crypto, JWT/session algorithms the app configures, outbound `fetch`/SDK TLS via runtime.
- Do not add experimental PQ npm packages to “make Next.js quantum-safe.”

### Node.js

- Own outgoing hybrid capability via bundled OpenSSL version.
- Detect with `process.versions.openssl` and optional TLS probe (`getEphemeralKeyInfo()`).
- Update `engines.node` and hosting runtime setting together.

### PostgreSQL / Supabase

| Concern | Owner |
| --- | --- |
| Client ↔ database TLS | Runtime + database host |
| Supabase Auth JWT algorithms | Supabase / project JWT settings — external |
| Row-level security | Application design (not PQC) |

Recommend verifying provider TLS docs; do not replace Postgres auth with ML-KEM in app code.

### JWT authentication (Clerk, Auth.js, custom `jose` / `jsonwebtoken`)

| If… | Then… |
| --- | --- |
| Tokens issued by Clerk / Auth0 / Cognito | Algorithm is **external**. Inventory only; migration is an IdP roadmap item. |
| App signs JWTs itself (`jose`, `jsonwebtoken`) | **Application** owns `alg`. Flag `RS256`/`PS256`/`ES256`/`EdDSA` as classical public-key signatures. Prefer not breaking clients; plan migration with approval. |
| `HS256` with app secret | Symmetric MAC — not an RSA/ML-KEM swap. Ensure secret strength and server-only storage. |

### Third-party APIs

Outgoing call PQ readiness = local runtime hybrid offer **and** peer support. Mark peer side **Unknown** until probed or documented.

### SSH and certificates in the repo

- Flag committed public key configs and algorithm choices.
- **Never** print or copy private key material. If a private key file is found, report path + recommend rotation; do not open/print contents beyond confirming the PEM header type for redaction tests.

## Baseline vs enterprise depth

| Typical new Next.js app on Vercel | Enterprise / multi-cloud |
| --- | --- |
| Modern Node engines, document that ingress PQ is host-owned, inventory JWT/deps, optional outgoing probe | Full crypto inventory, TLS termination map, RSA migration plan, IdP/CA tickets, ALB policy review, staged hybrid verification |

Do not turn every app into a cryptography project.
