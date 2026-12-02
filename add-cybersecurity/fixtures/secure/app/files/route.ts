import { writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg"]);
const UPLOAD_DIR = path.resolve("/srv/uploads");

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response("unauthorized", { status: 401 });

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size > MAX_BYTES || !ALLOWED_TYPES.has(file.type)) {
    return new Response("invalid file", { status: 400 });
  }
  const storedName = `${randomUUID()}.bin`;
  await writeFile(path.join(UPLOAD_DIR, storedName), Buffer.from(await file.arrayBuffer()));
  return Response.json({ ok: true });
}
