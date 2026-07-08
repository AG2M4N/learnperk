import { getUser } from "@/lib/auth";
import { getVideo } from "@/lib/store";

// GET /api/videos/:videoId — single video for the player.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ videoId: string }> },
) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { videoId } = await params;
  const video = await getVideo(videoId);
  if (!video) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ video });
}
