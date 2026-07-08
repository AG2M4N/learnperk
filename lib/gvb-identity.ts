"use client";

// Per-device GVB identities for the mock SSO. A real GVB app would carry the
// rider's identity from their GVB login; here we persist it in localStorage so
// the same browser is recognised as the same rider after signing out, while
// still letting you switch to (or add) other riders to demo multiple accounts.
//
// Exposed as an external store (useSyncExternalStore) so the GVB host and the
// consent screen stay in sync without effect-driven setState.
import { useSyncExternalStore } from "react";

export type GvbAccount = { id: string; name: string };
type Store = { active: string | null; accounts: GvbAccount[] };

const KEY = "gvb_accounts";
const NAME_POOL = [
  "Sem de Vries",
  "Anna de Jong",
  "Daan Bakker",
  "Julia Visser",
  "Lucas Smit",
  "Noa Mulder",
  "Tess Jansen",
  "Bram Kok",
];

const EMPTY: Store = { active: null, accounts: [] };
let cache: Store | null = null;
const listeners = new Set<() => void>();

function readRaw(): Store {
  if (typeof window === "undefined") return EMPTY;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (s && Array.isArray(s.accounts)) return s as Store;
  } catch {
    /* ignore corrupt/empty */
  }
  return EMPTY;
}

// getSnapshot must return a stable reference between commits.
function snapshot(): Store {
  if (!cache) cache = readRaw();
  return cache;
}

function commit(next: Store) {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(next));
  cache = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// A GVB-style klantnummer (7 digits).
function mintId(): string {
  return String(Math.floor(1_000_000 + Math.random() * 9_000_000));
}

// Seeds a default identity the first time on a device; returns the active one.
export function ensureDefault(): GvbAccount {
  const s = snapshot();
  let active = s.accounts.find((a) => a.id === s.active);
  if (!active) {
    active = s.accounts[0] ?? {
      id: mintId(),
      name: NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)],
    };
    const accounts = s.accounts.some((a) => a.id === active!.id)
      ? s.accounts
      : [...s.accounts, active];
    commit({ active: active.id, accounts });
  }
  return active;
}

export function setActive(id: string) {
  const s = snapshot();
  if (s.accounts.some((a) => a.id === id)) commit({ ...s, active: id });
}

// Adds a new rider on this device and makes them active.
export function addAccount(name: string): GvbAccount {
  const s = snapshot();
  const acct: GvbAccount = { id: mintId(), name: name.trim() || "GVB Rider" };
  commit({ active: acct.id, accounts: [...s.accounts, acct] });
  return acct;
}

export function useGvbStore(): Store {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function activeAccount(s: Store): GvbAccount | null {
  return s.accounts.find((a) => a.id === s.active) ?? null;
}

export function last4(id: string): string {
  return id.slice(-4).padStart(4, "0");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
