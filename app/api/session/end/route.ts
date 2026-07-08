import { getUser } from "@/lib/auth";
import { endSession } from "@/lib/store";

// POST /api/session/end — flush to Postgres, free cache + lock. Idempotent.
// Carries the device id so a stale tab can't wipe a session another device has
// since taken over.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ flushed: false }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const deviceId = typeof body.deviceId === "string" ? body.deviceId : undefined;
  return Response.json(await endSession(user.id, deviceId));
}
