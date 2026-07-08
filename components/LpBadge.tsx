"use client";

// Always-on wallet balance, pinned top-right across the whole app. When LP is
// credited, a "+N" chip flies up into it and the badge bumps.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "@/app/providers";
import { CoinIcon } from "./icons";

export function LpBadge() {
  const { session, pendingCredit } = useSession();
  const pathname = usePathname();
  // Feed is full-screen with no header, so the badge sits top-left there; the
  // other screens have a left-aligned title, so it stays top-right.
  const onFeed = pathname === "/feed";
  const [fly, setFly] = useState<{ amount: number; nonce: number } | null>(null);

  useEffect(() => {
    if (!pendingCredit) return;
    setFly(pendingCredit);
    const t = setTimeout(() => setFly(null), 1900); // cover the 1.8s float
    return () => clearTimeout(t);
  }, [pendingCredit]);

  if (!session) return null;

  return (
    <div className={`pointer-events-none absolute top-3 z-50 ${onFeed ? "left-2" : "right-2"}`}>
      <div className="relative">
        <div
          key={fly?.nonce ?? "static"}
          className={`inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white ring-1 ring-white/15 backdrop-blur-md ${
            fly ? "animate-bump" : ""
          }`}
        >
          <CoinIcon className="h-4 w-4 text-lp" />
          <span className="tabular-nums">{session.lpBalance}</span>
          <span className="text-lp/80">LP</span>
        </div>

        {/* "+N" rises up and into the pill, centred on it */}
        {fly && (
          <span
            key={`chip-${fly.nonce}`}
            className="animate-credit absolute inset-x-0 -bottom-1 text-center text-base font-extrabold text-lp drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
          >
            +{fly.amount}
          </span>
        )}
      </div>
    </div>
  );
}
