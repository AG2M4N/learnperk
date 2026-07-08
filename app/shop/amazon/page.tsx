"use client";

// Mock Amazon.nl storefront, opened after redeeming the "Amazon.nl shopping
// credit" offer. All chrome is a recreation (no official assets); the payment is
// a mock. The shared <Storefront> owns the basket → checkout → payment flow and
// the held-LP commit/refund.
import { Storefront, type Brand, type Theme } from "@/components/shop/Storefront";

const theme: Theme = {
  bar: "#131921",
  barText: "#ffffff",
  accent: "#febd69",
  accentText: "#0f1111",
  page: "#eaeded",
  surface: "#ffffff",
  text: "#0f1111",
  muted: "#565959",
  line: "#e3e6e6",
};

const brand: Brand = {
  id: "amazon",
  name: "Amazon.nl",
  theme,
  deliveryNote: "FREE delivery tomorrow with Prime",
  orderPrefix: "402",
  products: [
    { id: "echo", name: "Echo Dot (5th Gen) smart speaker", price: 54.99, tag: "Bestseller", img: "https://images.unsplash.com/photo-1543512214-318c7553f230?w=600&q=80" },
    { id: "sony", name: "Sony WH-CH520 wireless headphones", price: 39.0, img: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80" },
    { id: "kindle", name: "Kindle Paperwhite 16GB", price: 159.99, tag: "Prime", img: "https://loremflickr.com/400/400/kindle?lock=33" },
    { id: "kanken", name: "Fjällräven Kånken backpack", price: 89.95, img: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=80" },
  ],
  Header: AmazonHeader,
};

export default function AmazonShop() {
  return <Storefront brand={brand} />;
}

function AmazonHeader({ onExit, theme, count }: { onExit: () => void; theme: Theme; count: number }) {
  return (
    <header className="shrink-0" style={{ background: theme.bar, color: theme.barText }}>
      <div className="flex items-center gap-3 px-3 pb-2 pt-3">
        <button onClick={onExit} aria-label="Exit store" className="text-[15px] opacity-90">✕</button>
        <span className="flex items-end gap-0.5 text-[20px] font-bold lowercase tracking-tight">
          amazon
          <span className="relative -ml-0.5 inline-block leading-none">
            <span style={{ color: theme.accent }}>.nl</span>
            {/* smile */}
            <svg width="44" height="10" viewBox="0 0 44 10" className="absolute -bottom-1 right-0" fill="none">
              <path d="M2 2 C 14 9, 30 9, 42 3" stroke={theme.accent} strokeWidth="2.4" strokeLinecap="round" />
              <path d="M42 3 l-3 -1 m3 1 l-1 3" stroke={theme.accent} strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
        </span>
        <span className="ml-auto relative">
          <BasketIcon />
          {count > 0 && (
            <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[11px] font-bold" style={{ background: theme.accent, color: theme.accentText }}>
              {count}
            </span>
          )}
        </span>
      </div>

      <div className="px-3 pb-2">
        <div className="flex items-stretch overflow-hidden rounded-md">
          <input
            readOnly
            placeholder="Search Amazon.nl"
            className="min-w-0 flex-1 bg-white px-3 py-2 text-[14px] text-neutral-700 outline-none"
          />
          <span className="grid w-11 place-items-center" style={{ background: theme.accent, color: theme.accentText }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          </span>
        </div>
      </div>

      <div className="px-3 pb-2 text-[12px]" style={{ background: "#232f3e" }}>
        <div className="flex items-center gap-1.5 py-1.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-5.2-7-11a7 7 0 0 1 14 0c0 5.8-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
          Deliver to Julia · Amsterdam 1012
        </div>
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
