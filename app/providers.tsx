"use client";

// Holds the live session (a projection of the server's Redis profile) so the
// balance shown on every screen comes from one source. Also broadcasts a
// "credit" signal so the persistent wallet badge can animate when LP lands.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { SessionView } from "@/lib/types";

interface CreditSignal {
  amount: number;
  nonce: number;
}

interface SessionContextValue {
  session: SessionView | null;
  setSession: (s: SessionView | null) => void;
  setBalance: (lpBalance: number, lpEarnedSession?: number) => void;
  // Update the balance AND fire the fly-to-wallet animation.
  creditPoints: (lpBalance: number, lpEarnedSession: number, amount: number) => void;
  pendingCredit: CreditSignal | null;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within <Providers>");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionView | null>(null);
  const [pendingCredit, setPendingCredit] = useState<CreditSignal | null>(null);

  // Heartbeat: while a session is live, ping the server so it knows the rider is
  // still here (refreshing the lock + cache TTLs). If the single-session lock has
  // moved to another device, or the session was force-flushed for inactivity, the
  // server replies { evicted: true } and we drop back to the GVB host. We check
  // immediately on mount, on a short interval, and whenever this device regains
  // focus — so a device displaced by a sign-in elsewhere is signed out promptly,
  // not up to a minute later.
  const userId = session?.userId ?? null;
  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    const ping = async () => {
      const r = await api.heartbeat().catch(() => null);
      if (stopped || !r) return;
      if (r.evicted) {
        stopped = true;
        window.location.href = "/gvb?signedout=other-device";
      }
    };
    ping(); // immediate ownership check
    const id = setInterval(ping, 15_000);
    const onVisible = () => document.visibilityState === "visible" && ping();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", ping);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", ping);
    };
  }, [userId]);

  const value: SessionContextValue = {
    session,
    setSession,
    setBalance: (lpBalance, lpEarnedSession) =>
      setSession((prev) =>
        prev
          ? { ...prev, lpBalance, lpEarnedSession: lpEarnedSession ?? prev.lpEarnedSession }
          : prev,
      ),
    creditPoints: (lpBalance, lpEarnedSession, amount) => {
      setSession((prev) => (prev ? { ...prev, lpBalance, lpEarnedSession } : prev));
      setPendingCredit({ amount, nonce: Date.now() });
    },
    pendingCredit,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
