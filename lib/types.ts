// Shared contracts. Mirrors the architecture doc's data model (users, videos,
// offers, lp_transactions) plus the session-cache shape.

export type SessionMode = "full" | "read_only";
export type GateFailure = "ticket_missing" | "locked_other_device";

export interface Video {
  id: string;
  title: string;
  category: string;
  durationSec: number;
  lpReward: number;
  // "youtube" → `url` is a YouTube video id (IFrame player).
  // "file"    → `url` is a signed Supabase Storage URL (HTML5 <video>).
  source: "youtube" | "file";
  url: string;
  poster: string; // thumbnail image (YouTube still, or a captured frame)
  active: boolean;
}

export interface Offer {
  id: string;
  partner: "gvb" | "general";
  partnerId: string; // raw partner key (e.g. "amazon", "jhoop") — drives shop routing
  partnerLabel: string;
  title: string;
  lpCost: number;
  category: string;
  validUntil: string; // ISO
  stock: number;
  redeemedCount: number;
  active: boolean;
}

// A reward the current user has successfully redeemed (a voucher in their wallet).
export interface RedeemedOffer {
  id: string; // transaction id
  offerId: string;
  partnerLabel: string;
  title: string;
  lpCost: number;
  at: string; // ISO
}

export type TxnType = "earn" | "redeem" | "refund";

export interface Transaction {
  id: string;
  type: TxnType;
  lpDelta: number; // signed
  balanceAfter: number;
  label: string;
  sourceType: "video" | "offer";
  sourceId: string;
  status: "success" | "failed";
  at: string; // ISO
}

// The durable user record (PostgreSQL `users`).
export interface UserRecord {
  userId: string;
  name: string;
  lpBalance: number;
  categoryPrefs: string[];
  isNewUser: boolean;
  watchHistory: string[];
  txnHistory: Transaction[]; // last 20
  sessionCount: number;
  lpExpiresAt: string;
}

// What the client sees of the live session (a projection of the Redis profile).
export interface SessionView {
  token: string;
  mode: SessionMode;
  userId: string;
  name: string;
  lpBalance: number;
  lpEarnedSession: number;
  isNewUser: boolean;
  categoryPrefs: string[];
  lpExpiresAt: string;
}

export type SessionStartResult =
  | { ok: true; session: SessionView }
  // canTakeover: another device holds the lock, but the rider may displace it.
  | { ok: false; reason: GateFailure; message: string; canTakeover?: boolean };

export interface WatchResult {
  lpBalance: number;
  lpEarnedSession: number;
  creditedNow: number; // LP credited by this event (0 if none)
  alreadyWatched: boolean;
  sessionWatchSec: number;
  capReached: boolean;
}

export type RedeemResult =
  | { ok: true; lpBalance: number; label: string; offerId: string }
  | {
      ok: false;
      reason: "read_only" | "sold_out" | "insufficient" | "expired" | "partner_failed";
      message: string;
      lpBalance: number; // post-rollback (restored) balance
    };
