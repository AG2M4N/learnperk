"use client";

// Shared mock storefront used by the partner pages (Amazon.nl, jhoop). It owns
// the held-redemption lifecycle: the LP was deducted on the offers screen
// (api.hold); a successful mock purchase commits it, while leaving / a failed
// payment refunds it. Brand chrome (header, colours, products) is passed in.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useSession } from "@/app/providers";

export type Product = { id: string; name: string; price: number; img: string; tag?: string };

export type Theme = {
  bar: string;
  barText: string;
  accent: string;
  accentText: string;
  page: string;
  surface: string;
  text: string;
  muted: string;
  line: string;
};

export type Brand = {
  id: string;
  name: string;
  theme: Theme;
  products: Product[];
  deliveryNote: string; // e.g. "FREE delivery tomorrow"
  orderPrefix?: string; // order-number prefix on the confirmation (defaults to id)
  Header: React.ComponentType<{ onExit: () => void; theme: Theme; count: number }>;
};

const eur = (n: number) => "€" + n.toFixed(2).replace(".", ",");

type Line = { product: Product; qty: number };
type Step = "browse" | "checkout" | "done";

export function Storefront({ brand }: { brand: Brand }) {
  const t = brand.theme;
  const router = useRouter();
  const { setBalance } = useSession();
  const settled = useRef(false); // commit or refund already happened

  const [credit, setCredit] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [step, setStep] = useState<Step>("browse");
  const [order, setOrder] = useState<{ id: string; eta: string } | null>(null);

  useEffect(() => {
    setCredit(Number(new URLSearchParams(window.location.search).get("credit")) || 0);
  }, []);

  // Tab close / hard refresh without buying → refund the held LP.
  useEffect(() => {
    const onUnload = () => {
      if (!settled.current) api.refund("Left the store");
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
  const creditUsed = Math.min(credit, subtotal);
  const total = Math.max(0, subtotal - creditUsed);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  function add(p: Product) {
    setLines((ls) => {
      const ex = ls.find((l) => l.product.id === p.id);
      return ex
        ? ls.map((l) => (l.product.id === p.id ? { ...l, qty: l.qty + 1 } : l))
        : [...ls, { product: p, qty: 1 }];
    });
  }
  function setQty(id: string, qty: number) {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.product.id !== id) : ls.map((l) => (l.product.id === id ? { ...l, qty } : l))));
  }

  // Refund the held LP (if not already settled), then return to LearnPerk.
  async function leave(reason: string) {
    if (!settled.current) {
      settled.current = true;
      const r = await api.refund(reason);
      if (typeof r.lpBalance === "number") setBalance(r.lpBalance);
    }
    router.push("/offers");
  }

  // Successful mock payment → commit the held LP, show the confirmation.
  async function onPaid() {
    settled.current = true;
    const r = await api.commit();
    if (r.ok) setBalance(r.lpBalance);
    setOrder({
      id: `${brand.orderPrefix ?? brand.id.slice(0, 3).toUpperCase()}-${Math.floor(1e6 + Math.random() * 9e6)}`,
      eta: new Date(Date.now() + 2 * 86400000).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }),
    });
    setStep("done");
  }

  // Failed mock payment → refund, then bounce back to offers with a notice.
  async function onPayFailed() {
    settled.current = true;
    const r = await api.refund("Payment failed");
    if (typeof r.lpBalance === "number") setBalance(r.lpBalance);
    router.push("/offers?payfail=1");
  }

  return (
    <div className="flex h-dvh flex-col sm:h-full" style={{ background: t.page, color: t.text }}>
      <brand.Header onExit={() => leave("Left the store")} theme={t} count={count} />

      <div className="no-scrollbar flex-1 overflow-y-auto">
        {step === "browse" && (
          <Browse brand={brand} credit={credit} lines={lines} onAdd={add} onSetQty={setQty} />
        )}
        {step === "checkout" && (
          <Checkout
            brand={brand}
            lines={lines}
            subtotal={subtotal}
            creditUsed={creditUsed}
            total={total}
            onBack={() => setStep("browse")}
            onPaid={onPaid}
            onPayFailed={onPayFailed}
          />
        )}
        {step === "done" && order && (
          <Confirmation brand={brand} order={order} total={total} onExit={() => leave("done")} />
        )}
      </div>

      {step === "browse" && count > 0 && (
        <div className="shrink-0 border-t p-3" style={{ borderColor: t.line, background: t.surface }}>
          <button
            onClick={() => setStep("checkout")}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-bold"
            style={{ background: t.accent, color: t.accentText }}
          >
            Proceed to checkout ({count}) · {eur(total)}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- browse ------------------------------------------------- */
function Browse({
  brand,
  credit,
  lines,
  onAdd,
  onSetQty,
}: {
  brand: Brand;
  credit: number;
  lines: Line[];
  onAdd: (p: Product) => void;
  onSetQty: (id: string, qty: number) => void;
}) {
  const t = brand.theme;
  const qtyOf = (id: string) => lines.find((l) => l.product.id === id)?.qty ?? 0;
  return (
    <div className="px-3 py-3">
      <div className="mb-3 flex items-center gap-2 rounded-xl p-3 text-[13px] font-semibold" style={{ background: "#e6f7ed", color: "#0a7d3c" }}>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-[13px] font-black" style={{ color: "#0a7d3c" }}>
          LP
        </span>
        €{credit} LearnPerk credit applied at checkout
      </div>

      <div className="grid grid-cols-2 gap-3">
        {brand.products.map((p) => {
          const q = qtyOf(p.id);
          return (
            <div key={p.id} className="overflow-hidden rounded-xl" style={{ background: t.surface, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.img} alt="" className="h-32 w-full object-cover" />
              <div className="p-2.5">
                {p.tag && (
                  <span className="mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ background: t.accent, color: t.accentText }}>
                    {p.tag}
                  </span>
                )}
                <p className="line-clamp-2 text-[13px] font-medium leading-tight" style={{ color: t.text }}>
                  {p.name}
                </p>
                <p className="mt-1 text-[15px] font-bold" style={{ color: t.text }}>
                  {eur(p.price)}
                </p>
                {q === 0 ? (
                  <button
                    onClick={() => onAdd(p)}
                    className="mt-2 w-full rounded-full py-1.5 text-[12px] font-bold"
                    style={{ background: t.accent, color: t.accentText }}
                  >
                    Add to basket
                  </button>
                ) : (
                  <div className="mt-2 flex items-center justify-between rounded-full px-1" style={{ background: t.page }}>
                    <button onClick={() => onSetQty(p.id, q - 1)} className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold" style={{ color: t.text }}>−</button>
                    <span className="text-[13px] font-bold">{q}</span>
                    <button onClick={() => onSetQty(p.id, q + 1)} className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold" style={{ color: t.text }}>+</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[11px]" style={{ color: t.muted }}>
        {brand.deliveryNote} · Demo storefront — no real order is placed
      </p>
    </div>
  );
}

/* ---------------- checkout + mock payment -------------------------------- */
function Checkout({
  brand,
  lines,
  subtotal,
  creditUsed,
  total,
  onBack,
  onPaid,
  onPayFailed,
}: {
  brand: Brand;
  lines: Line[];
  subtotal: number;
  creditUsed: number;
  total: number;
  onBack: () => void;
  onPaid: () => void;
  onPayFailed: () => void;
}) {
  const t = brand.theme;
  const [method, setMethod] = useState<"ideal" | "tikkie" | "card">("ideal");
  const [bank, setBank] = useState("ABN AMRO");
  const [failMode, setFailMode] = useState(false);
  const [paying, setPaying] = useState(false);

  // Full list of live iDEAL issuers (the banks a Dutch shopper actually sees).
  const idealBanks = [
    "ABN AMRO", "ASN Bank", "bunq", "ING", "Knab", "N26",
    "Rabobank", "RegioBank", "Revolut", "SNS", "Triodos Bank", "Yoursafe",
  ];

  function placeOrder() {
    setPaying(true);
    setTimeout(() => {
      if (failMode) onPayFailed();
      else onPaid();
    }, 1300);
  }

  return (
    <div className="px-3 py-3">
      <button onClick={onBack} className="mb-2 text-[13px] font-semibold" style={{ color: t.muted }}>
        ‹ Back to store
      </button>

      {/* delivery address (mock) */}
      <Section t={t} title="Deliver to">
        <p className="text-[14px] font-semibold" style={{ color: t.text }}>Julia Visser</p>
        <p className="text-[13px]" style={{ color: t.muted }}>Stationsplein 9 · 1012 AB Amsterdam · Netherlands</p>
      </Section>

      {/* order summary */}
      <Section t={t} title="Order summary">
        {lines.map((l) => (
          <div key={l.product.id} className="flex items-center justify-between py-1 text-[13px]">
            <span className="flex-1 truncate pr-2" style={{ color: t.text }}>{l.qty}× {l.product.name}</span>
            <span style={{ color: t.text }}>{eur(l.product.price * l.qty)}</span>
          </div>
        ))}
        <div className="mt-2 border-t pt-2" style={{ borderColor: t.line }}>
          <Row t={t} label="Subtotal" value={eur(subtotal)} />
          <Row t={t} label="LearnPerk credit" value={"−" + eur(creditUsed)} highlight />
          <Row t={t} label="Delivery" value="FREE" />
          <div className="mt-1 flex items-center justify-between text-[16px] font-bold" style={{ color: t.text }}>
            <span>Order total</span>
            <span>{eur(total)}</span>
          </div>
        </div>
      </Section>

      {/* mock payment */}
      <Section t={t} title="Payment">
        <div className="mb-3 flex gap-2">
          {(["ideal", "tikkie", "card"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMethod(m)}
              className="flex-1 rounded-lg border py-2 text-[13px] font-semibold"
              style={method === m ? { borderColor: t.text, background: t.text, color: t.surface } : { borderColor: t.line, color: t.text }}
            >
              {{ ideal: "iDEAL", tikkie: "Tikkie", card: "Card" }[m]}
            </button>
          ))}
        </div>

        {method === "ideal" ? (
          <label className="block">
            <span className="text-[12px]" style={{ color: t.muted }}>Choose your bank</span>
            <select
              value={bank}
              onChange={(e) => setBank(e.target.value)}
              className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-[14px]"
              style={{ borderColor: t.line, color: t.text }}
            >
              {idealBanks.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
        ) : method === "tikkie" ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-md px-2 py-1 text-[13px] font-extrabold text-white" style={{ background: "#f65b67" }}>
                Tikkie
              </span>
              <span className="text-[12px]" style={{ color: t.muted }}>Pay with a Tikkie request</span>
            </div>
            <MockField t={t} label="Mobile number" placeholder="+31 6 1234 5678" />
            <p className="text-[12px] leading-snug" style={{ color: t.muted }}>
              We&apos;ll send a Tikkie payment request to your phone. Confirm it in the Tikkie app to pay
              from your own bank via iDEAL.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <MockField t={t} label="Card number" placeholder="4242 4242 4242 4242" />
            <div className="flex gap-2">
              <MockField t={t} label="Expiry" placeholder="04 / 28" />
              <MockField t={t} label="CVC" placeholder="123" />
            </div>
            <MockField t={t} label="Name on card" placeholder="J. Visser" />
          </div>
        )}

        <label className="mt-3 flex items-center justify-between text-[12px]" style={{ color: t.muted }}>
          <span>Simulate a failed payment (demo)</span>
          <input type="checkbox" checked={failMode} onChange={(e) => setFailMode(e.target.checked)} className="h-4 w-4" />
        </label>
      </Section>

      <button
        onClick={placeOrder}
        disabled={paying}
        className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-bold disabled:opacity-70"
        style={{ background: t.accent, color: t.accentText }}
      >
        {paying ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            {method === "ideal"
              ? `Confirming with ${bank}…`
              : method === "tikkie"
                ? "Waiting for Tikkie confirmation…"
                : "Processing payment…"}
          </>
        ) : (
          <>Place your order · {eur(total)}</>
        )}
      </button>
      <p className="mt-2 text-center text-[11px]" style={{ color: t.muted }}>
        Mock payment — no real money moves. LP is refunded if this fails.
      </p>
    </div>
  );
}

/* ---------------- confirmation ------------------------------------------- */
function Confirmation({
  brand,
  order,
  total,
  onExit,
}: {
  brand: Brand;
  order: { id: string; eta: string };
  total: number;
  onExit: () => void;
}) {
  const t = brand.theme;
  return (
    <div className="px-5 py-8 text-center animate-pop">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full" style={{ background: "#e6f7ed" }}>
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#0a7d3c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
      <h1 className="mt-4 text-[20px] font-bold" style={{ color: t.text }}>Order placed</h1>
      <p className="mt-1 text-[14px]" style={{ color: t.muted }}>
        Thanks — your {brand.name} order is confirmed.
      </p>

      <div className="mx-auto mt-5 max-w-xs rounded-xl p-4 text-left text-[13px]" style={{ background: t.surface, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <Row t={t} label="Order #" value={order.id} />
        <Row t={t} label="Paid" value={eur(total)} />
        <Row t={t} label="Arriving" value={order.eta} highlight />
      </div>

      <button
        onClick={onExit}
        className="mt-6 w-full rounded-xl py-3.5 text-[15px] font-bold"
        style={{ background: t.accent, color: t.accentText }}
      >
        Back to LearnPerk
      </button>
    </div>
  );
}

/* ---------------- small shared bits -------------------------------------- */
function Section({ t, title, children }: { t: Theme; title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 rounded-xl p-3.5" style={{ background: t.surface, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: t.muted }}>{title}</p>
      {children}
    </div>
  );
}
function Row({ t, label, value, highlight }: { t: Theme; label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between py-0.5 text-[13px]">
      <span style={{ color: t.muted }}>{label}</span>
      <span className="font-semibold" style={{ color: highlight ? "#0a7d3c" : t.text }}>{value}</span>
    </div>
  );
}
function MockField({ t, label, placeholder }: { t: Theme; label: string; placeholder: string }) {
  return (
    <label className="block flex-1">
      <span className="text-[12px]" style={{ color: t.muted }}>{label}</span>
      <input
        readOnly
        placeholder={placeholder}
        className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-[14px] placeholder:text-current/90"
        style={{ borderColor: t.line, color: t.muted }}
      />
    </label>
  );
}
