# Post-quantum cryptography standards (agent reference)

Last reviewed: **2026-12-04**. Prefer primary sources linked below over this summary when they disagree.

## 1. NIST finalized standards (August 2024)

| Standard | Algorithm | Role | Do not confuse with |
| --- | --- | --- | --- |
| [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) | **ML-KEM** (from CRYSTALS-Kyber) | **Key encapsulation / key establishment** | Digital signatures |
| [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) | **ML-DSA** (from CRYSTALS-Dilithium) | **Digital signatures** (general purpose) | Key exchange |
| [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) | **SLH-DSA** (from SPHINCS+) | **Digital signatures** (hash-based backup) | Key exchange |

Parameter sets (increasing strength):

- ML-KEM: `ML-KEM-512`, `ML-KEM-768`, `ML-KEM-1024`
- ML-DSA: `ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`
- SLH-DSA: SHA2 / SHAKE variants at 128 / 192 / 256-bit security

**Hard rule:** Never recommend ML-KEM as a replacement for RSA or ECDSA *signatures*. KEMs establish shared secrets; they do not sign. Signature migration targets ML-DSA (primary) or SLH-DSA (backup / diversity).

Symmetric crypto (AES-128+, SHA-256+, ChaCha20-Poly1305) is generally treated as quantum-resistant at current key sizes; the urgent public-key migrations are key establishment and signatures.

## 2. Hybrid TLS key exchange (production path today)

For TLS 1.3, the practical production hybrid is:

- **`X25519MLKEM768`** — classical X25519 + ML-KEM-768, combined so both must break.

Also seen: `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`. Prefer `X25519MLKEM768` unless a policy requires a NIST-curve hybrid.

What hybrid key exchange **does**:

- Protects confidentiality against harvest-now-decrypt-later for that TLS session.

What it **does not**:

- Make certificate authentication post-quantum (RSA/ECDSA leaf certs remain classical until PQ certs are widely trusted).
- Make JWT signing, SSH host keys, or application-level crypto post-quantum by itself.
- Prove an app is “quantum-safe” because a static scan passed.

Obsolete draft: `X25519Kyber768Draft00` — treat as historical; do not recommend.

## 3. Runtime support snapshots (verify before asserting)

| Stack | Hybrid key agreement | Notes |
| --- | --- | --- |
| OpenSSL 3.5.0+ | Default prefers hybrid groups; default key shares include `X25519MLKEM768` | Also adds ML-KEM / ML-DSA / SLH-DSA APIs |
| Node.js 24.5.0+ | Default (bundled OpenSSL 3.5) | ML-DSA APIs from 24.5.0+ |
| Node.js 22.20.0+ | Default (OpenSSL 3.5 backport) | Prefer documenting `>=22.20.0` as floor; `>=24.5.0` when starting greenfield |
| Node.js ≤20 | No hybrid by default | Recommend upgrade; do not bolt on experimental npm PQ stacks for TLS |

Browser/client support is independent: Chrome 131+, Firefox 132+, Safari 26+ negotiate hybrid when the server offers it. Always mark client coverage as **partially verified** unless probed.

## 4. NSA CNSA 2.0 (enterprise / NSS context)

For National Security Systems, CNSA 2.0 centers on:

- Key establishment: **ML-KEM-1024**
- Signatures: **ML-DSA-87**
- Symmetric: **AES-256**

Civilian Next.js apps are rarely NSS. Use CNSA 2.0 as **context for enterprise timelines**, not as a reason to force ML-KEM-1024 into a typical SaaS JWT path. Prefer hybrid TLS readiness + inventory + planned signature migration over premature algorithm swaps.

## 5. Quantum-vulnerable algorithms common in web apps

| Algorithm family | Typical use | PQ concern | Near-term guidance |
| --- | --- | --- | --- |
| RSA-2048 / RSA signatures | TLS certs, JWT `RS256`/`PS256`, SSH | Broken by Shor | Inventory; plan migration; do not panic-replace IdP-managed JWTs |
| ECDSA P-256 (`ES256`) | JWT, TLS certs | Broken by Shor | Same as RSA for long-term; often acceptable interim on platforms |
| Ed25519 (`EdDSA`) | JWT, SSH, signing | Broken by Shor | Same |
| ECDH / X25519 alone | TLS key exchange | Harvest-now-decrypt-later | Prefer hybrid `X25519MLKEM768` at TLS termination |
| Classic Diffie–Hellman | Rare in modern TLS 1.3 | Same | Prefer TLS 1.3 + hybrid |

HMAC JWTs (`HS256`/`HS384`/`HS512`) are symmetric; quantum concern is different (Grover → larger keys). They are **not** RSA. Flag weak secrets and key handling, not “replace with ML-KEM”.

## 6. Verification vocabulary (required)

| Status | Meaning |
| --- | --- |
| **Verified** | Reproduced with a named command or probe on this machine/target |
| **Partially verified** | Strong static or provider-doc evidence; handshake or one side not probed |
| **Not supported** | Evidence shows the capability is absent on this stack version |
| **Unknown / requires external verification** | Needs provider dashboard, CA, IdP, or a probe the agent did not run |

Never claim an application is quantum-safe because source scanning found no RSA literals.
