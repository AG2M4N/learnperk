import { getUser } from "@/lib/auth";
import { refundRedemption } from "@/lib/store";

// POST /api/offers/refund — restore a held redemption's LP + stock when the
// rider leaves without buying or the payment fails. Idempotent (no-op if there
// is no hold). body: { reason? }. Often called via keepalive on tab close.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const reason = typeof body.reason === "string" ? body.reason : undefined;
  return Response.json(await refundRedemption(user.id, reason));
}
