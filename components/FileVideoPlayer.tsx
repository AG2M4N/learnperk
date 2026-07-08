"use client";

// Plays a self-hosted video (signed Supabase Storage URL) and reports playback
// position so the server can credit LP at 80% — same contract as YouTubePlayer.
// Signed Storage URLs expire (~15 min); if the URL has gone stale and the media
// fails to load, we fetch a fresh signed URL for this video and resume.
import { useEffect, useRef } from "react";
import { api } from "@/lib/client";

export function FileVideoPlayer({
  src,
  videoId,
  active,
  onProgress,
}: {
  src: string;
  videoId: string;
  active: boolean;
  onProgress?: (currentSec: number, durationSec: number, playing: boolean, rate: number) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  // Recover from an expired/invalidated signed URL: re-sign and resume from the
  // same position. Capped so a genuinely broken asset can't loop forever.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let attempts = 0;
    let busy = false;
    const onError = async () => {
      if (busy || attempts >= 2) return;
      busy = true;
      attempts += 1;
      const r = await api.getVideo(videoId).catch(() => null);
      busy = false;
      const fresh = r?.video?.url;
      if (fresh && fresh !== el.src) {
        const at = el.currentTime || 0;
        el.src = fresh;
        el.load();
        el.currentTime = at;
        if (active) el.play().catch(() => { el.muted = true; el.play().catch(() => {}); });
      }
    };
    el.addEventListener("error", onError, true);
    return () => el.removeEventListener("error", onError, true);
  }, [videoId, active]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const emit = () =>
      progressRef.current?.(el.currentTime, el.duration || 0, !el.paused, el.playbackRate);
    // On end, report the true final position (playing=false) so a full watch
    // credits even if the last timeupdate was throttled.
    const emitEnded = () =>
      progressRef.current?.(el.duration || 0, el.duration || 0, false, el.playbackRate);
    el.addEventListener("timeupdate", emit);
    el.addEventListener("pause", emit);
    el.addEventListener("ratechange", emit);
    el.addEventListener("ended", emitEnded);
    return () => {
      el.removeEventListener("timeupdate", emit);
      el.removeEventListener("pause", emit);
      el.removeEventListener("ratechange", emit);
      el.removeEventListener("ended", emitEnded);
    };
  }, []);

  // Play when the slide is centered, pause when it leaves. Browsers block
  // autoplay with sound until the user has interacted, so if the first attempt
  // is rejected we retry muted (always allowed) rather than sitting paused.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active) {
      el.play().catch(() => {
        el.muted = true;
        el.play().catch(() => {});
      });
    } else {
      el.pause();
    }
  }, [active]);

  return (
    <video
      ref={ref}
      src={src}
      autoPlay
      playsInline
      controls
      preload="auto"
      className="absolute inset-0 h-full w-full bg-black object-contain"
    />
  );
}
