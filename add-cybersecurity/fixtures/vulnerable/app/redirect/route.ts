// add-cybersecurity-fixture: intentionally vulnerable
import { NextResponse } from "next/server";

// Open redirect: the target is taken verbatim from the query string.
export async function GET(req: Request) {
  const next = new URL(req.url).searchParams.get("next") ?? "/";
  return NextResponse.redirect(next);
}
