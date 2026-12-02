// add-cybersecurity-fixture: intentionally vulnerable
// Reflects any origin with credentials allowed.
export async function GET(req: Request) {
  const origin = req.headers.get("origin") ?? "*";
  return new Response(JSON.stringify({ me: "private" }), {
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
    },
  });
}
