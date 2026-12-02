// add-cybersecurity-fixture: intentionally vulnerable
export async function GET() {
  try {
    throw new Error("db connection string mismatch");
  } catch (err) {
    const e = err as Error;
    return Response.json({ error: e.message, stack: e.stack }, { status: 500 });
  }
}
