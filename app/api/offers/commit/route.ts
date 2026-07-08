import { getUser } from "@/lib/auth";
import { commitRedemption } from "@/lib/store";

// POST /api/offers/commit — finalize a held redemption after a successful mock
// purchase (writes the redeem transaction, clears the hold).
export async function POST() {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await commitRedemption(user.id));
}
