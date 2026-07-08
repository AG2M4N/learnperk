"use client";

// Wraps the YouTube IFrame Player API. Reports playback position so the server
// can compute watch time and gate LP at 80%. Plays only while `active`.
import { useEffect, useRef } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function YouTubePlayer({
  videoId,
  active,
  onProgress,
  onRate,
}: {
  videoId: string;
  active: boolean;
  onProgress?: (currentSec: number, durationSec: number, playing: boolean) => void;
  // Fires with the current playback rate (1 = normal, 1.5/2 = sped up) on ready
  // and whenever the viewer changes speed, so the feed can warn + gate rewards.
  onRate?: (rate: number) => void;
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  const rateRef = useRef(onRate);
  rateRef.current = onRate;

  useEffect(() => {
    let cancelled = false;

    const waitForApi = () =>
      new Promise<any>((resolve) => {
        if (window.YT?.Player) return resolve(window.YT);
        const iv = setInterval(() => {
          if (window.YT?.Player) {
            clearInterval(iv);
            resolve(window.YT);
          }
        }, 150);
      });

    waitForApi().then((YT) => {
      if (cancelled || !holderRef.current) return;
      playerRef.current = new YT.Player(holderRef.current, {
        videoId,
        playerVars: {
          autoplay: active ? 1 : 0,
          playsinline: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: (e: any) => rateRef.current?.(e.target?.getPlaybackRate?.() ?? 1),
          onPlaybackRateChange: (e: any) => rateRef.current?.(e.data),
          onStateChange: (e: any) => {
            const playing = e.data === 1; // YT.PlayerState.PLAYING
            const pl = playerRef.current;
            const emit = (p: boolean) =>
              pl?.getCurrentTime &&
              progressRef.current?.(pl.getCurrentTime(), pl.getDuration() || 0, p);
            if (playing && !pollRef.current) {
              pollRef.current = setInterval(() => emit(true), 1000);
            } else if (!playing && pollRef.current) {
              clearInterval(pollRef.current);
              pollRef.current = null;
              emit(false);
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (pollRef.current) clearInterval(pollRef.current);
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* ignore */
      }
    };
  }, [videoId]); // recreate only when the video changes

  // Play/pause as the slide enters/leaves view.
  useEffect(() => {
    const pl = playerRef.current;
    if (!pl) return;
    try {
      if (active) pl.playVideo?.();
      else pl.pauseVideo?.();
    } catch {
      /* ignore */
    }
  }, [active]);

  return (
    <div className="absolute inset-0">
      <div ref={holderRef} className="h-full w-full" />
    </div>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
