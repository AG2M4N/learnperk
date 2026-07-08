import { getUser } from "@/lib/auth";
import { listOffers } from "@/lib/store";

// GET /api/offers — active, in-date offers, GVB first (cache-first).
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json({ offers: await listOffers() });
}
