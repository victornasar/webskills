// add-cybersecurity-fixture: intentionally vulnerable
import { prisma } from "@/lib/db";

// Raw SQL built by string interpolation of a query parameter.
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name") ?? "";
  const rows = await prisma.$queryRawUnsafe(`SELECT * FROM users WHERE name = '${name}'`);
  return Response.json(rows);
}
