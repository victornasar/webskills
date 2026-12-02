import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response("unauthorized", { status: 401 });
  const name = new URL(req.url).searchParams.get("name") ?? "";
  const rows = await prisma.$queryRaw`SELECT id, name FROM users WHERE owner_id = ${userId} AND name = ${name}`;
  return Response.json(rows);
}
