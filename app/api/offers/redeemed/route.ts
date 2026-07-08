import { getUser } from "@/lib/auth";
import { getRedeemedOffers } from "@/lib/store";

// GET /api/offers/redeemed — the current user's successful redemptions (vouchers).
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json({ redeemed: await getRedeemedOffers(user.id) });
}
