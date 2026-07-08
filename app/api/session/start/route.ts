import { getUser } from "@/lib/auth";
import { startSession } from "@/lib/store";

// POST /api/session/start — runs the five gates, populates the Redis session.
// Standalone defaults to an active ticket; the GVB demo can pass ticket/locked.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const ticket = body.ticket as string | undefined;
  const ticketActive =
    ticket === undefined ? true : ticket === "missing" ? null : ticket === "active";

  const result = await startSession(user.id, {
    ticketActive,
    simulateLocked: body.locked === true || body.locked === "true",
    deviceId: typeof body.deviceId === "string" ? body.deviceId : undefined,
    takeover: body.takeover === true,
  });
  return Response.json(result);
}
