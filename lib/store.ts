// Server-only data layer. Postgres (Supabase) is the durable source of truth;
// Upstash Redis is the session-hot cache, the NX session lock, and the atomic
// offer-stock counters. Implements the v2.1 flows: gates, server-side watch
// crediting, optimistic redemption + rollback, and the session-end flush.
import "server-only";
import { createAdminClient } from "./supabase/admin";
import { redis } from "./redis";
import type {
  Offer,
  RedeemedOffer,
  RedeemResult,
  SessionStartResult,
  SessionView,
  Transaction,
  Video,
  WatchResult,
} from "./types";

const num = (v: string | undefined, d: number) => (v ? Number(v) : d);
export const config = {
  watchThresholdSec: num(process.env.VIDEO_WATCH_THRESHOLD_SEC, 120),
  completion: num(process.env.VIDEO_COMPLETION_PERCENT, 0.95),
  maxLpPerSession: num(process.env.GVB_MAX_LP_PER_SESSION, 50),
  lpExpiryMonths: num(process.env.LP_EXPIRY_MONTHS, 12),
  idleTimeoutMin: num(process.env.SESSION_IDLE_TIMEOUT_MIN, 5),
};

// Idle window after which a session is force-flushed and its device lock freed
// (the "no heartbeat for N min → trigger" on the design). The lock outlives the
// window by a 1-min grace so a slightly-late heartbeat doesn't drop a live
// session; the profile cache lives longer still so the idle sweep always has it
// to flush. Heartbeats refresh all three TTLs.
const IDLE_MS = config.idleTimeoutMin * 60_000;
const LOCK_TTL_SEC = config.idleTimeoutMin * 60 + 60;
const PROFILE_TTL_SEC = config.idleTimeoutMin * 60 + 600;

const db = () => createAdminClient();
const r = () => redis();
const nowIso = () => new Date().toISOString();

// ---- Redis keys ------------------------------------------------------------
const kProfile = (u: string) => `user_profile:${u}`;
const kLock = (u: string) => `session_lock:${u}`;
const kActive = () => `active_sessions`; // ZSET userId → last-heartbeat ms (idle sweep)
const kStock = (o: string) => `offers_stock:${o}`;
const kPending = (u: string) => `redemption_pending:${u}`;
const kFeed = (c: string) => `video_feed:${c}`;
const kOffers = () => `offers_list`;

// ---- session profile (cache) ----------------------------------------------
type Profile = {
  userId: string;
  mode: SessionView["mode"];
  name: string;
  lpBalance: number;
  lpEarnedSession: number;
  isNewUser: boolean;
  categoryPrefs: string[];
  watchHistory: string[];
  watchProgress: Record<string, number>;
  creditedVideos: string[];
  sessionEarns: { videoId: string; lp: number; label: string }[];
  deviceId: string; // which device currently owns this session (matches the lock)
  lastHeartbeat: number;
};

async function getProfile(userId: string): Promise<Profile | null> {
  return (await r().get<Profile>(kProfile(userId))) ?? null;
}
async function setProfile(p: Profile) {
  await r().set(kProfile(p.userId), p, { ex: PROFILE_TTL_SEC });
}

// Mark a session live: refresh the device lock's TTL and stamp the rider's
// activity in the sorted set the idle sweep scans. Called on every heartbeat and
// every watch report so an active rider never trips the inactivity trigger.
async function touchActivity(userId: string) {
  await r().expire(kLock(userId), LOCK_TTL_SEC);
  await r().zadd(kActive(), { score: Date.now(), member: userId });
}

function view(p: Profile, lpExpiresAt: string): SessionView {
  return {
    token: p.userId, // identity is the auth user id; kept for client shape
    mode: p.mode,
    userId: p.userId,
    name: p.name,
    lpBalance: p.lpBalance,
    lpEarnedSession: p.lpEarnedSession,
    isNewUser: p.isNewUser,
    categoryPrefs: p.categoryPrefs,
    lpExpiresAt,
  };
}

// ---- DB row mappers --------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const mapVideo = (v: any): Video => ({
  id: v.video_id,
  title: v.title,
  category: v.category,
  durationSec: v.duration_sec,
  lpReward: v.lp_reward,
  source: v.youtube_id ? "youtube" : "file",
  // youtube → the id; file → the Storage object path (signed at request time).
  url: v.youtube_id ?? v.asset_path ?? "",
  poster: v.youtube_id
    ? `https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`
    : v.asset_path
      ? `${SB_URL}/storage/v1/object/public/thumbnails/${v.asset_path.replace(/\.[^/.]+$/, "")}.jpg`
      : "",
  active: v.active,
});

// Turn file-source asset paths into short-lived signed playback URLs. Done per
// request (not cached) so the 15-min token is always fresh.
async function signFileUrls(videos: Video[]): Promise<Video[]> {
  if (!videos.some((v) => v.source === "file" && v.url)) return videos;
  const sb = db();
  return Promise.all(
    videos.map(async (v) => {
      if (v.source !== "file" || !v.url) return v;
      const { data } = await sb.storage.from("videos").createSignedUrl(v.url, 900);
      return data?.signedUrl ? { ...v, url: data.signedUrl } : v;
    }),
  );
}
const mapOffer = (o: any): Offer => ({
  id: o.offer_id,
  partner: o.partner_id === "gvb" ? "gvb" : "general",
  partnerId: o.partner_id,
  partnerLabel: o.partner_label,
  title: o.title,
  lpCost: o.lp_cost,
  category: o.category,
  validUntil: o.valid_until,
  stock: o.stock_count,
  redeemedCount: o.redeemed_count,
  active: o.active,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- session start (the five gates) ---------------------------------------
export async function startSession(
  userId: string,
  opts: {
    ticketActive: boolean | null;
    simulateLocked?: boolean;
    deviceId?: string;
    takeover?: boolean;
  } = { ticketActive: true },
): Promise<SessionStartResult> {
  const deviceId = opts.deviceId || "device";
  // Gate 1 — ticket
  if (opts.ticketActive === null) {
    return { ok: false, reason: "ticket_missing", message: "We couldn't confirm your journey. Open LearnPerk from an active journey to start earning." };
  }
  // Gate 4 — single active session. Unless this launch is an explicit takeover,
  // refuse when another device still holds the lock; the client then offers the
  // rider the "log out the other device?" prompt. (simulateLocked drives the same
  // path so the takeover can be demoed from a single device.)
  if (!opts.takeover) {
    const holder = await r().get<string>(kLock(userId));
    const heldByOther = !!opts.simulateLocked || (!!holder && holder !== deviceId);
    if (heldByOther) {
      return {
        ok: false,
        reason: "locked_other_device",
        canTakeover: true,
        message: "LearnPerk is already open on another device.",
      };
    }
  }
  // Acquire (or take over) the lock for this device. The lock's value is the
  // device id, so the displaced device's next heartbeat sees the mismatch and
  // signs itself out.
  await r().set(kLock(userId), deviceId, { ex: LOCK_TTL_SEC });

  // Gate 5 — load (trigger already created the profile row on signup)
  const sb = db();
  const { data: u } = await sb.from("profiles").select("*").eq("id", userId).single();
  const profileRow = u ?? {
    name: "Commuter", lp_balance: 0, category_prefs: [], is_new_user: true,
    watch_history: [], lp_expires_at: new Date(Date.now() + config.lpExpiryMonths * 30 * 86400000).toISOString(),
  };

  // Gate 3 — apply unresolved crash checkpoints before continuing.
  let balance = profileRow.lp_balance ?? 0;
  const { data: checkpoints } = await sb
    .from("pending_sessions").select("*").eq("user_id", userId).eq("resolved", false);
  if (checkpoints && checkpoints.length) {
    for (const c of checkpoints) {
      balance += c.lp_earned;
      await sb.from("lp_transactions").insert({
        user_id: userId, type: "earn", lp_delta: c.lp_earned, lp_balance_after: balance,
        source_type: "video", source_id: c.video_id, status: "success",
      });
    }
    await sb.from("profiles").update({ lp_balance: balance }).eq("id", userId);
    await sb.from("pending_sessions").update({ resolved: true }).eq("user_id", userId).eq("resolved", false);
  }

  const profile: Profile = {
    userId,
    mode: opts.ticketActive ? "full" : "read_only",
    name: profileRow.name || "Commuter",
    lpBalance: balance,
    lpEarnedSession: 0,
    isNewUser: profileRow.is_new_user ?? true,
    categoryPrefs: profileRow.category_prefs ?? [],
    watchHistory: profileRow.watch_history ?? [],
    watchProgress: {},
    creditedVideos: [],
    sessionEarns: [],
    deviceId,
    lastHeartbeat: Date.now(),
  };
  await setProfile(profile);
  await touchActivity(userId);
  return { ok: true, session: view(profile, profileRow.lp_expires_at) };
}

// ---- heartbeat -------------------------------------------------------------
// The client pings ~every minute. We refresh the session's TTLs and activity
// stamp, or tell the device it's been evicted — either another device took over
// the lock, or the session was already force-flushed for inactivity. An evicted
// client drops back to the GVB host; it must NOT flush (its cache is stale).
export async function heartbeat(
  userId: string,
  deviceId: string,
): Promise<{ ok: boolean; evicted?: boolean; lpBalance?: number; lpEarnedSession?: number }> {
  const holder = await r().get<string>(kLock(userId));
  if (!holder || holder !== deviceId) return { ok: false, evicted: true };
  const p = await getProfile(userId);
  if (!p) return { ok: false, evicted: true };
  p.lastHeartbeat = Date.now();
  await setProfile(p); // refresh cache TTL
  await touchActivity(userId); // refresh lock TTL + activity marker
  return { ok: true, lpBalance: p.lpBalance, lpEarnedSession: p.lpEarnedSession };
}

export async function getSession(userId: string): Promise<SessionView | null> {
  const p = await getProfile(userId);
  if (!p) return null;
  const { data } = await db().from("profiles").select("lp_expires_at").eq("id", userId).single();
  return view(p, data?.lp_expires_at ?? nowIso());
}

// ---- video feed (cache-first) ---------------------------------------------
export async function getFeed(userId: string, category?: string) {
  const cacheKey = kFeed(category ?? "all");
  let videos = await r().get<Video[]>(cacheKey);
  if (!videos) {
    let q = db().from("videos").select("*").eq("active", true).order("created_at");
    if (category) q = q.eq("category", category);
    const { data } = await q;
    videos = (data ?? []).map(mapVideo);
    await r().set(cacheKey, videos, { ex: 60 }); // cache raw paths, sign on the way out
  }
  const { data: cats } = await db().from("videos").select("category").eq("active", true);
  const categories = [...new Set((cats ?? []).map((c) => c.category))];
  const p = await getProfile(userId);
  return {
    videos: await signFileUrls(videos),
    categories,
    watched: p?.watchHistory ?? [],
    prefs: p?.categoryPrefs ?? [],
  };
}

export async function getVideo(id: string): Promise<Video | null> {
  const { data } = await db().from("videos").select("*").eq("video_id", id).single();
  if (!data) return null;
  const [video] = await signFileUrls([mapVideo(data)]);
  return video;
}

// ---- watch crediting (server-side) ----------------------------------------
export async function recordWatch(
  userId: string,
  videoId: string,
  progressSec: number,
  reportedDurationSec = 0,
  playbackRate = 1,
): Promise<WatchResult | null> {
  const p = await getProfile(userId);
  const video = await getVideo(videoId);
  if (!p || !video) return null;
  p.lastHeartbeat = Date.now();

  // True playback length: trust the player's reported duration when we have it
  // (the catalogue's duration_sec drifts from the real video), else the DB value.
  const duration = reportedDurationSec > 0 ? reportedDurationSec : video.durationSec;
  const clamped = Math.max(0, Math.min(progressSec, duration));
  // Anti-fast-forward: credited watch time only advances at (near) normal speed.
  // At >1× the position gained doesn't count, so a rider can't earn LP by racing
  // through a video — the client shows a matching "watch at normal speed" warning.
  const prevWatched = p.watchProgress[videoId] ?? 0;
  const tooFast = playbackRate > 1.05;
  const watchedSec = tooFast ? prevWatched : Math.max(prevWatched, clamped);
  p.watchProgress[videoId] = watchedSec;
  const sessionWatchSec = Object.values(p.watchProgress).reduce((a, b) => a + b, 0);

  const alreadyWatched = p.watchHistory.includes(videoId) && !p.creditedVideos.includes(videoId);
  const fraction = duration > 0 ? watchedSec / duration : 0;
  const capReached = p.lpEarnedSession >= config.maxLpPerSession;

  // A video credits once when the viewer has finished it (≥ completion of its real
  // length) OR has put in a meaningful minimum (watchThresholdSec) — the latter
  // lets a long video pay out without watching 80% of, say, 20 minutes. This used
  // to ALSO require a cumulative session total ≥ watchThresholdSec, which made the
  // short clips that fill the feed impossible to ever credit (the reported bug).
  const watchedEnough =
    fraction >= config.completion || watchedSec >= config.watchThresholdSec;

  let creditedNow = 0;
  const eligible =
    p.mode === "full" &&
    !alreadyWatched &&
    !p.creditedVideos.includes(videoId) &&
    watchedEnough &&
    !capReached;

  if (eligible) {
    creditedNow = Math.min(video.lpReward, config.maxLpPerSession - p.lpEarnedSession);
    p.lpBalance += creditedNow;
    p.lpEarnedSession += creditedNow;
    p.creditedVideos.push(videoId);
    if (!p.watchHistory.includes(videoId)) p.watchHistory.push(videoId);
    p.categoryPrefs = [video.category, ...p.categoryPrefs.filter((c) => c !== video.category)].slice(0, 5);
    p.sessionEarns.push({ videoId, lp: creditedNow, label: `Watched: ${video.title}` });
    p.isNewUser = false;
    // Crash-protection checkpoint, written immediately.
    await db().from("pending_sessions").insert({
      user_id: userId, video_id: videoId, lp_earned: creditedNow,
      session_watch_sec: Math.round(sessionWatchSec), resolved: false,
    });
  }
  await setProfile(p);
  await touchActivity(userId); // playback counts as a heartbeat
  return {
    lpBalance: p.lpBalance,
    lpEarnedSession: p.lpEarnedSession,
    creditedNow,
    alreadyWatched,
    sessionWatchSec: Math.round(sessionWatchSec),
    capReached: p.lpEarnedSession >= config.maxLpPerSession,
  };
}

// ---- offers ----------------------------------------------------------------
export async function listOffers(): Promise<Offer[]> {
  let offers = await r().get<Offer[]>(kOffers());
  if (!offers) {
    const { data } = await db()
      .from("offers").select("*").eq("active", true)
      .gt("valid_until", new Date().toISOString().slice(0, 10))
      .order("created_at");
    offers = (data ?? []).map(mapOffer);
    await r().set(kOffers(), offers, { ex: 60 });
    // Seed atomic stock counters if missing.
    for (const o of offers) {
      if ((await r().get(kStock(o.id))) === null) await r().set(kStock(o.id), o.stock);
    }
  }
  return offers.sort((a, b) => (a.partner === b.partner ? 0 : a.partner === "gvb" ? -1 : 1));
}

// ---- redemption: optimistic deduct -> partner -> commit/rollback ----------
export async function redeem(
  userId: string,
  offerId: string,
  forceFail = false,
): Promise<RedeemResult> {
  const p = await getProfile(userId);
  if (!p) return { ok: false, reason: "partner_failed", message: "Session expired.", lpBalance: 0 };
  if (p.mode === "read_only") return { ok: false, reason: "read_only", message: "Read-only mode — redeeming is disabled.", lpBalance: p.lpBalance };

  const sb = db();
  const { data: offer } = await sb.from("offers").select("*").eq("offer_id", offerId).single();

  // 1 — expiry
  if (!offer || !offer.active || new Date(offer.valid_until) <= new Date()) {
    return { ok: false, reason: "expired", message: "That offer is no longer available.", lpBalance: p.lpBalance };
  }
  // 2 — balance
  if (p.lpBalance < offer.lp_cost) {
    return { ok: false, reason: "insufficient", message: "Not enough LP for that offer yet.", lpBalance: p.lpBalance };
  }
  // 3 — stock (atomic DECR; INCR back if oversold)
  if ((await r().get(kStock(offerId))) === null) await r().set(kStock(offerId), offer.stock_count);
  const left = await r().decr(kStock(offerId));
  if (left < 0) {
    await r().incr(kStock(offerId));
    return { ok: false, reason: "sold_out", message: "Sorry, that offer just sold out.", lpBalance: p.lpBalance };
  }

  // 4 — optimistic deduction + pending record
  p.lpBalance -= offer.lp_cost;
  await setProfile(p);
  await r().set(kPending(userId), { offerId, lpDeducted: offer.lp_cost, at: nowIso() }, { ex: 1800 });

  // 5 — partner call (mocked ~500ms)
  await new Promise((res) => setTimeout(res, 500));
  const failed = forceFail || Math.random() < 0.04;

  if (failed) {
    // rollback: restore balance + stock, write failed audit row
    p.lpBalance += offer.lp_cost;
    await setProfile(p);
    await r().incr(kStock(offerId));
    await r().del(kPending(userId));
    await sb.from("lp_transactions").insert({
      user_id: userId, type: "redeem", lp_delta: 0, lp_balance_after: p.lpBalance,
      label: undefined, source_type: "offer", source_id: offerId, status: "failed",
      reason: `Redeem failed: ${offer.partner_label} ${offer.title}`, partner_id: offer.partner_id,
    });
    return { ok: false, reason: "partner_failed", message: "The partner didn't confirm — your LP has been restored.", lpBalance: p.lpBalance };
  }

  // 6 — commit to Postgres (financial event, immediate)
  await sb.from("profiles").update({ lp_balance: p.lpBalance }).eq("id", userId);
  await sb.from("lp_transactions").insert({
    user_id: userId, type: "redeem", lp_delta: -offer.lp_cost, lp_balance_after: p.lpBalance,
    source_type: "offer", source_id: offerId, status: "success", partner_id: offer.partner_id,
    reason: `${offer.partner_label} — ${offer.title}`,
  });
  await sb.from("offers").update({
    stock_count: left, redeemed_count: offer.redeemed_count + 1, last_redeemed_at: nowIso(),
  }).eq("offer_id", offerId);
  await r().del(kPending(userId));
  await r().del(kOffers()); // invalidate offers cache
  return { ok: true, lpBalance: p.lpBalance, label: `${offer.partner_label} — ${offer.title}`, offerId };
}

// ---- two-phase redemption (shoppable partners) ----------------------------
// Some offers (Amazon.nl, jhoop, …) hand the rider a store credit they spend in
// a mock storefront. We deduct the LP up front (hold), then COMMIT it on a
// successful purchase or REFUND it if they leave without buying / payment fails.
// The hold lives in kPending; flushSession refunds any uncommitted hold so a
// closed tab never loses LP.
type Hold = {
  offerId: string;
  lpDeducted: number;
  stockLeft: number;
  partnerLabel: string;
  title: string;
};

export async function holdRedemption(userId: string, offerId: string): Promise<RedeemResult> {
  const p = await getProfile(userId);
  if (!p) return { ok: false, reason: "partner_failed", message: "Session expired.", lpBalance: 0 };
  if (p.mode === "read_only") return { ok: false, reason: "read_only", message: "Read-only mode — redeeming is disabled.", lpBalance: p.lpBalance };

  // Drop any stale hold before opening a new one (refund restores its LP/stock).
  await refundRedemption(userId, "Switched offer");

  const sb = db();
  const { data: offer } = await sb.from("offers").select("*").eq("offer_id", offerId).single();
  if (!offer || !offer.active || new Date(offer.valid_until) <= new Date()) {
    return { ok: false, reason: "expired", message: "That offer is no longer available.", lpBalance: p.lpBalance };
  }
  // Re-read the profile: refundRedemption may have restored LP into it.
  const fresh = (await getProfile(userId))!;
  if (fresh.lpBalance < offer.lp_cost) {
    return { ok: false, reason: "insufficient", message: "Not enough LP for that offer yet.", lpBalance: fresh.lpBalance };
  }
  // Reserve stock (atomic DECR; restore if oversold).
  if ((await r().get(kStock(offerId))) === null) await r().set(kStock(offerId), offer.stock_count);
  const left = await r().decr(kStock(offerId));
  if (left < 0) {
    await r().incr(kStock(offerId));
    return { ok: false, reason: "sold_out", message: "Sorry, that offer just sold out.", lpBalance: fresh.lpBalance };
  }
  // Deduct (held — committed to Postgres only on a successful purchase).
  fresh.lpBalance -= offer.lp_cost;
  await setProfile(fresh);
  const hold: Hold = {
    offerId, lpDeducted: offer.lp_cost, stockLeft: left,
    partnerLabel: offer.partner_label, title: offer.title,
  };
  await r().set(kPending(userId), hold, { ex: 3600 });
  return { ok: true, lpBalance: fresh.lpBalance, label: `${offer.partner_label} — ${offer.title}`, offerId };
}

export async function commitRedemption(userId: string): Promise<RedeemResult> {
  const p = await getProfile(userId);
  const hold = p ? await r().get<Hold>(kPending(userId)) : null;
  if (!p || !hold) {
    return { ok: false, reason: "partner_failed", message: "No active order to confirm.", lpBalance: p?.lpBalance ?? 0 };
  }
  const sb = db();
  // Balance was already deducted in cache at hold time — persist + audit it now.
  await sb.from("profiles").update({ lp_balance: p.lpBalance }).eq("id", userId);
  await sb.from("lp_transactions").insert({
    user_id: userId, type: "redeem", lp_delta: -hold.lpDeducted, lp_balance_after: p.lpBalance,
    source_type: "offer", source_id: hold.offerId, status: "success",
    reason: `${hold.partnerLabel} — ${hold.title}`,
  });
  const { data: offer } = await sb.from("offers").select("redeemed_count").eq("offer_id", hold.offerId).single();
  await sb.from("offers").update({
    stock_count: hold.stockLeft, redeemed_count: (offer?.redeemed_count ?? 0) + 1, last_redeemed_at: nowIso(),
  }).eq("offer_id", hold.offerId);
  await r().del(kPending(userId));
  await r().del(kOffers());
  return { ok: true, lpBalance: p.lpBalance, label: `${hold.partnerLabel} — ${hold.title}`, offerId: hold.offerId };
}

export async function refundRedemption(userId: string, reason = "Order not completed"): Promise<RedeemResult> {
  const p = await getProfile(userId);
  const hold = p ? await r().get<Hold>(kPending(userId)) : null;
  if (!p || !hold) return { ok: true, lpBalance: p?.lpBalance ?? 0, label: "", offerId: "" };
  // Restore LP + reserved stock, audit the refund.
  p.lpBalance += hold.lpDeducted;
  await setProfile(p);
  await r().incr(kStock(hold.offerId));
  const sb = db();
  await sb.from("profiles").update({ lp_balance: p.lpBalance }).eq("id", userId);
  await sb.from("lp_transactions").insert({
    user_id: userId, type: "refund", lp_delta: hold.lpDeducted, lp_balance_after: p.lpBalance,
    source_type: "offer", source_id: hold.offerId, status: "success",
    reason: `Refund — ${hold.partnerLabel} ${hold.title}`,
  });
  await r().del(kPending(userId));
  await r().del(kOffers());
  return { ok: true, lpBalance: p.lpBalance, label: `Refunded ${hold.lpDeducted} LP`, offerId: hold.offerId };
}

// ---- wallet ----------------------------------------------------------------
export async function getWallet(userId: string) {
  const p = await getProfile(userId);
  const sb = db();
  const { data: prof } = await sb.from("profiles").select("lp_expires_at,lp_balance").eq("id", userId).single();
  const { data: txnRows } = await sb
    .from("lp_transactions").select("*").eq("user_id", userId)
    .order("created_at", { ascending: false }).limit(20);

  const committed: Transaction[] = (txnRows ?? []).map((t) => ({
    id: t.txn_id, type: t.type, lpDelta: t.lp_delta, balanceAfter: t.lp_balance_after,
    label: t.reason ?? labelFor(t), sourceType: t.source_type, sourceId: t.source_id,
    status: t.status, at: t.created_at,
  }));
  // Include this session's not-yet-flushed earns.
  const pending: Transaction[] = (p?.sessionEarns ?? []).map((e) => ({
    id: e.videoId, type: "earn", lpDelta: e.lp, balanceAfter: p!.lpBalance, label: e.label,
    sourceType: "video", sourceId: e.videoId, status: "success", at: nowIso(),
  }));
  return {
    lpBalance: p?.lpBalance ?? prof?.lp_balance ?? 0,
    lpExpiresAt: prof?.lp_expires_at ?? nowIso(),
    txns: [...pending, ...committed].slice(0, 20),
  };
}
/* eslint-disable @typescript-eslint/no-explicit-any */
function labelFor(t: any): string {
  if (t.type === "redeem") return "Offer redeemed";
  if (t.type === "earn") return "Video watched";
  return t.type;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- redeemed rewards (this user's successful redemptions) ------------------
export async function getRedeemedOffers(userId: string): Promise<RedeemedOffer[]> {
  const sb = db();
  const { data: txns } = await sb
    .from("lp_transactions")
    .select("txn_id, source_id, lp_delta, reason, created_at")
    .eq("user_id", userId)
    .eq("type", "redeem")
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(50);
  if (!txns?.length) return [];

  // Join offer details (offers persist even once inactive); the txn reason is a
  // "Partner — Title" fallback for offers that may have been removed.
  const offerIds = [...new Set(txns.map((t) => t.source_id).filter(Boolean))];
  const { data: offerRows } = offerIds.length
    ? await sb.from("offers").select("offer_id, title, partner_label").in("offer_id", offerIds)
    : { data: [] };
  const byId = new Map((offerRows ?? []).map((o) => [o.offer_id, o]));

  return txns.map((t) => {
    const o = byId.get(t.source_id);
    const parts = typeof t.reason === "string" && t.reason.includes("—") ? t.reason.split("—") : null;
    return {
      id: t.txn_id,
      offerId: t.source_id,
      partnerLabel: o?.partner_label ?? parts?.[0]?.trim() ?? "Reward",
      title: o?.title ?? parts?.[1]?.trim() ?? "Redeemed offer",
      lpCost: Math.abs(t.lp_delta),
      at: t.created_at,
    };
  });
}

// ---- session flush ---------------------------------------------------------
// Persist the cached session to Postgres, then free the cache + device lock +
// activity marker. Shared by an explicit sign-out/leave and by the idle sweep.
// Idempotent: safe to call twice (the second call finds no cache and just clears
// any leftover lock/marker).
async function flushSession(userId: string, reason: "end" | "idle"): Promise<{ flushed: boolean }> {
  // Refund any uncommitted shop hold first, so a rider who closed the tab mid-
  // checkout gets their LP back (and we flush the restored balance below).
  await refundRedemption(userId, reason === "idle" ? "Session timed out" : "Signed out");
  const p = await getProfile(userId);
  if (!p) {
    await r().del(kLock(userId));
    await r().zrem(kActive(), userId);
    return { flushed: false };
  }
  const sb = db();

  const { data: txnRows } = await sb
    .from("lp_transactions").select("*").eq("user_id", userId)
    .order("created_at", { ascending: false }).limit(20);
  const txnHistory = (txnRows ?? []).slice(0, 20);

  await sb.from("profiles").update({
    lp_balance: p.lpBalance,
    watch_history: p.watchHistory,
    category_prefs: p.categoryPrefs,
    is_new_user: false,
    session_count: undefined, // incremented via rpc not available; left as-is
    last_seen_at: nowIso(),
    lp_expires_at: new Date(Date.now() + config.lpExpiryMonths * 30 * 86400000).toISOString(),
    txn_history: txnHistory,
  }).eq("id", userId);

  for (const earn of p.sessionEarns) {
    await sb.from("lp_transactions").insert({
      user_id: userId, type: "earn", lp_delta: earn.lp, lp_balance_after: p.lpBalance,
      source_type: "video", source_id: earn.videoId, status: "success",
    });
  }
  await sb.from("pending_sessions").update({ resolved: true }).eq("user_id", userId).eq("resolved", false);

  await r().del(kProfile(userId));
  await r().del(kLock(userId));
  await r().zrem(kActive(), userId);
  if (reason === "idle") console.log(`[idle-sweep] force-flushed session for ${userId}`);
  return { flushed: true };
}

// Explicit leave/sign-out. Skips the flush if the lock has since moved to another
// device (a takeover) so a stale tab can't wipe the live session.
export async function endSession(userId: string, deviceId?: string): Promise<{ flushed: boolean }> {
  if (deviceId) {
    const holder = await r().get<string>(kLock(userId));
    if (holder && holder !== deviceId) return { flushed: false };
  }
  return flushSession(userId, "end");
}

// ---- idle sweep ------------------------------------------------------------
// The active half of the "no heartbeat for N min → trigger" design: flush every
// session whose last heartbeat is older than the idle window, persisting its LP
// to Postgres and freeing the device lock. Driven by the in-process sweeper
// (instrumentation.ts) and/or an external cron hitting /api/cron/sweep.
export async function sweepIdleSessions(): Promise<{ swept: number }> {
  const cutoff = Date.now() - IDLE_MS;
  const stale = (await r().zrange<string[]>(kActive(), 0, cutoff, { byScore: true })) ?? [];
  for (const userId of stale) await flushSession(userId, "idle");
  return { swept: stale.length };
}
