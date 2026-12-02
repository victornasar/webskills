// add-cybersecurity-fixture: intentionally vulnerable
// Server-side fetch of an arbitrary client-supplied URL (SSRF to internal hosts and metadata endpoints).
export async function POST(req: Request) {
  const body = await req.json();
  const url = body.url;
  const res = await fetch(url);
  return new Response(await res.text());
}
