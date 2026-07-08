"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useSession } from "@/app/providers";
import { CheckIcon, CoinIcon, FilterIcon, GiftIcon } from "@/components/icons";
import { shopFor, type ShopPartner } from "@/lib/shop";
import type { Offer, RedeemedOffer, RedeemResult } from "@/lib/types";

type Modal =
  | { phase: "confirm" }
  | { phase: "working" }
  | { phase: "done"; result: RedeemResult };

export default function OffersPage() {
  const router = useRouter();
  const { session, setBalance } = useSession();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [redeemed, setRedeemed] = useState<RedeemedOffer[]>([]);
  const [filter, setFilter] = useState("Recommended");
  const [selected, setSelected] = useState<Offer | null>(null);
  const [modal, setModal] = useState<Modal>({ phase: "confirm" });
  const [forceFail, setForceFail] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const [payfail, setPayfail] = useState(false);
  const balance = session?.lpBalance ?? 0;
  // Shoppable offers (Amazon.nl, jhoop) redeem into a mock storefront instead of
  // a one-step voucher.
  const shop = selected ? shopFor(selected.partnerId) : null;

  async function refresh() {
    const [o, red] = await Promise.all([api.getOffers(), api.getRedeemed()]);
    if (o.offers) setOffers(o.offers);
    if (red.redeemed) setRedeemed(red.redeemed);
  }
  useEffect(() => {
    refresh();
    const params = new URLSearchParams(window.location.search);
    if (params.get("suggest") === "1") setSuggest(true);
    if (params.get("payfail") === "1") setPayfail(true);
  }, []);

  const filters = ["Recommended", "All", "Travel", "Food", "Lifestyle"];
  const shown = useMemo(() => {
    if (!offers) return [];
    if (filter === "All" || filter === "Recommended") return offers;
    return offers.filter((o) => o.category.toLowerCase() === filter.toLowerCase());
  }, [offers, filter]);

  function open(o: Offer) {
    setSelected(o);
    setModal({ phase: "confirm" });
    setForceFail(false);
  }
  async function confirm() {
    if (!selected) return;
    setModal({ phase: "working" });
    const result = await api.redeem(selected.id, forceFail);
    setBalance(result.lpBalance);
    setModal({ phase: "done", result });
    if (result.ok) refresh();
  }

  // Shoppable offer: hold the LP (deduct now), then drop into the storefront.
  // Refund happens there if they leave / payment fails.
  async function shopRedeem(partner: ShopPartner) {
    if (!selected) return;
    setModal({ phase: "working" });
    const result = await api.hold(selected.id);
    setBalance(result.lpBalance);
    if (result.ok) {
      router.push(`${partner.href}?credit=${partner.creditEur}`);
    } else {
      setModal({ phase: "done", result });
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      {/* Header */}
      <header className="z-20 shrink-0 bg-black/85 px-4 pb-3 pt-4 backdrop-blur-xl">
        <div className="flex items-center justify-between pr-24">
          <h1 className="inline-flex items-center gap-2 text-lg font-semibold">
            <GiftIcon className="h-5 w-5 text-lp" /> Redeem Rewards
          </h1>
        </div>

        <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-sm text-white/70">
            <FilterIcon className="h-4 w-4" /> Filter
          </button>
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                filter === f ? "bg-white text-black" : "bg-white/[0.06] text-white/60"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-3 pb-6 pt-2 no-scrollbar">
        {suggest && balance > 0 && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-lp/15 p-3.5 ring-1 ring-lp/30 animate-rise">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lp/20">
              <CoinIcon className="h-5 w-5 text-lp" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">You&apos;ve got {balance} LP to spend</p>
              <p className="text-xs text-white/60">Treat yourself — redeem it for a reward below.</p>
            </div>
            <button onClick={() => setSuggest(false)} className="shrink-0 px-1 text-white/40" aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}
        {payfail && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-amber-500/15 p-3.5 ring-1 ring-amber-400/30 animate-rise">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-500/20 text-lg">↩</span>
            <p className="flex-1 text-sm font-medium text-amber-200">Payment didn&apos;t go through — your LP has been refunded.</p>
            <button onClick={() => setPayfail(false)} className="shrink-0 px-1 text-white/40" aria-label="Dismiss">✕</button>
          </div>
        )}
        {redeemed.length > 0 && <RedeemedBar items={redeemed} />}
        {offers === null ? (
          <div className="columns-2 gap-3">
            {[28, 40, 32, 44].map((h, i) => (
              <div key={i} className={`mb-3 rounded-2xl bg-neutral-900 shimmer`} style={{ height: h * 4 }} />
            ))}
          </div>
        ) : (
          <div className="columns-2 gap-3 [&>*]:mb-3">
            {shown.map((o, i) => (
              <OfferCard key={o.id} o={o} balance={balance} tall={i % 3 === 1} onClick={() => open(o)} />
            ))}
          </div>
        )}
      </main>

      {selected && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-3" onClick={() => modal.phase !== "working" && setSelected(null)}>
          <div className="w-full max-w-md rounded-3xl bg-neutral-900 p-5 ring-1 ring-white/10 animate-rise" onClick={(e) => e.stopPropagation()}>
            {modal.phase === "done" ? (
              <Result result={modal.result} onClose={() => setSelected(null)} />
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-lp">{selected.partnerLabel}</p>
                <h2 className="mt-0.5 text-lg font-semibold">{selected.title}</h2>
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3 text-sm">
                  <span className="text-white/50">Balance after</span>
                  <span className="font-semibold">
                    {balance} → {balance - selected.lpCost} LP
                  </span>
                </div>

                {modal.phase === "working" ? (
                  <div className="mt-5 flex items-center justify-center gap-3 py-2 text-sm text-white/60">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-lp border-t-transparent" />
                    {shop ? `Opening ${shop.label}…` : `Confirming with ${selected.partnerLabel}…`}
                  </div>
                ) : (
                  <>
                    {shop ? (
                      <p className="mt-4 text-xs text-white/40">
                        Redeeming opens {shop.label} with €{shop.creditEur} credit. Your LP is
                        refunded if you leave without buying or the payment fails.
                      </p>
                    ) : (
                      <label className="mt-4 flex items-center justify-between text-xs text-white/40">
                        <span>Simulate partner failure (demo rollback)</span>
                        <input type="checkbox" checked={forceFail} onChange={(e) => setForceFail(e.target.checked)} className="h-4 w-4 accent-lp" />
                      </label>
                    )}
                    <div className="mt-4 flex gap-3">
                      <button onClick={() => setSelected(null)} className="flex-1 rounded-2xl border border-white/15 py-3.5 text-sm font-semibold text-white/70">
                        Cancel
                      </button>
                      <button
                        disabled={balance < selected.lpCost || selected.stock <= 0 || session?.mode === "read_only"}
                        onClick={() => (shop ? shopRedeem(shop) : confirm())}
                        className="flex-1 rounded-2xl bg-lp py-3.5 text-sm font-semibold text-black disabled:opacity-40"
                      >
                        {shop ? "Redeem & shop" : "Redeem"}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RedeemedBar({ items }: { items: RedeemedOffer[] }) {
  return (
    <section className="mb-3 rounded-2xl bg-emerald-500/10 p-3 ring-1 ring-emerald-400/20">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
          <CheckIcon className="h-4 w-4" /> Redeemed
        </h2>
        <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
          {items.length}
        </span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {items.map((v) => (
          <div
            key={v.id}
            className="w-44 shrink-0 rounded-xl bg-neutral-900 p-3 ring-1 ring-white/10"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
              {v.partnerLabel}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-tight">{v.title}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-lp">
                <CoinIcon className="h-3.5 w-3.5 text-lp" /> {v.lpCost} LP
              </span>
              <span className="text-[10px] text-white/40">
                {new Date(v.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Topical placeholder image for an offer, matched on keywords in its
// partner/title (loremflickr keyword search, locked per-offer so it's stable).
function offerImg(o: Offer, tall: boolean): string {
  const hay = `${o.partnerId} ${o.title}`.toLowerCase();
  const kw =
    /coffee/.test(hay) ? "coffee" :
    /cinema|path/.test(hay) ? "cinema" :
    /museum/.test(hay) ? "museum" :
    /lunch|food/.test(hay) ? "salad" :
    /amazon|bol/.test(hay) ? "parcel" :
    /jhoop|fashion/.test(hay) ? "sweater" :
    o.partnerId === "gvb" || /ticket|journey|tram/.test(hay) ? "tram" :
    "parcel";
  const lock = Math.abs([...o.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % 997;
  return `https://loremflickr.com/400/${tall ? 360 : 240}/${kw}?lock=${lock}`;
}

function OfferCard({ o, balance, tall, onClick }: { o: Offer; balance: number; tall: boolean; onClick: () => void }) {
  const sold = o.stock <= 0;
  const affordable = balance >= o.lpCost;
  return (
    <button onClick={onClick} className="block w-full break-inside-avoid overflow-hidden rounded-2xl bg-neutral-900 text-left ring-1 ring-white/5 transition active:scale-[0.98]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={offerImg(o, tall)}
        alt=""
        className="w-full object-cover"
        style={{ height: tall ? 150 : 110 }}
      />
      <div className="p-3">
        <p className="text-[13px] font-semibold leading-tight">{o.title}</p>
        <p className="mt-1 line-clamp-2 text-[11px] text-white/45">{o.partnerLabel} · {sold ? "Sold out" : `${o.stock} left`}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-lp">
            <CoinIcon className="h-4 w-4 text-lp" /> {o.lpCost} LP
          </span>
          {!affordable && !sold && <span className="text-[10px] text-white/30">need {o.lpCost - balance}</span>}
        </div>
      </div>
    </button>
  );
}

function Result({ result, onClose }: { result: RedeemResult; onClose: () => void }) {
  return (
    <div className="py-2 text-center animate-pop">
      <div className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl text-3xl ${result.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15"}`}>
        {result.ok ? <CheckIcon className="h-8 w-8" /> : "↩"}
      </div>
      <h2 className="mt-4 text-lg font-semibold">{result.ok ? "Redeemed!" : "LP restored"}</h2>
      <p className="mt-1 text-sm text-white/50">
        {result.ok ? `${result.label} is yours. Show this at checkout.` : result.message}
      </p>
      <p className="mt-3 text-sm font-medium">Balance: {result.lpBalance} LP</p>
      <button onClick={onClose} className="mt-5 w-full rounded-2xl bg-lp py-3 text-sm font-semibold text-black">
        Done
      </button>
    </div>
  );
}
