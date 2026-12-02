// add-cybersecurity-fixture: intentionally vulnerable
import { prisma } from "@/lib/db";

// No signature verification before the side effect. The comparison is also not constant-time.
export async function POST(req: Request) {
  const sig = req.headers.get("x-webhook-signature");
  const expected = process.env.WEBHOOK_SIGNING_SECRET_VALUE_NAME;
  if (sig === expected) {
    const event = await req.json();
    await prisma.order.update({ where: { id: event.orderId }, data: { status: "paid" } });
  }
  return new Response("ok");
}
