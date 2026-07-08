import { getUser } from "@/lib/auth";
import { redeem } from "@/lib/store";

// POST /api/offers/redeem — atomic stock DECR, optimistic deduct, partner call,
// commit or rollback. body: { offerId, forceFail? }
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.offerId !== "string") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  return Response.json(await redeem(user.id, body.offerId, body.forceFail === true));
}
