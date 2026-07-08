import { getUser } from "@/lib/auth";
import { getSession } from "@/lib/store";

// GET /api/session/me — current session view (null if no active session).
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ session: null }, { status: 401 });
  return Response.json({ session: await getSession(user.id) });
}
