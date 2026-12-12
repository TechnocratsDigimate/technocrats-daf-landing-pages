"use client";

import { useEffect, useRef, useState } from "react";

const SRC = "/assets/tdx/motion/partnership-benchmark.mp4";
const POSTER = "/assets/tdx/motion/partnership-benchmark-poster-960.webp";

/**
 * Supplied six-second motion study (TDX-06, no audio track).
 * - Static poster: a lazy <img>, so it also shows without JavaScript and costs nothing above the fold.
 * - Lazy video: the source is attached 300px before the figure reaches the viewport; preload="none" until then.
 * - Muted, inline, looping playback only while at least 35% is inside the real viewport; paused when scrolled away
 *   or the tab is hidden. The preload margin never starts playback.
 * - Reduced motion: never autoplays; the poster stays until the visitor presses Play (plays once).
 * - A visible Pause/Play button satisfies WCAG 2.2.2 for motion that lasts over five seconds.
 */
export function PartnershipMotion() {
  const ref = useRef<HTMLVideoElement>(null);
  const figure = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const userPaused = useRef(false);
  const inView = useRef(false);
  const wantPlay = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Two observers with different jobs:
  // 1. Preload: a 300px margin attaches the source shortly before the figure scrolls in. It never starts playback.
  // 2. Playback: no margin, so it measures the real viewport. Plays only when at least 35% of the figure is on screen.
  useEffect(() => {
    const el = figure.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          preload.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );
    preload.observe(el);
    return () => preload.disconnect();
  }, []);

  useEffect(() => {
    const el = figure.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const visible = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry.isIntersecting && entry.intersectionRatio >= 0.35;
        const v = ref.current;
        if (!v || !v.currentSrc) return;
        if (!inView.current) v.pause();
        else if (!reduced && !userPaused.current && !document.hidden) v.play().catch(() => {});
      },
      { threshold: [0, 0.35] }
    );
    visible.observe(el);
    const onVisibility = () => {
      const v = ref.current;
      if (!v) return;
      if (document.hidden) v.pause();
      else if (inView.current && !reduced && !userPaused.current && v.currentSrc) v.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { visible.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [reduced]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // set the property: React does not reliably render the muted attribute
    if (!near) return;
    if (wantPlay.current) {
      wantPlay.current = false;
      v.play().catch(() => {});
    } else if (reduced) v.pause();
    else if (inView.current && !userPaused.current && !document.hidden) v.play().catch(() => {});
  }, [near, reduced]);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (!near) {
      userPaused.current = false;
      wantPlay.current = true;
      setNear(true);
      return;
    }
    if (v.paused) {
      userPaused.current = false;
      v.play().catch(() => {});
    } else {
      userPaused.current = true;
      v.pause();
    }
  }

  return (
    <figure className="mt-12" ref={figure}>
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-tdx-night">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          decoding="async"
          height={540}
          loading="lazy"
          src={POSTER}
          width={960}
        />
        <video
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
          disablePictureInPicture
          height={720}
          loop={!reduced}
          muted
          onEnded={() => setPlaying(false)}
          onPause={() => setPlaying(false)}
          onPlaying={() => setPlaying(true)}
          playsInline
          preload="none"
          ref={ref}
          src={near ? SRC : undefined}
          tabIndex={-1}
          width={1280}
        />
        <button
          aria-describedby="partnership-motion-caption"
          className="absolute bottom-3 right-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-tdx-ink/80 px-4 text-[13px] font-medium text-white backdrop-blur transition hover:bg-tdx-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tdx-signal"
          onClick={toggle}
          type="button"
        >
          <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
          {playing ? "Pause motion" : "Play motion"}
        </button>
      </div>
      <figcaption className="mt-3 text-[13px] text-tdx-mute" id="partnership-motion-caption">
        Built to work together: two structures locked by one red keystone. Six-second motion study, no sound.
      </figcaption>
    </figure>
  );
}
