import { auth } from "@clerk/nextjs/server";

const SOURCES: Record<string, string> = {
  docs: "https://docs.example.test/status",
  blog: "https://blog.example.test/feed",
};

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response("unauthorized", { status: 401 });
  const body = (await req.json()) as { source?: string };
  const target = SOURCES[body.source ?? ""];
  if (!target) return new Response("unknown source", { status: 400 });
  const res = await fetch(target, { redirect: "error" });
  return new Response(await res.text());
}
