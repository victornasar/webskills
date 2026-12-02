import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";

const TOLERANCE_SECONDS = 300;

export async function POST(req: Request) {
  const raw = await req.text();
  const ts = req.headers.get("x-webhook-timestamp") ?? "";
  const sig = req.headers.get("x-webhook-signature") ?? "";
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return new Response("stale", { status: 400 });

  const secret = process.env.PAYMENTS_WEBHOOK_SECRET ?? "";
  const expected = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("bad signature", { status: 401 });

  const event = JSON.parse(raw) as { orderId: string };
  await prisma.order.update({ where: { id: event.orderId }, data: { status: "paid" } });
  return new Response("ok");
}
