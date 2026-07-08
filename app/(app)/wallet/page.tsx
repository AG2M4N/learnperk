"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { CoinIcon } from "@/components/icons";
import type { Transaction } from "@/lib/types";

export default function WalletPage() {
  const [data, setData] = useState<{
    lpBalance: number;
    lpExpiresAt: string;
    txns: Transaction[];
  } | null>(null);

  useEffect(() => {
    api.getWallet().then((r) => typeof r.lpBalance === "number" && setData(r));
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <header className="z-20 shrink-0 bg-black/85 px-4 py-4 backdrop-blur-xl">
        <h1 className="text-lg font-semibold">Your wallet</h1>
      </header>

      <main className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 no-scrollbar">
        {/* Balance card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 p-5 text-black">
          <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/20" />
          <p className="text-sm font-medium text-black/70">LP balance</p>
          <p className="mt-1 flex items-center gap-2 text-4xl font-bold">
            <CoinIcon className="h-8 w-8 text-black" />
            {data?.lpBalance ?? 0}
          </p>
          {data && (
            <p className="mt-3 text-xs font-medium text-black/60">
              Expires {new Date(data.lpExpiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-white/80">Recent activity</h2>
          {data === null ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-2xl bg-neutral-900 shimmer" />
              ))}
            </div>
          ) : data.txns.length === 0 ? (
            <p className="py-8 text-center text-sm text-white/40">No activity yet — watch a video to earn your first LP.</p>
          ) : (
            <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/5">
              {data.txns.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    t.status === "failed" ? "bg-white/5 text-white/30" : t.lpDelta >= 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-lp/15 text-lp"
                  }`}>
                    {t.lpDelta >= 0 ? "↑" : "↓"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.label}</p>
                    <p className="text-xs text-white/40">
                      {new Date(t.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      {t.status === "failed" && " · failed"}
                    </p>
                  </div>
                  <span className={`shrink-0 text-sm font-semibold ${
                    t.status === "failed" ? "text-white/20 line-through" : t.lpDelta >= 0 ? "text-emerald-400" : "text-white/80"
                  }`}>
                    {t.lpDelta >= 0 ? `+${t.lpDelta}` : t.lpDelta} LP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
