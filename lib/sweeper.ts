import "server-only";

// In-process idle sweeper. A single interval scans for sessions whose last
// heartbeat is older than the idle window and force-flushes them (persist LP →
// Postgres, free the device lock). Started once from instrumentation.register().
// The globalThis guard keeps a single timer across dev HMR reloads.
const g = globalThis as typeof globalThis & { __lpSweeper?: ReturnType<typeof setInterval> };

const SWEEP_INTERVAL_MS = 60_000;

export function startIdleSweeper() {
  if (g.__lpSweeper) return;
  const tick = async () => {
    try {
      const { sweepIdleSessions } = await import("./store");
      const { swept } = await sweepIdleSessions();
      if (swept > 0) console.log(`[idle-sweep] force-flushed ${swept} idle session(s)`);
    } catch (err) {
      console.error("[idle-sweep] tick failed:", err);
    }
  };
  g.__lpSweeper = setInterval(tick, SWEEP_INTERVAL_MS);
  console.log(`[idle-sweep] started (every ${SWEEP_INTERVAL_MS / 1000}s)`);
}
