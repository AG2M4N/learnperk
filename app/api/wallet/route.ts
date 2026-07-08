import { getUser } from "@/lib/auth";
import { getWallet } from "@/lib/store";

// GET /api/wallet — balance, expiry, recent transactions.
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await getWallet(user.id));
}
