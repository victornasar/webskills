// add-cybersecurity-fixture: intentionally vulnerable
import { exec } from "node:child_process";

// Hard-coded credential-like literal (fake value, for scanner testing only).
export const apiKey = "q8VxT2mWp7LrZk4Nd9Hs";

// Shell command built from a string containing a request-controlled file name.
export function convertImage(file: string) {
  exec(`convert ${file} out.png`);
}

// Dynamic code evaluation of an input expression.
export function calc(expression: string) {
  return eval(expression);
}

// Certificate verification disabled for an outbound client.
export const upstreamAgent = { rejectUnauthorized: false };

// Credential written to logs.
export function audit(authorization: string) {
  console.log("authorization header", authorization);
}

// Insecure dynamic HTML sink.
export function render(el: HTMLElement, html: string) {
  el.innerHTML = html;
}
