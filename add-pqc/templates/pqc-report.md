# Post-Quantum Cryptography Readiness Report

> **Honesty rule:** Hybrid TLS or a clean static scan does **not** make an application quantum-safe. Separate key establishment from signatures. Mark verification status on every claim.

## 1. Overall post-quantum readiness

- **Target:** `[path or project name]`
- **Date:** `[YYYY-MM-DD]`
- **Mode:** `baseline` | `audit` (+ remediations if any)
- **Stack:** Next.js `[version]`, Node engines `[constraint or none]`, host signals `[list]`
- **Readiness summary:** `[one paragraph: what is ready, what is classical, what is unknown]`
- **Overall posture:** `baseline-ready` | `migration-needed` | `blocked-on-external` | `insufficient-evidence`

## 2. Runtime and infrastructure inventory

| Item | Value | Owner | Verification |
| --- | --- | --- | --- |
| Local Node (scanner host) | `[version]` | n/a | Verified |
| `package.json` engines.node | `[value or absent]` | Application | Verified |
| Bundled OpenSSL (local) | `[version]` | Runtime | Verified |
| Local hybrid group support | `[X25519MLKEM768 yes/no/unknown]` | Runtime | `[status]` |
| Hosting / TLS termination | `[Vercel / Cloudflare / AWS / self / unknown]` | Hosting | `[status]` |
| Incoming TLS 1.3 | `[yes / unknown]` | Hosting | `[status]` |
| Incoming hybrid KE | `[yes / unknown / n/a]` | Hosting | `[status]` |
| Outgoing hybrid KE | `[yes / partial / no / unknown]` | Runtime + peers | `[status]` |

**Incoming vs outgoing:** `[short note]`

## 3. Cryptographic dependencies found

| Dependency / signal | Version or path | Role | PQ note |
| --- | --- | --- | --- |
| `[jose / jsonwebtoken / …]` | | JWT / crypto | |

Secret values and private key material are **not** recorded.

## 4. Quantum-vulnerable cryptography identified

| Finding | Algorithm / pattern | Location | Use (KE vs signature vs other) | Priority |
| --- | --- | --- | --- | --- |
| | | | | P0–P3 |

## 5. Hybrid key exchange support

| Direction | Evidence | Status |
| --- | --- | --- |
| Incoming (clients → edge) | | |
| Outgoing (app → peers) | | |
| Probe command(s) | `[exact commands or "not run"]` | |

## 6. Prioritized findings

| ID | Title | Priority | Verification | Notes |
| --- | --- | --- | --- | --- |
| PQC-001 | | P0–P3 | Verified / Partial / Unknown / Not supported | |

## 7. Recommended changes

List only changes with a clear owner. Prefer runtime/host upgrades over experimental libraries.

1. …
2. …

**Requires explicit approval before applying:** authentication algorithm changes, certificate/key-format changes, protocol downgrades/upgrades that break clients, any IdP or CA migration.

## 8. Changes implemented

| Change | File | Approved by user? | Breaking? |
| --- | --- | --- | --- |
| | | yes / no | yes / no |

If none: `None (audit-only)` or `None (awaiting approval)`.

## 9. Remaining external dependencies

| Dependency | Why external | What would settle it |
| --- | --- | --- |
| IdP JWT alg | | Provider docs / support |
| Managed certs | | CA / host roadmap |
| Peer APIs | | TLS probe or vendor statement |

## 10. Verification evidence

| Claim | Command or source | Result | Status |
| --- | --- | --- | --- |
| | | | Verified / Partially verified / Not supported / Unknown |

## Limitations

- Static inventory cannot observe production edge negotiation without a probe.
- Provider capabilities change; re-check primary docs if this report is older than its “last reviewed” references.
- Certificate authentication may remain classical even when key exchange is hybrid.
