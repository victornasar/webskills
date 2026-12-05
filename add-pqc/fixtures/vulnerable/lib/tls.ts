// add-pqc-fixture: classical-only TLS group pin
import tls from "node:tls";

export function connectClassical(host: string) {
  return tls.connect({
    host,
    port: 443,
    servername: host,
    ecdhCurve: "X25519:P-256",
    maxVersion: "TLSv1.1",
  });
}
