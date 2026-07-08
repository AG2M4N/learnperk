"use client";

// Authenticated app shell. Ensures a session exists (Redis profile + lock) the
// first time the user enters, then renders the screen + bottom nav.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useSession } from "@/app/providers";
import { BottomNav } from "@/components/BottomNav";
import { Brand } from "@/components/Brand";
import { LpBadge } from "@/components/LpBadge";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { session, setSession } = useSession();
  const [ready, setReady] = useState(false);
  const booted = useRef(false);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      const me = await api.me();
      if (me.session) {
        // A session exists in the cache — but confirm THIS device still owns the
        // single-session lock before adopting it. If the lock has moved to another
        // device, drop back to the GVB host instead of silently sharing it.
        const hb = await api.heartbeat().catch(() => null);
        if (hb?.evicted) {
          window.location.href = "/gvb?signedout=other-device";
          return;
        }
        setSession(me.session);
      } else {
        const started = await api.startSession();
        if (started.ok) setSession(started.session);
        // No session and the lock is held elsewhere → take over from the GVB host.
        else {
          window.location.href = "/gvb";
          return;
        }
      }
      setReady(true);
    })();
  }, [setSession]);

  if (!ready && !session) {
    return (
      <div className="grid h-dvh place-items-center sm:h-full">
        <div className="animate-pop">
          <Brand size="lg" />
        </div>
      </div>
    );
  }

  // Fixed-height phone column: the page fills the space above the nav and scrolls
  // internally, so the bottom nav stays a footer (never pinned to grown content
  // or pushed off-screen). sm:h-full lets it fill the desktop phone-card shell.
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden sm:h-full">
      {children}
      <LpBadge />
      <BottomNav />
    </div>
  );
}
