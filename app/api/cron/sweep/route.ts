import { sweepIdleSessions } from "@/lib/store";

// GET /api/cron/sweep — stateless idle-sweep trigger for platforms with native
// cron (e.g. a Railway Cron service hitting this every minute). Protected by
// CRON_SECRET when set. The in-process sweeper (instrumentation.ts) already
// covers single-process deploys; this is for multi-instance / serverless setups
// and is safe to run alongside it (flushSession is idempotent).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json(await sweepIdleSessions());
}
