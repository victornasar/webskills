// Symmetric MAC JWT — not an RSA/ML-KEM confusion case
import { SignJWT } from "jose";

export async function mintSession(secret: Uint8Array) {
  return new SignJWT({ role: "user" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secret);
}
