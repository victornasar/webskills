// add-pqc-fixture: intentionally vulnerable cryptographic choices for scanner tests
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export async function POST() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });

  const token = jwt.sign({ sub: "user-1" }, privateKey, {
    algorithm: "RS256",
  });

  const md5 = crypto.createHash("md5").update("not-for-security").digest("hex");

  return Response.json({
    token,
    md5,
    // publicKey is fine to acknowledge in a fixture; never ship private keys.
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
  });
}
