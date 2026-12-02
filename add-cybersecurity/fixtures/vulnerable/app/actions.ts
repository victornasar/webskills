// add-cybersecurity-fixture: intentionally vulnerable
"use server";

import { prisma } from "@/lib/db";

// No identity check: any caller can rewrite any user's row (mass assignment via raw FormData).
export async function updateProfile(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.user.update({
    where: { id },
    data: Object.fromEntries(formData),
  });
}

// Ownership not checked: the id comes from the client and no user predicate is applied.
export async function deleteDocument(id: string) {
  await prisma.document.delete({ where: { id } });
}
