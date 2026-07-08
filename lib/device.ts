// Per-tab device identity for the single-active-session lock. Kept in
// sessionStorage (not localStorage) so two tabs read as two distinct "devices" —
// which lets the new-device takeover be demoed by simply opening a second tab.
export function deviceId(): string {
  if (typeof window === "undefined") return "";
  const KEY = "lp_device_id";
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}
