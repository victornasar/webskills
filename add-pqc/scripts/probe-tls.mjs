#!/usr/bin/env node
/**
 * Optional outgoing TLS probe for add-pqc.
 * Connects to a host:port, reports protocol and ephemeral key / TLS group info.
 * Never sends application data beyond the handshake. Read-only network check.
 *
 * Usage:
 *   node probe-tls.mjs <host> [--port 443] [--servername <sni>]
 *
 * Exit: 0 success, 1 usage/error, 3 handshake failed
 */

import tls from "node:tls";
import process from "node:process";

const args = process.argv.slice(2);
let host = null;
let port = 443;
let servername = null;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--port" && args[i + 1]) port = Number(args[++i]);
  else if (a === "--servername" && args[i + 1]) servername = args[++i];
  else if (!a.startsWith("--") && !host) host = a;
  else {
    console.error(`Unknown argument: ${a}`);
    process.exit(1);
  }
}

if (!host || !Number.isFinite(port)) {
  console.error("usage: probe-tls.mjs <host> [--port 443] [--servername <sni>]");
  process.exit(1);
}

servername = servername || host;

const started = Date.now();

const socket = tls.connect(
  {
    host,
    port,
    servername,
    minVersion: "TLSv1.2",
    // Leave group selection to OpenSSL defaults so hybrid can negotiate when available.
  },
  () => {
    const ephemeral = typeof socket.getEphemeralKeyInfo === "function" ? socket.getEphemeralKeyInfo() : null;
    const protocol = socket.getProtocol?.() ?? null;
    const cipher = socket.getCipher?.() ?? null;
    const authorized = socket.authorized;
    const peerCert = socket.getPeerCertificate?.(true);
    const summary = {
      tool: "add-pqc/scripts/probe-tls.mjs",
      version: "1.0.0",
      target: { host, port, servername },
      durationMs: Date.now() - started,
      protocol,
      cipher: cipher ? { name: cipher.name, standardName: cipher.standardName, version: cipher.version } : null,
      ephemeralKeyInfo: ephemeral,
      hybridLikely:
        ephemeral &&
        typeof ephemeral === "object" &&
        /MLKEM|Kyber/i.test(String(ephemeral.name || ephemeral.type || "")),
      authorized,
      peerCertificate: peerCert
        ? {
            subject: peerCert.subject || null,
            issuer: peerCert.issuer || null,
            // Public bits only — never private key material.
            bits: peerCert.bits ?? null,
            asn1Curve: peerCert.asn1Curve ?? null,
            valid_from: peerCert.valid_from ?? null,
            valid_to: peerCert.valid_to ?? null,
          }
        : null,
      scannerRuntime: {
        node: process.version,
        openssl: process.versions.openssl ?? null,
      },
      limitations: [
        "This probes OUTGOING negotiation from this machine/runtime to the named host.",
        "It does not prove what browsers negotiate against a different edge configuration.",
        "Certificate authentication may remain classical even when the key exchange group is hybrid.",
      ],
      verificationStatus: ephemeral ? "Verified" : "Partially verified",
    };
    process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    socket.end();
  },
);

socket.setTimeout(10000, () => {
  console.error("add-pqc: TLS probe timed out");
  socket.destroy();
  process.exit(3);
});

socket.on("error", (err) => {
  console.error(`add-pqc: TLS probe failed: ${err.message}`);
  process.exit(3);
});
