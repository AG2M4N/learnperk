import { getUser } from "@/lib/auth";
import { recordWatch } from "@/lib/store";

// POST /api/watch — client reports monotonic progress; server decides crediting.
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.videoId !== "string") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const result = await recordWatch(
    user.id,
    body.videoId,
    Number(body.progressSec) || 0,
    Number(body.durationSec) || 0,
    Number(body.rate) || 1,
  );
  if (!result) return Response.json({ error: "no_session" }, { status: 409 });
  return Response.json(result);
}
