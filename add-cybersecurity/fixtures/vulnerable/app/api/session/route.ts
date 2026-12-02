// add-cybersecurity-fixture: intentionally vulnerable
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";

// Session cookie readable by page scripts; token comes from Math.random.
export async function POST() {
  const token = Math.random().toString(36).slice(2);
  const store = await cookies();
  store.set("session", token);
  return Response.json({ ok: true });
}

// Session token generator used for password-reset links.
export function unusedReset() {
  return randomBytes(8).toString("hex");
}
