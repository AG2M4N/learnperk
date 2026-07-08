"use client";

// Mock jhoop storefront (a Dutch clothing brand), opened after redeeming the
// "jhoop fashion voucher" offer. Clean minimal fashion chrome; mock payment.
// The shared <Storefront> owns the basket → checkout → payment + held-LP flow.
import { Storefront, type Brand, type Theme } from "@/components/shop/Storefront";

const theme: Theme = {
  bar: "#ffffff",
  barText: "#111111",
  accent: "#111111",
  accentText: "#ffffff",
  page: "#f6f6f4",
  surface: "#ffffff",
  text: "#111111",
  muted: "#8a8a82",
  line: "#ececea",
};

const brand: Brand = {
  id: "jhoop",
  name: "jhoop",
  theme,
  deliveryNote: "Free shipping & 30-day returns",
  orderPrefix: "JH",
  products: [
    { id: "hoodie", name: "Oversized organic hoodie — sand", price: 59.95, tag: "New", img: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=600&q=80" },
    { id: "tee", name: "Heavyweight cotton tee — off-white", price: 24.95, img: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80" },
    { id: "jeans", name: "Relaxed tapered jeans — indigo", price: 79.95, img: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&q=80" },
    { id: "overshirt", name: "Wool-blend overshirt — charcoal", price: 119.0, tag: "Bestseller", img: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&q=80" },
  ],
  Header: JhoopHeader,
};

export default function JhoopShop() {
  return <Storefront brand={brand} />;
}

function JhoopHeader({ onExit, theme, count }: { onExit: () => void; theme: Theme; count: number }) {
  return (
    <header className="shrink-0 border-b" style={{ background: theme.bar, color: theme.barText, borderColor: theme.line }}>
      <div className="flex items-center gap-3 px-4 pb-3 pt-3.5">
        <button onClick={onExit} aria-label="Exit store" className="text-[15px]" style={{ color: theme.muted }}>✕</button>
        <span className="mx-auto text-[22px] font-extrabold lowercase tracking-[-0.04em]">
          jhoop<span style={{ color: theme.muted }}>.</span>
        </span>
        <span className="relative">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8h12l-1 11a1.5 1.5 0 0 1-1.5 1.4h-8A1.5 1.5 0 0 1 6 19L5 8Z" />
            <path d="M9 8a3 3 0 0 1 6 0" />
          </svg>
          {count > 0 && (
            <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold" style={{ background: theme.accent, color: theme.accentText }}>
              {count}
            </span>
          )}
        </span>
      </div>
      <div className="flex justify-center gap-5 pb-2.5 text-[12px] font-medium" style={{ color: theme.muted }}>
        <span>New in</span><span>Men</span><span>Women</span><span>Sale</span>
      </div>
    </header>
  );
}
