"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { api } from "@/lib/client";
import { useSession } from "@/app/providers";
import { CoinIcon, ExitIcon, UserIcon } from "@/components/icons";

export default function ProfilePage() {
  const { session } = useSession();
  const [email, setEmail] = useState<string>("");

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  async function signOut() {
    await api.endSession().catch(() => {});
    await createClient().auth.signOut();
    // Back to the GVB host screen — a full navigation resets client state so the
    // mock shows "Learn & earn" again (one-time sign-on starts fresh).
    window.location.assign("/gvb");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <header className="z-20 shrink-0 bg-black/85 px-4 py-4 backdrop-blur-xl">
        <h1 className="text-lg font-semibold">Profile</h1>
      </header>

      <main className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 no-scrollbar">
        <section className="flex items-center gap-4 rounded-3xl bg-neutral-900 p-5 ring-1 ring-white/5">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-black">
            <UserIcon className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{session?.name ?? "Commuter"}</p>
            <p className="truncate text-sm text-white/45">{email}</p>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <Stat label="LP balance" value={`${session?.lpBalance ?? 0}`} accent />
          <Stat label="Earned this session" value={`+${session?.lpEarnedSession ?? 0}`} />
        </section>

        <section className="overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/5">
          <Row label="Watch &amp; earn" href="/feed" />
          <Row label="Redeem rewards" href="/offers" />
          <Row label="Wallet &amp; history" href="/wallet" />
        </section>

        <button
          onClick={signOut}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 py-4 text-sm font-semibold text-white/80"
        >
          <ExitIcon className="h-5 w-5" /> Sign out
        </button>
      </main>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ring-white/5 ${accent ? "bg-lp/10" : "bg-neutral-900"}`}>
      <p className="inline-flex items-center gap-1.5 text-xl font-bold">
        {accent && <CoinIcon className="h-5 w-5 text-lp" />}
        {value}
      </p>
      <p className="mt-1 text-xs text-white/45">{label}</p>
    </div>
  );
}

function Row({ label, href }: { label: string; href: string }) {
  return (
    <a href={href} className="flex items-center justify-between border-b border-white/5 px-4 py-3.5 text-sm last:border-0">
      <span dangerouslySetInnerHTML={{ __html: label }} />
      <span className="text-white/30">›</span>
    </a>
  );
}
