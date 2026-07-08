// Browser-side API client. Auth rides on Supabase cookies (sent automatically),
// so there's no token to manage here. Every session call carries the per-tab
// device id so the server can enforce a single active session.
import { deviceId } from "./device";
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

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  return res.json() as Promise<T>;
}

export const api = {
  me: () => call<{ session: SessionView | null }>("/api/session/me"),

  startSession: (body?: { ticket?: string; locked?: boolean; takeover?: boolean }) =>
    call<SessionStartResult>("/api/session/start", {
      method: "POST",
      body: JSON.stringify({ ...(body ?? {}), deviceId: deviceId() }),
    }),

  heartbeat: () =>
    call<{ ok: boolean; evicted?: boolean; lpBalance?: number; lpEarnedSession?: number }>(
      "/api/heartbeat",
      { method: "POST", body: JSON.stringify({ deviceId: deviceId() }) },
    ),

  endSession: () =>
    call<{ flushed: boolean }>("/api/session/end", {
      method: "POST",
      body: JSON.stringify({ deviceId: deviceId() }),
    }),

  getVideos: (category?: string) =>
    call<{
      videos: Video[];
      categories: string[];
      watched: string[];
      prefs: string[];
      error?: string;
    }>(`/api/videos${category ? `?category=${encodeURIComponent(category)}` : ""}`),

  getVideo: (videoId: string) =>
    call<{ video?: Video; error?: string }>(`/api/videos/${videoId}`),

  watch: (videoId: string, progressSec: number, durationSec = 0, rate = 1) =>
    call<WatchResult & { error?: string }>("/api/watch", {
      method: "POST",
      body: JSON.stringify({ videoId, progressSec, durationSec, rate }),
    }),

  getOffers: () => call<{ offers: Offer[]; error?: string }>("/api/offers"),

  getRedeemed: () =>
    call<{ redeemed: RedeemedOffer[]; error?: string }>("/api/offers/redeemed"),

  redeem: (offerId: string, forceFail = false) =>
    call<RedeemResult>("/api/offers/redeem", {
      method: "POST",
      body: JSON.stringify({ offerId, forceFail }),
    }),

  // Two-phase redemption for shoppable partners (Amazon.nl, jhoop).
  hold: (offerId: string) =>
    call<RedeemResult>("/api/offers/hold", {
      method: "POST",
      body: JSON.stringify({ offerId }),
    }),

  commit: () => call<RedeemResult>("/api/offers/commit", { method: "POST" }),

  // keepalive lets the refund land even when the tab is closing / navigating away.
  refund: (reason?: string) =>
    call<RedeemResult>("/api/offers/refund", {
      method: "POST",
      body: JSON.stringify({ reason }),
      keepalive: true,
    }),

  getWallet: () =>
    call<{
      lpBalance: number;
      lpExpiresAt: string;
      txns: Transaction[];
    }>("/api/wallet"),
};
