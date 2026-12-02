import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";

export async function POST() {
  const token = randomBytes(32).toString("base64url");
  const store = await cookies();
  store.set("session", token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
  });
  return Response.json({ ok: true });
}
