import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";

const NoteUpdate = z.object({ title: z.string().min(1).max(200) }).strict();

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response("unauthorized", { status: 401 });
  const { id } = await params;
  const input = NoteUpdate.parse(await req.json());
  const note = await prisma.note.updateMany({ where: { id, userId }, data: { title: input.title } });
  return Response.json({ updated: note.count });
}
