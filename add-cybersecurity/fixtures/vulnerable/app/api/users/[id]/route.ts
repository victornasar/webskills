// add-cybersecurity-fixture: intentionally vulnerable
import { prisma } from "@/lib/db";

// Unauthenticated write, request-supplied id, raw body written to the database.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const user = await prisma.user.update({ where: { id }, data: body });
  return Response.json(user);
}
