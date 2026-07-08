import { getUser } from "@/lib/auth";
import { getFeed } from "@/lib/store";

// GET /api/videos?category=Tech — cache-first feed from Postgres via Redis.
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const category = new URL(req.url).searchParams.get("category") ?? undefined;
  return Response.json(await getFeed(user.id, category));
}
