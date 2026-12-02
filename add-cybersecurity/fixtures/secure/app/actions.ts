"use server";

import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";

const ProfileInput = z.object({ displayName: z.string().min(1).max(80) });

export async function updateProfile(formData: FormData) {
  const { userId } = await auth();
  if (!userId) throw new Error("unauthorized");
  const input = ProfileInput.parse({ displayName: formData.get("displayName") });
  // Ownership enforced in the write itself: a user can only update their own row.
  await prisma.user.update({ where: { id: userId }, data: { displayName: input.displayName } });
}

export async function deleteDocument(id: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("unauthorized");
  await prisma.document.delete({ where: { id, ownerId: userId } });
}
