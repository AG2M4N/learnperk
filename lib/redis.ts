// Upstash Redis (serverless, works on Vercel). Holds session-hot state:
// user_profile:* cache, session_lock:* (NX), offers_stock:* counters,
// redemption_pending:*, video_feed:* / offers_list caches.
import { Redis } from "@upstash/redis";

let client: Redis | null = null;

export function redis(): Redis {
  if (!client) {
    client = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return client;
}
