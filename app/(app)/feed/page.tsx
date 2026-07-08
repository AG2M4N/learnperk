"use client";

// Watch feed — full-screen vertical YouTube/self-hosted shorts. The centered
// slide plays and reports progress to the server, which credits LP only once the
// (near-)full video has been watched. On credit, the LP flies into the wallet
// badge (top-right) — no blocking overlay.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useSession } from "@/app/providers";
import { YouTubePlayer } from "@/components/YouTubePlayer";
import { FileVideoPlayer } from "@/components/FileVideoPlayer";
import { CheckIcon, CoinIcon, PlayIcon, WarningIcon, YoutubeMark } from "@/components/icons";
import type { Video } from "@/lib/types";

export default function FeedPage() {
  const { creditPoints } = useSession();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [active, setActive] = useState(0);
  // Per-video watch fraction (0–1) and which videos have already paid out, so
  // each slide can show its own earn progress instead of silently doing nothing.
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [credited, setCredited] = useState<Record<string, boolean>>({});
  // Videos already earned (this or a prior session). Seeded from the server so
  // the "watched" mark survives navigating away to another tab and back.
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const lastSent = useRef<Record<string, number>>({});
  const deepLink = useRef<string | null>(null);

  useEffect(() => {
    deepLink.current = new URLSearchParams(window.location.search).get("v");
    api.getVideos().then((r) => {
      if (!r.videos) return;
      const watchedSet = new Set(r.watched ?? []);
      // The feed only surfaces fresh content: drop videos already watched (they
      // still live in Search). Exception: a video deep-linked from Search stays
      // so it can play even if it's been watched before.
      const ordered = [...r.videos].filter(
        (v) => !watchedSet.has(v.id) || v.id === deepLink.current,
      );
      setVideos(ordered);
      setWatched(watchedSet);
      const idx = ordered.findIndex((v) => v.id === deepLink.current);
      if (idx > 0) setActive(idx);
    });
  }, []);

  useEffect(() => {
    if (!videos || !deepLink.current) return;
    document.getElementById(`slide-${deepLink.current}`)?.scrollIntoView();
  }, [videos]);

  async function report(v: Video, cur: number, dur: number, playing: boolean, rate: number) {
    // At >1× the fast-forwarded progress doesn't count toward the bar either, so
    // the on-screen fill matches the (withheld) reward.
    if (dur > 0 && rate <= 1.05) {
      setProgress((p) => ({ ...p, [v.id]: Math.max(p[v.id] ?? 0, Math.min(1, cur / dur)) }));
    }
    const last = lastSent.current[v.id] ?? 0;
    // Throttle while playing, but always flush on pause/end so a full watch lands.
    if (playing && cur - last < 1.5) return;
    lastSent.current[v.id] = cur;
    const r = await api.watch(v.id, cur, dur, rate);
    if (r && !r.error && r.creditedNow > 0) {
      creditPoints(r.lpBalance, r.lpEarnedSession, r.creditedNow);
      setCredited((c) => ({ ...c, [v.id]: true }));
      setWatched((w) => new Set(w).add(v.id));
    }
  }

  if (!videos) {
    return <div className="min-h-0 w-full flex-1 bg-neutral-950 shimmer" />;
  }

  if (videos.length === 0) {
    return (
      <div className="grid min-h-0 flex-1 place-items-center bg-black px-8 text-center">
        <div>
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-lp/15">
            <CheckIcon className="h-7 w-7 text-lp" />
          </div>
          <h2 className="text-lg font-semibold">You&apos;re all caught up</h2>
          <p className="mt-1.5 text-sm text-white/50">
            You&apos;ve watched everything in your feed. Browse more in Search or check back later.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="snap-y-feed min-h-0 flex-1 overflow-y-scroll bg-black no-scrollbar">
      {videos.map((v, i) => (
        <Slide
          key={v.id}
          v={v}
          active={i === active}
          fraction={progress[v.id] ?? 0}
          earned={!!credited[v.id] || watched.has(v.id)}
          freshCredit={!!credited[v.id]}
          onVisible={() => setActive(i)}
          onProgress={(cur, dur, playing, rate) => report(v, cur, dur, playing, rate)}
        />
      ))}
    </div>
  );
}

function Slide({
  v,
  active,
  fraction,
  earned,
  freshCredit,
  onVisible,
  onProgress,
}: {
  v: Video;
  active: boolean;
  fraction: number;
  earned: boolean;
  freshCredit: boolean;
  onVisible: () => void;
  onProgress: (cur: number, dur: number, playing: boolean, rate: number) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  // Current playback speed for this slide. >1× warns the rider and blocks credit.
  const rateRef = useRef(1);
  const [rate, setRate] = useState(1);
  const applyRate = (r: number) => {
    if (r > 0 && r !== rateRef.current) {
      rateRef.current = r;
      setRate(r);
    }
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.intersectionRatio > 0.6 && onVisible()),
      { threshold: [0.6] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);

  return (
    <section id={`slide-${v.id}`} ref={ref} className="snap-slide relative h-full w-full bg-black">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 to-black" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={v.poster}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-80"
        onError={(e) => (e.currentTarget.style.display = "none")}
      />
      {active &&
        (v.source === "file" ? (
          <FileVideoPlayer
            src={v.url}
            videoId={v.id}
            active
            onProgress={(c, d, p, r) => {
              applyRate(r);
              onProgress(c, d, p, r);
            }}
          />
        ) : (
          <YouTubePlayer
            videoId={v.url}
            active
            onRate={applyRate}
            onProgress={(c, d, p) => onProgress(c, d, p, rateRef.current)}
          />
        ))}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black via-black/60 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-4 pb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {v.source === "file" ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-[11px] font-semibold text-white ring-1 ring-white/15">
              <PlayIcon className="h-3 w-3 text-lp" /> Self-hosted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-1 text-[11px] font-semibold text-white">
              <YoutubeMark className="h-3.5 w-3.5" /> YouTube
            </span>
          )}
          <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-white/90 ring-1 ring-white/15">
            {v.category}
          </span>
          {earned && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              <CheckIcon className="h-3.5 w-3.5" /> Watched
            </span>
          )}
        </div>
        <h2 className="max-w-[80%] text-lg font-semibold leading-snug">{v.title}</h2>

        {rate > 1 && !earned && (
          <div className="animate-nudge mt-3 flex items-start gap-2 rounded-xl bg-amber-500 px-3.5 py-2.5 text-black">
            <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-[13px] font-bold leading-snug">
              Playing at {rate}× — watch at normal speed to earn your +{v.lpReward} LP.
              Fast-forwarded time doesn&apos;t count.
            </p>
          </div>
        )}

        <EarnStatus reward={v.lpReward} fraction={fraction} earned={earned} freshCredit={freshCredit} />
      </div>
    </section>
  );
}

// Live earn feedback: a bar that fills toward a full watch, with a gentle nudge
// once they pass 80% ("almost there — finish to earn"). LP credits on full watch.
const NUDGE_AT = 0.8;
function EarnStatus({
  reward,
  fraction,
  earned,
  freshCredit,
}: {
  reward: number;
  fraction: number;
  earned: boolean;
  freshCredit: boolean;
}) {
  const pct = earned ? 100 : Math.round(fraction * 100);
  const nudging = !earned && fraction >= NUDGE_AT;
  return (
    <div className="mt-4 max-w-[88%]">
      {nudging ? (
        // Loud, moving call-to-action so the user actually notices they're close.
        <div className="animate-nudge mb-2 inline-flex items-center rounded-full bg-lp px-3.5 py-1.5 text-[13px] font-bold text-black">
          Almost there — finish to earn +{reward} LP!
        </div>
      ) : (
        <div className="mb-1.5 flex items-center justify-between text-sm font-semibold">
          <span className={`inline-flex items-center gap-1.5 ${earned ? "text-emerald-400" : "text-lp"}`}>
            {earned ? <CheckIcon className="h-5 w-5" /> : <CoinIcon className="h-5 w-5" />}
            {earned
              ? freshCredit
                ? `+${reward} LP earned`
                : `+${reward} LP · already earned`
              : `+${reward} LP`}
          </span>
          {!earned && (
            <span className="text-xs font-medium text-white/50">Watch the full video to earn</span>
          )}
        </div>
      )}
      <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/15 ${nudging ? "ring-1 ring-lp/40" : ""}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            earned ? "bg-emerald-400" : "bg-lp"
          } ${nudging ? "shadow-[0_0_10px_2px_rgba(245,166,35,0.7)]" : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
