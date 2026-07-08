// Shoppable partners — offers whose redemption opens a mock storefront where the
// rider spends their LP-funded store credit and tops up the rest with a mock
// payment. Keyed by the offer's raw partner_id. Partners not listed here are
// ordinary one-step voucher offers ("show this at checkout").
export interface ShopPartner {
  id: string;
  label: string;
  href: string; // storefront route
  creditEur: number; // store credit the LP redemption is worth
  accent: string; // brand accent (used for the offer CTA)
}

export const SHOP_PARTNERS: Record<string, ShopPartner> = {
  amazon: { id: "amazon", label: "Amazon.nl", href: "/shop/amazon", creditEur: 10, accent: "#febd69" },
  bol: { id: "bol", label: "bol.com", href: "/shop/bol", creditEur: 12, accent: "#0d5eff" },
  jhoop: { id: "jhoop", label: "jhoop", href: "/shop/jhoop", creditEur: 15, accent: "#111111" },
};

export function shopFor(partnerId: string | undefined): ShopPartner | null {
  return (partnerId && SHOP_PARTNERS[partnerId]) || null;
}
