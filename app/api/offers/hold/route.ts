import { getUser } from "@/lib/auth";
import { holdRedemption } from "@/lib/store";

// POST /api/offers/hold — deduct LP up front for a shoppable offer (reserves
// stock, stores a pending hold). Committed on purchase, refunded otherwise.
// body: { offerId }
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.offerId !== "string") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  return Response.json(await holdRedemption(user.id, body.offerId));
}
