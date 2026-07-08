// Runs once when the Next.js server boots (Node runtime only). Starts the
// in-process idle sweeper — the active half of the session-consistency design
// that force-flushes sessions with no heartbeat and frees their device lock.
// On a single laptop or a Railway container this persistent loop is enough; the
// lock's own TTL is the passive backstop if the process ever dies. Serverless /
// multi-instance deploys should instead hit /api/cron/sweep on a schedule.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startIdleSweeper } = await import("@/lib/sweeper");
  startIdleSweeper();
}
