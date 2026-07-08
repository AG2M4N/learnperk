import { getUser } from "@/lib/auth";
import { heartbeat } from "@/lib/store";

// POST /api/heartbeat — the client pings ~every minute. Refreshes this session's
// lock + cache TTLs, or returns { evicted: true } when the lock has moved to
// another device (takeover) or the session was already force-flushed for idle.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ ok: false, evicted: true }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const deviceId = typeof body.deviceId === "string" ? body.deviceId : "";
  return Response.json(await heartbeat(user.id, deviceId));
}
