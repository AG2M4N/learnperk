"use client";

// Mock of the GVB (Amsterdam transit) app — the host the LearnPerk integration
// lives inside. Styled after the real GVB app (navy + orange, journey planner).
// The rider taps the sponsored "Learn & earn" card; first time that opens the
// one-time GVB → LearnPerk sign-on (/gvb/connect), after which it drops straight
// into the LearnPerk feed. Demo gate controls (ticket / device lock) are tucked
// behind a discreet sheet so the screen still reads as real.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/app/providers";
import { api } from "@/lib/client";
import { createClient } from "@/lib/supabase/client";
import { ensureDefault } from "@/lib/gvb-identity";

// GVB palette (sampled from the app)
const NAVY = "#0e2a50";
const ORANGE = "#e8491c";
const HEADER = "linear-gradient(180deg,#13315f 0%,#2a63ab 100%)";
const PAGE = "#e8f1fb";
const BADGE_BG = "#d8e7f6";
const BLUE = "#1f5aa0";
const LP = "#f5a623"; // LearnPerk accent

type Ticket = "active" | "inactive" | "missing";

export default function GvbHost() {
  const router = useRouter();
  const { setSession } = useSession();
  const [connected, setConnected] = useState<boolean | null>(null);
  const [ticket, setTicket] = useState<Ticket>("active");
  const [locked, setLocked] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [askTakeover, setAskTakeover] = useState(false);

  // Already linked? Then the one-time sign-on is behind us and we go straight in.
  useEffect(() => {
    ensureDefault();
    // Bounced here after being displaced by a sign-in on another device.
    if (new URLSearchParams(window.location.search).get("signedout") === "other-device") {
      setBlocked("You were signed out here because LearnPerk was opened on another device.");
    }
    createClient()
      .auth.getSession()
      .then(({ data }) => setConnected(!!data.session))
      .catch(() => setConnected(false));
  }, []);

  async function launch(takeover = false) {
    setBlocked(null);
    // The GVB host knows the rider's ticket state, so it refuses to open
    // LearnPerk without an active journey before any sign-on happens.
    if (ticket === "missing") {
      setBlocked("We couldn't find an active journey. Check in first, then try again.");
      return;
    }
    if (!connected) {
      router.push(`/gvb/connect?ticket=${ticket}`);
      return;
    }
    setLoading(true);
    const r = await api.startSession({ ticket, locked, takeover });
    if (r.ok) {
      setSession(r.session);
      router.push("/start");
      return;
    }
    setLoading(false);
    // Another device holds the session — offer the rider the takeover.
    if (r.reason === "locked_other_device" && r.canTakeover) {
      setAskTakeover(true);
    } else {
      setBlocked(r.message);
    }
  }

  return (
    <div className="relative flex h-dvh flex-col sm:h-full" style={{ background: PAGE, color: NAVY }}>
      {/* blue header */}
      <div className="px-5 pb-14 pt-3 text-white" style={{ background: HEADER }}>
        <div className="flex items-center justify-between text-[13px] font-semibold">
          <span>9:41</span>
          <span className="flex items-center gap-1.5">
            <Signal /> <Wifi /> <Battery />
          </span>
        </div>
        <div className="mt-4 flex justify-center">
          <GvbLogo tone="white" />
        </div>
      </div>

      <main className="no-scrollbar -mt-9 min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 pb-4">
        {/* journey planner */}
        <section className="relative rounded-2xl bg-white p-4 shadow-lg shadow-blue-900/10">
          <div className="flex items-center gap-3">
            {/* from/to route rail */}
            <div className="flex flex-col items-center">
              <span className="h-3.5 w-3.5 rounded-full border-[3px]" style={{ borderColor: ORANGE }} />
              <span className="my-1 h-7 w-0.5" style={{ background: "#c9d6e6" }} />
              <span className="h-3.5 w-3.5 rounded-[3px]" style={{ background: BLUE }} />
            </div>
            <div className="flex-1">
              <div className="pb-2.5">
                <p className="text-[11px] font-medium text-slate-400">From</p>
                <p className="text-[15px] text-slate-400">Address, street, station</p>
              </div>
              <div className="border-t border-slate-100 pt-2.5">
                <p className="text-[11px] font-medium text-slate-400">To</p>
                <p className="text-[15px] text-slate-400">Address, street, station</p>
              </div>
            </div>
            <button className="grid h-9 w-9 place-items-center rounded-full ring-1 ring-slate-200" style={{ color: BLUE }} aria-label="Swap">
              <SwapIcon />
            </button>
          </div>
        </section>

        {/* depart / options */}
        <div className="flex gap-3">
          <button className="flex-1 rounded-xl bg-white py-3 text-[13px] font-semibold shadow-sm ring-1 ring-slate-200" style={{ color: NAVY }}>
            Depart · today 11:46
          </button>
          <button className="rounded-xl px-5 py-3 text-[13px] font-semibold" style={{ background: BADGE_BG, color: BLUE }}>
            Options
          </button>
        </div>

        {/* primary CTA */}
        <button
          className="w-full rounded-xl py-3.5 text-[15px] font-bold text-white shadow-md transition active:scale-[0.99]"
          style={{ background: ORANGE }}
        >
          Plan your journey
        </button>

        {/* disruptions */}
        <button className="flex w-full items-center gap-2.5 rounded-xl bg-white px-4 py-3 text-[14px] font-semibold shadow-sm" style={{ color: NAVY }}>
          <WarnIcon />
          <span className="flex-1 text-left">Disruptions (10)</span>
          <span className="text-slate-300">›</span>
        </button>

        {/* active journey widget */}
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: ORANGE }}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: ORANGE }} /> Active journey
            </span>
            <span className="text-[12px] text-slate-400">11 min to go</span>
          </div>
          <Stop badge="13" line="Tram 13" name="Centraal Station" time="now" first />
          <Stop badge="13" line="" name="Dam" time="09:45" />
          <Stop badge="13" line="" name="Geuzenveld" time="09:56" last />
        </section>
      </main>

      {/* Launch feedback (ticket/eviction/takeover messages) — floats above the
          tab bar now that the sponsored card is gone. */}
      {blocked && (
        <div
          className="absolute inset-x-3 bottom-24 z-30 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-[13px] font-medium text-red-600 shadow-lg ring-1 ring-red-100 animate-rise"
          onClick={() => setBlocked(null)}
        >
          <span>🚫</span>
          <span className="flex-1">{blocked}</span>
        </div>
      )}

      {/* discreet demo affordance — sits just above the tab bar, inside the frame */}
      <button
        onClick={() => setShowDemo(true)}
        className="absolute bottom-24 right-4 z-20 grid h-9 w-9 place-items-center rounded-full text-white shadow-lg"
        style={{ background: NAVY }}
        aria-label="Demo controls"
      >
        <GearIcon />
      </button>

      {/* bottom tab bar — in-flow, pinned to the bottom of the frame */}
      <nav className="flex shrink-0 items-end justify-around border-t border-slate-200 bg-white px-2 pb-5 pt-2.5">
        <Tab label="Travel advice" icon={<RouteIcon />} active />
        <Tab label="Departures" icon={<ClockIcon />} />
        <Tab label="Map" icon={<MapIcon />} />
        <Tab label="Tickets" icon={<TicketIcon />} />
        {/* LearnPerk launcher — sits just left of More, opens the integration */}
        <button
          onClick={() => launch()}
          disabled={loading || connected === null}
          className="flex flex-1 flex-col items-center gap-1 disabled:opacity-50"
          aria-label="Open LearnPerk"
        >
          <span
            className="grid h-9 w-9 place-items-center rounded-[10px] text-[19px] font-black leading-none text-black"
            style={{ background: LP }}
          >
            L
          </span>
          <span className="text-[10px] font-medium" style={{ color: "#6b7f97" }}>
            LearnPerk
          </span>
        </button>
        <Tab label="More" icon={<MenuIcon />} />
      </nav>

      {showDemo && (
        <DemoSheet
          ticket={ticket}
          locked={locked}
          connected={!!connected}
          onTicket={setTicket}
          onLocked={setLocked}
          onClose={() => setShowDemo(false)}
        />
      )}

      {/* New-device takeover — one active session at a time (Yes → displace the
          other device, No → stay locked out here). */}
      {askTakeover && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setAskTakeover(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 animate-pop"
            style={{ color: NAVY }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-full" style={{ background: BADGE_BG, color: BLUE }}>
              <DeviceIcon />
            </div>
            <h2 className="text-[17px] font-bold">Already open on another device</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
              LearnPerk runs on one device at a time. Log out there and continue here?
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setAskTakeover(false)}
                className="flex-1 rounded-xl border border-slate-200 py-3 text-[14px] font-semibold text-slate-500"
              >
                Not now
              </button>
              <button
                onClick={() => {
                  setAskTakeover(false);
                  launch(true);
                }}
                className="flex-1 rounded-xl py-3 text-[14px] font-bold text-white"
                style={{ background: ORANGE }}
              >
                Continue here
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Tab({ label, icon, active }: { label: string; icon: React.ReactNode; active?: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <span
        className="grid h-9 w-9 place-items-center rounded-full"
        style={active ? { background: "#1f74cc", color: "#fff" } : { color: "#6b7f97" }}
      >
        {icon}
      </span>
      <span className="text-[10px] font-medium" style={{ color: active ? "#1f74cc" : "#6b7f97" }}>
        {label}
      </span>
    </div>
  );
}

function Stop({
  badge,
  line,
  name,
  time,
  first,
  last,
}: {
  badge: string;
  line?: string;
  name: string;
  time: string;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span
        className="grid h-7 w-9 shrink-0 place-items-center rounded-md text-[12px] font-bold"
        style={{ background: BADGE_BG, color: BLUE }}
      >
        {badge}
      </span>
      <div className="flex-1">
        <p className="text-[14px] font-semibold" style={{ color: NAVY }}>
          {name}
        </p>
        {line && <p className="text-[11px] text-slate-400">{line} · {first ? "checked in" : last ? "arrival" : "via"}</p>}
      </div>
      <span className="text-[13px] font-semibold" style={{ color: first ? ORANGE : NAVY }}>
        {time}
      </span>
    </div>
  );
}

function DemoSheet({
  ticket,
  locked,
  connected,
  onTicket,
  onLocked,
  onClose,
}: {
  ticket: Ticket;
  locked: boolean;
  connected: boolean;
  onTicket: (t: Ticket) => void;
  onLocked: (b: boolean) => void;
  onClose: () => void;
}) {
  async function disconnect() {
    await createClient().auth.signOut();
    location.reload();
  }
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl bg-white p-5 pb-8 animate-rise"
        style={{ color: NAVY }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-base font-semibold">Demo controls</h2>
          <span className="text-xs text-slate-400">simulate GVB state</span>
        </div>
        <p className="mb-4 text-[13px] text-slate-500">
          Drive the gates the integration checks before LearnPerk opens.
        </p>

        <p className="mb-2 text-xs font-medium text-slate-500">Ticket status</p>
        <div className="mb-4 flex gap-2">
          {(["active", "inactive", "missing"] as Ticket[]).map((t) => (
            <button
              key={t}
              onClick={() => onTicket(t)}
              className="flex-1 rounded-xl px-3 py-2.5 text-[13px] font-medium capitalize transition"
              style={ticket === t ? { background: NAVY, color: "#fff" } : { background: "#eef2f7", color: "#5b6b80" }}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "#eef2f7" }}>
          <span className="text-[13px] font-medium text-slate-700">Active on another device</span>
          <input
            type="checkbox"
            checked={locked}
            onChange={(e) => onLocked(e.target.checked)}
            className="h-5 w-5"
            style={{ accentColor: ORANGE }}
          />
        </label>

        {connected && (
          <button
            onClick={disconnect}
            className="mt-4 w-full rounded-xl border border-slate-200 py-3 text-[13px] font-medium text-slate-500"
          >
            Disconnect LearnPerk (reset one-time sign-on)
          </button>
        )}
      </div>
    </div>
  );
}

/* --- GVB wordmark + glyphs (kept local to the mock) -------------------- */
function GvbLogo({ tone = "navy" }: { tone?: "navy" | "white" }) {
  const color = tone === "white" ? "#ffffff" : NAVY;
  return (
    <span className="inline-flex items-center gap-2" style={{ color }}>
      <svg width="34" height="22" viewBox="0 0 56 32" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11 C 12 6, 19 7, 26 4 S 44 1, 53 3" />
        <path d="M3 19 C 12 14, 19 15, 26 12 S 44 9, 53 11" />
        <path d="M3 27 C 12 22, 19 23, 26 20 S 44 17, 53 19" />
      </svg>
      <span className="text-2xl font-extrabold tracking-tight">GVB</span>
    </span>
  );
}
const sw = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const SwapIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...sw}>
    <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" />
  </svg>
);
const WarnIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...sw} style={{ color: "#e8491c" }}>
    <path d="M12 4 2.5 20h19L12 4Z" /><path d="M12 10v4M12 17h.01" />
  </svg>
);
const RouteIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...sw}>
    <circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" />
    <path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" />
  </svg>
);
const ClockIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...sw}>
    <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
  </svg>
);
const MapIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...sw}>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" />
  </svg>
);
const TicketIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...sw}>
    <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4Z" />
    <path d="M15 6v12" strokeDasharray="2 2" />
  </svg>
);
const MenuIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...sw}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
const GearIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...sw}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
  </svg>
);
const DeviceIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...sw}>
    <rect x="2.5" y="4" width="12" height="14" rx="2" />
    <rect x="15" y="9" width="6.5" height="11" rx="1.5" />
    <path d="M6.5 18h4" />
  </svg>
);
const Signal = () => (
  <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
    <rect x="0" y="8" width="3" height="4" rx="1" /><rect x="4.5" y="5" width="3" height="7" rx="1" />
    <rect x="9" y="2.5" width="3" height="9.5" rx="1" /><rect x="13.5" y="0" width="3" height="12" rx="1" />
  </svg>
);
const Wifi = () => (
  <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
    <path d="M8 11.5 5.7 8.8a3.5 3.5 0 0 1 4.6 0L8 11.5ZM3.2 5.9 1.6 4a9 9 0 0 1 12.8 0l-1.6 1.9a6.5 6.5 0 0 0-9.6 0Z" />
  </svg>
);
const Battery = () => (
  <svg width="26" height="12" viewBox="0 0 26 12" fill="none">
    <rect x="0.5" y="0.5" width="22" height="11" rx="3" stroke="currentColor" />
    <rect x="2" y="2" width="17" height="8" rx="1.5" fill="currentColor" />
    <rect x="24" y="4" width="2" height="4" rx="1" fill="currentColor" />
  </svg>
);
