"use client";

// Search / browse the video catalogue. Filter by text + category; tapping a
// result deep-links into the feed (/feed?v=id) and opens that video.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { CheckIcon, CoinIcon, PlayIcon, SearchIcon } from "@/components/icons";
import type { Video } from "@/lib/types";

export default function SearchPage() {
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    api.getVideos().then((r) => {
      if (!r.videos) return;
      setVideos(r.videos);
      setWatched(new Set(r.watched ?? []));
      setCategories(r.categories ?? []);
    });
  }, []);

  const results = useMemo(() => {
    if (!videos) return [];
    const needle = q.trim().toLowerCase();
    return videos.filter((v) => {
      const matchesCat = cat === "All" || v.category.toLowerCase() === cat.toLowerCase();
      const matchesText =
        !needle ||
        v.title.toLowerCase().includes(needle) ||
        v.category.toLowerCase().includes(needle);
      return matchesCat && matchesText;
    });
  }, [videos, q, cat]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <header className="z-20 shrink-0 bg-black/85 px-4 pb-3 pt-4 backdrop-blur-xl">
        <h1 className="mb-3 inline-flex items-center gap-2 text-lg font-semibold">
          <SearchIcon className="h-5 w-5 text-lp" /> Search videos
        </h1>
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 focus-within:border-lp/60">
          <SearchIcon className="h-5 w-5 text-white/40" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by title or topic…"
            className="w-full bg-transparent text-[15px] text-white placeholder:text-white/30 outline-none"
          />
          {q && (
            <button onClick={() => setQ("")} className="text-white/40" aria-label="Clear">
              ✕
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {/* Skill sits right after All; remaining categories keep their order. */}
          {["All", ...[...categories].sort((a, b) => (a === "Skill" ? -1 : b === "Skill" ? 1 : 0))].map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                cat === c ? "bg-lp text-black" : "bg-white/[0.06] text-white/60"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto px-4 pb-6 pt-3">
        {!videos ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-[84px] rounded-2xl bg-white/[0.04] shimmer" />
          ))
        ) : results.length === 0 ? (
          <div className="mt-20 text-center text-white/40">
            <SearchIcon className="mx-auto h-10 w-10 text-white/20" />
            <p className="mt-3 text-sm">No videos match “{q}”.</p>
          </div>
        ) : (
          results.map((v) => <ResultRow key={v.id} v={v} watched={watched.has(v.id)} />)
        )}
      </div>
    </div>
  );
}

function ResultRow({ v, watched }: { v: Video; watched: boolean }) {
  return (
    <Link
      href={`/feed?v=${v.id}`}
      className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2.5 ring-1 ring-white/5 transition active:scale-[0.99]"
    >
      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={v.poster}
          alt=""
          className="h-full w-full object-cover"
          onError={(e) => (e.currentTarget.style.visibility = "hidden")}
        />
        <span className="absolute inset-0 grid place-items-center bg-black/20">
          <PlayIcon className="h-6 w-6 text-white/90" />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[15px] font-semibold">{v.title}</h3>
        <p className="text-xs text-white/40">{v.category}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-lp">
            <CoinIcon className="h-4 w-4" /> +{v.lpReward} LP
          </span>
          {watched && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <CheckIcon className="h-3 w-3" /> Watched
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
