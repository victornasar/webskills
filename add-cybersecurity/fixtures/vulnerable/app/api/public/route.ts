// add-cybersecurity-fixture: intentionally vulnerable
// Public read API with a wildcard origin. Acceptable only if nothing here is credentialed or private.
export async function GET() {
  return new Response(JSON.stringify({ items: [] }), {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
