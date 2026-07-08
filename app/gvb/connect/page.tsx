"use client";

// One-time GVB → LearnPerk sign-on (the OAuth-style consent). Shown the first
// time a rider taps "Learn & earn"; after authorizing, the Supabase session
// persists and the GVB host opens LearnPerk straight away. The rider is the
// per-device GVB identity, with a chooser to switch to / add another account.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/app/providers";
import { api } from "@/lib/client";
import { Brand } from "@/components/Brand";
import { CheckIcon } from "@/components/icons";
import {
  activeAccount,
  addAccount,
  ensureDefault,
  initials,
  last4,
  setActive,
  useGvbStore,
} from "@/lib/gvb-identity";

const SCOPES = [
  "Confirm you have an active GVB journey",
  "Create your LearnPerk wallet",
  "Sync the perks you redeem back to GVB",
];

export default function GvbConnect() {
  const router = useRouter();
  const { setSession } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const store = useGvbStore();
  const active = activeAccount(store);
  const accounts = store.accounts;
  const [chooser, setChooser] = useState(false);
  const [newName, setNewName] = useState("");

  // Seed a default rider on first visit (updates the external store → re-render).
  useEffect(() => {
    ensureDefault();
  }, []);

  function choose(id: string) {
    setActive(id);
    setChooser(false);
  }
  function add() {
    if (!newName.trim()) return;
    addAccount(newName);
    setNewName("");
    setChooser(false);
  }

  async function authorize() {
    if (!active) return;
    setLoading(true);
    setError(null);
    // 1 — federated sign-on: maps this GVB rider to their Supabase wallet + cookie.
    const sso = await fetch("/api/gvb/sso", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: active.id, name: active.name }),
    }).then((r) => r.json());
    if (!sso?.ok) {
      setError(sso?.message ?? "Sign-on failed. Please try again.");
      setLoading(false);
      return;
    }
    // 2 — open the LearnPerk session, carrying the GVB ticket state through.
    const ticket = new URLSearchParams(window.location.search).get("ticket") ?? "active";
    const r = await api.startSession({ ticket });
    if (r.ok) {
      setSession(r.session);
      // Hard navigation: the auth cookie was just set, and a full document
      // request guarantees the proxy sees it (a soft nav can race the cookie on
      // the first-ever sign-on, bouncing to /login).
      window.location.assign("/start");
    } else {
      setError(r.message);
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-7">
      {/* GVB ↔ LearnPerk handshake */}
      <div className="mb-8 flex items-center justify-center gap-4">
        <span className="grid h-12 w-16 place-items-center rounded-lg text-white" style={{ background: "linear-gradient(180deg,#13315f,#2a63ab)" }}>
          <svg width="30" height="20" viewBox="0 0 56 32" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11 C 12 6, 19 7, 26 4 S 44 1, 53 3" />
            <path d="M3 19 C 12 14, 19 15, 26 12 S 44 9, 53 11" />
            <path d="M3 27 C 12 22, 19 23, 26 20 S 44 17, 53 19" />
          </svg>
        </span>
        <div className="flex items-center gap-1 text-white/30">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
        </div>
        <span className="grid h-12 w-12 place-items-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-2xl text-black shadow-lg shadow-orange-500/20">
          ⚡
        </span>
      </div>

      <h1 className="text-center text-2xl font-semibold tracking-tight">Connect your GVB account</h1>
      <p className="mt-2 text-center text-[15px] text-white/50">
        Use your GVB journey to start earning <span className="text-white">LP</span> on LearnPerk.
      </p>

      {/* active account + chooser */}
      <div className="mt-7 overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
        <div className="flex items-center gap-3 p-4">
          <Avatar name={active?.name ?? ""} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{active?.name ?? "…"}</p>
            <p className="text-xs text-white/40">
              {active ? `GVB klantnummer · ····${last4(active.id)}` : "Loading account…"}
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-400">Verified</span>
        </div>

        <button
          onClick={() => setChooser((c) => !c)}
          className="flex w-full items-center justify-between border-t border-white/10 px-4 py-3 text-[13px] text-white/55"
        >
          <span>Not you? Switch GVB account</span>
          <span className={`transition ${chooser ? "rotate-180" : ""}`}>⌄</span>
        </button>

        {chooser && (
          <div className="border-t border-white/10 p-3 animate-rise">
            <div className="space-y-1">
              {accounts.map((a) => (
                <button
                  key={a.id}
                  onClick={() => choose(a.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                    a.id === active?.id ? "bg-white/[0.06]" : "hover:bg-white/[0.04]"
                  }`}
                >
                  <Avatar name={a.name} sm />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{a.name}</span>
                    <span className="block text-[11px] text-white/40">····{last4(a.id)}</span>
                  </span>
                  {a.id === active?.id && <CheckIcon className="h-4 w-4 text-emerald-400" />}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2 border-t border-white/10 pt-3">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
                placeholder="Add another rider (name)"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-lp/60"
              />
              <button
                onClick={add}
                disabled={!newName.trim()}
                className="rounded-xl bg-white/10 px-4 text-[14px] font-semibold text-white disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        )}
      </div>

      {/* scopes */}
      <div className="mt-4 space-y-3 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
        <p className="text-xs font-medium text-white/40">LearnPerk will be able to:</p>
        {SCOPES.map((s) => (
          <div key={s} className="flex items-start gap-2.5 text-[14px] text-white/80">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckIcon className="h-3.5 w-3.5" />
            </span>
            {s}
          </div>
        ))}
      </div>

      {error && <p className="mt-4 text-center text-sm text-red-400">{error}</p>}

      <button
        onClick={authorize}
        disabled={loading || !active}
        className="mt-6 w-full rounded-2xl bg-lp py-4 text-[15px] font-semibold text-black transition active:scale-[0.99] disabled:opacity-60"
      >
        {loading ? "Authorizing…" : active ? `Continue as ${active.name.split(" ")[0]}` : "Authorize"}
      </button>
      <button
        onClick={() => router.back()}
        disabled={loading}
        className="mt-2 w-full rounded-2xl py-3.5 text-[15px] font-medium text-white/50 disabled:opacity-60"
      >
        Not now
      </button>

      <div className="mt-5 flex items-center justify-center gap-2 text-center text-[11px] text-white/30">
        <Brand size="md" />
      </div>
      <p className="mt-2 text-center text-[11px] text-white/30">
        One-time setup · you can disconnect anytime in Profile
      </p>
    </div>
  );
}

function Avatar({ name, sm }: { name: string; sm?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-neutral-700 font-bold text-white ${
        sm ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm"
      }`}
    >
      {initials(name) || "?"}
    </span>
  );
}
