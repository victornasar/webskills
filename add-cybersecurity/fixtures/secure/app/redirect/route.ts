import { NextResponse } from "next/server";

function safeRedirectTarget(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("next");
  const target = safeRedirectTarget(raw);
  return NextResponse.redirect(new URL(target, "https://app.example.test"));
}
