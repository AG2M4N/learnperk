"use client";

// Mock bol.com storefront — the Dutch marketplace — opened after redeeming the
// "bol.com shopping credit" offer. All chrome is a recreation (no official
// assets); the payment is a mock. The shared <Storefront> owns the basket →
// checkout → payment flow and the held-LP commit/refund.
import { Storefront, type Brand, type Theme } from "@/components/shop/Storefront";

const theme: Theme = {
  bar: "#0d5eff",
  barText: "#ffffff",
  accent: "#0d5eff",
  accentText: "#ffffff",
  page: "#f4f5f7",
  surface: "#ffffff",
  text: "#1a1a2e",
  muted: "#6b7280",
  line: "#e5e7eb",
};

// Product tiles use loremflickr (keyworded + locked so each is stable), matching
// the offer cards elsewhere in the app.
const img = (kw: string, lock: number) => `https://loremflickr.com/600/600/${kw}?lock=${lock}`;

const brand: Brand = {
  id: "bol",
  name: "bol.com",
  theme,
  deliveryNote: "Gratis verzending · vandaag besteld, morgen in huis",
  orderPrefix: "BOL",
  products: [
    { id: "hue", name: "Philips Hue White & Color starterkit (3 lampen)", price: 99.95, tag: "Populair", img: img("lightbulb", 71) },
    { id: "senseo", name: "Philips Senseo Original koffiezetapparaat", price: 59.99, img: img("espresso", 72) },
    { id: "lego", name: "LEGO Icons Wild Flowers bloemenboeket", price: 54.99, tag: "Nieuw", img: img("lego", 73) },
    { id: "rituals", name: "Rituals The Ritual of Sakura giftset", price: 24.5, img: "https://images.unsplash.com/photo-1612817288484-6f916006741a?w=600&q=80" },
  ],
  Header: BolHeader,
};

export default function BolShop() {
  return <Storefront brand={brand} />;
}

function BolHeader({ onExit, theme, count }: { onExit: () => void; theme: Theme; count: number }) {
  return (
    <header className="shrink-0" style={{ background: theme.bar, color: theme.barText }}>
      <div className="flex items-center gap-3 px-3 pb-2 pt-3">
        <button onClick={onExit} aria-label="Exit store" className="text-[15px] opacity-90">✕</button>
        <span className="text-[20px] font-extrabold lowercase tracking-tight">
          bol<span className="opacity-90">.com</span>
        </span>
        <span className="ml-auto relative">
          <BasketIcon />
          {count > 0 && (
            <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[11px] font-bold" style={{ background: "#ffd100", color: "#1a1a2e" }}>
              {count}
            </span>
          )}
        </span>
      </div>

      <div className="px-3 pb-2">
        <div className="flex items-stretch overflow-hidden rounded-md">
          <input
            readOnly
            placeholder="Waar ben je naar op zoek?"
            className="min-w-0 flex-1 bg-white px-3 py-2 text-[14px] text-neutral-700 outline-none"
          />
          <span className="grid w-11 place-items-center" style={{ background: "#ffd100", color: "#1a1a2e" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-3 pb-2 text-[12px] opacity-95">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-5.2-7-11a7 7 0 0 1 14 0c0 5.8-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
        Bezorgen bij Julia · Amsterdam 1012 · morgen in huis
      </div>
    </header>
  );
}

function BasketIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h2l2.2 11.2a2 2 0 0 0 2 1.6h7.4a2 2 0 0 0 2-1.6L21 8H6" />
      <circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" />
    </svg>
  );
}
