// add-cybersecurity-fixture: intentionally vulnerable
import { writeFile } from "node:fs/promises";
import path from "node:path";

// No auth, no size or type limit, and the client-supplied file name is used as the path.
export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("file") as File;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join("/srv/uploads", file.name), bytes);
  return Response.json({ ok: true });
}
