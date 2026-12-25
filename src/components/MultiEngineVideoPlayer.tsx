"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export type PlayerEngineMode =
  | "auto"
  | "hls-proxy"
  | "shaka-dash"
  | "dashjs-dash"
  | "native-mp4";

export interface QualityOption {
  value: string;
  label: string;
  height?: number;
}

interface MultiEngineVideoPlayerProps {
  lectureId?: string;
  batchId?: string;
  title: string;
  durationLabel?: string;
  hlsUrl?: string;
  mpdUrl?: string;
  fallbackUrl?: string;
  initialEngine?: PlayerEngineMode;
  compact?: boolean;
}

declare global {
  interface Window {
    Hls?: {
      isSupported: () => boolean;
      Events: Record<string, string>;
      new (config?: Record<string, unknown>): {
        loadSource: (url: string) => void;
        attachMedia: (el: HTMLVideoElement) => void;
        on: (event: string, cb: (_ev: string, data: unknown) => void) => void;
        destroy: () => void;
        levels: { height?: number; bitrate?: number }[];
        currentLevel: number;
        startLevel: number;
      };
    };
    shaka?: {
      polyfill?: { installAll: () => void };
      Player: {
        new (): {
          attach: (el: HTMLVideoElement) => Promise<void>;
          load: (url: string, startTime?: number | null, mime?: string) => Promise<void>;
          destroy: () => Promise<void>;
          configure: (cfg: Record<string, unknown>) => void;
          getVariantTracks: () => {
            id: number;
            height?: number;
            bandwidth?: number;
            active?: boolean;
          }[];
          selectVariantTrack: (track: unknown, clearBuffer?: boolean) => void;
          addEventListener: (ev: string, cb: () => void) => void;
        };
      };
    };
    dashjs?: {
      MediaPlayer: {
        events: Record<string, string>;
        (): {
          create: () => {
            initialize: (el: HTMLVideoElement, url: string, autoPlay?: boolean) => void;
            on: (ev: string, cb: (e: unknown) => void) => void;
            reset: () => void;
            getBitrateInfoListFor: (type: string) => {
              qualityIndex: number;
              height?: number;
              bitrate?: number;
            }[];
            setQualityFor: (type: string, idx: number) => void;
            updateSettings: (settings: Record<string, unknown>) => void;
          };
        };
      };
    };
  }
}

const scriptPromises: Record<string, Promise<boolean>> = {};

function loadVendorScript(src: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (src in scriptPromises) return scriptPromises[src];
  scriptPromises[src] = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
  return scriptPromises[src];
}

function toBase64UrlClient(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function toDashProxyUrl(mpdUrl: string): string {
  try {
    const parsed = new URL(mpdUrl);
    const dir = `${parsed.origin}${parsed.pathname.slice(0, parsed.pathname.lastIndexOf("/") + 1)}`;
    const file = parsed.pathname.slice(parsed.pathname.lastIndexOf("/") + 1) || "manifest.mpd";
    return `/api/dash-proxy/${toBase64UrlClient(dir)}/${file}${parsed.search}`;
  } catch {
    return mpdUrl;
  }
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function MultiEngineVideoPlayer({
  lectureId = "",
  batchId = "",
  title,
  durationLabel = "",
  hlsUrl = "",
  mpdUrl = "",
  fallbackUrl = "",
  initialEngine = "auto",
  compact = false,
}: MultiEngineVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<InstanceType<NonNullable<typeof window.Hls>> | null>(null);
  const shakaRef = useRef<InstanceType<NonNullable<typeof window.shaka>["Player"]> | null>(null);
  const dashRef = useRef<ReturnType<ReturnType<NonNullable<typeof window.dashjs>["MediaPlayer"]>["create"]> | null>(null);
  const playTokenRef = useRef(0);
  const resumeTimeRef = useRef(0);

  const [engineMode, setEngineMode] = useState<PlayerEngineMode>(initialEngine);
  const [activeEngineLabel, setActiveEngineLabel] = useState("Initializing...");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [speed, setSpeed] = useState(1);
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [selectedQuality, setSelectedQuality] = useState("-1");
  const [copied, setCopied] = useState(false);

  const cleanupPlayers = useCallback(async () => {
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // ignore
      }
      hlsRef.current = null;
    }
    if (shakaRef.current) {
      try {
        await shakaRef.current.destroy();
      } catch {
        // ignore
      }
      shakaRef.current = null;
    }
    if (dashRef.current) {
      try {
        dashRef.current.reset();
      } catch {
        // ignore
      }
      dashRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute("src");
      videoRef.current.load();
    }
  }, []);

  // Load saved resume position
  useEffect(() => {
    if (!lectureId) return;
    try {
      const localRaw = localStorage.getItem(`pw_watch_progress_${lectureId}`);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed?.currentTime > 5) resumeTimeRef.current = Number(parsed.currentTime);
      }
    } catch {
      // ignore
    }
    fetch(`/api/progress?lectureId=${encodeURIComponent(lectureId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.progress?.currentTime > 5) {
          resumeTimeRef.current = Math.max(resumeTimeRef.current, Number(d.progress.currentTime));
        }
      })
      .catch(() => {});
  }, [lectureId]);

  // Periodically save watch progress
  useEffect(() => {
    if (!lectureId) return;
    const interval = setInterval(() => {
      const vid = videoRef.current;
      if (!vid || vid.paused || !Number.isFinite(vid.currentTime) || vid.currentTime < 3) return;
      const cur = Math.floor(vid.currentTime);
      const dur = Number.isFinite(vid.duration) ? Math.floor(vid.duration) : 0;
      try {
        localStorage.setItem(
          `pw_watch_progress_${lectureId}`,
          JSON.stringify({ currentTime: cur, duration: dur }),
        );
      } catch {
        // ignore
      }
      fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId, batchId, title, currentTime: cur, duration: dur }),
      }).catch(() => {});
    }, 8000);
    return () => clearInterval(interval);
  }, [lectureId, batchId, title]);

  const startPlayback = useCallback(
    async (mode: PlayerEngineMode) => {
      const token = ++playTokenRef.current;
      const vid = videoRef.current;
      if (!vid) return;

      setLoading(true);
      setErrorMsg("");
      setQualities([]);
      setSelectedQuality("-1");
      await cleanupPlayers();
      if (token !== playTokenRef.current) return;

      const tryHls = async (url: string, label: string): Promise<boolean> => {
        if (!url) return false;
        const ok = await loadVendorScript("/vendor/hls.min.js");
        if (!ok || !window.Hls || token !== playTokenRef.current) return false;
        if (!window.Hls.isSupported()) {
          if (vid.canPlayType("application/vnd.apple.mpegurl")) {
            vid.src = url;
            setActiveEngineLabel(`${label} (Native)`);
            setLoading(false);
            return true;
          }
          return false;
        }

        return new Promise((resolve) => {
          let settled = false;
          const HlsCtor = window.Hls!;
          const hls = new HlsCtor({
            enableWorker: true,
            enableSoftwareAES: true,
            startPosition: resumeTimeRef.current > 5 ? resumeTimeRef.current : -1,
          });
          hlsRef.current = hls;

          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve(false);
            }
          }, 12000);

          hls.on(HlsCtor.Events.MANIFEST_PARSED, (_ev, data) => {
            if (token !== playTokenRef.current) return;
            clearTimeout(timer);
            settled = true;
            setActiveEngineLabel(label);
            setLoading(false);

            const parsedData = data as { levels?: { height?: number; bitrate?: number }[] };
            const levels = parsedData?.levels || hls.levels || [];
            const opts: QualityOption[] = [];
            const seenH = new Set<number>();
            levels.forEach((lvl, idx) => {
              const h = Number(lvl.height || 0);
              if (h > 0 && !seenH.has(h)) {
                seenH.add(h);
                opts.push({ value: String(idx), label: `${h}p`, height: h });
              }
            });
            opts.sort((a, b) => (b.height || 0) - (a.height || 0));
            setQualities(opts);
            vid.playbackRate = speed;
            vid.play().catch(() => {});
            resolve(true);
          });

          hls.on(HlsCtor.Events.ERROR, (_ev, errData) => {
            const err = errData as { fatal?: boolean };
            if (err?.fatal && !settled) {
              clearTimeout(timer);
              settled = true;
              resolve(false);
            }
          });

          hls.attachMedia(vid);
          hls.loadSource(url);
        });
      };

      const tryShakaDash = async (rawMpd: string): Promise<boolean> => {
        if (!rawMpd) return false;
        const ok = await loadVendorScript("/vendor/shaka-player.compiled.js");
        if (!ok || !window.shaka?.Player || token !== playTokenRef.current) return false;
        try {
          window.shaka.polyfill?.installAll();
          const player = new window.shaka.Player();
          shakaRef.current = player;
          await player.attach(vid);
          const proxiedMpd = toDashProxyUrl(rawMpd);
          await player.load(proxiedMpd, null, "application/dash+xml");
          if (token !== playTokenRef.current) return false;

          setActiveEngineLabel("MPEG-DASH (Shaka Player)");
          setLoading(false);

          const seen = new Set<number>();
          const opts: QualityOption[] = [];
          player
            .getVariantTracks()
            .filter((t) => t.height)
            .sort((a, b) => (b.height || 0) - (a.height || 0))
            .forEach((t) => {
              if (t.height && !seen.has(t.height)) {
                seen.add(t.height);
                opts.push({ value: String(t.height), label: `${t.height}p`, height: t.height });
              }
            });
          setQualities(opts);
          if (resumeTimeRef.current > 5) vid.currentTime = resumeTimeRef.current;
          vid.playbackRate = speed;
          vid.play().catch(() => {});
          return true;
        } catch (err) {
          console.warn("Shaka DASH failed:", err);
          return false;
        }
      };

      const tryDashJs = async (rawMpd: string): Promise<boolean> => {
        if (!rawMpd) return false;
        const ok = await loadVendorScript("/vendor/dash.all.min.js");
        if (!ok || !window.dashjs?.MediaPlayer || token !== playTokenRef.current) return false;
        return new Promise((resolve) => {
          let settled = false;
          try {
            const player = window.dashjs!.MediaPlayer().create();
            dashRef.current = player;
            const ev = window.dashjs!.MediaPlayer.events;
            const timer = setTimeout(() => {
              if (!settled) {
                settled = true;
                resolve(false);
              }
            }, 12000);

            player.on(ev.STREAM_INITIALIZED, () => {
              if (token !== playTokenRef.current) return;
              clearTimeout(timer);
              settled = true;
              setActiveEngineLabel("MPEG-DASH (Dash.js)");
              setLoading(false);

              const bitrates = player.getBitrateInfoListFor("video") || [];
              const opts: QualityOption[] = bitrates
                .map((b) => ({
                  value: String(b.qualityIndex),
                  label: b.height ? `${b.height}p` : `${Math.round((b.bitrate || 0) / 1000)} kbps`,
                  height: Number(b.height || 0),
                }))
                .sort((a, b) => (b.height || 0) - (a.height || 0));
              setQualities(opts);
              vid.playbackRate = speed;
              vid.play().catch(() => {});
              resolve(true);
            });

            player.on(ev.ERROR, () => {
              if (!settled) {
                clearTimeout(timer);
                settled = true;
                resolve(false);
              }
            });

            player.initialize(vid, toDashProxyUrl(rawMpd), true);
          } catch {
            resolve(false);
          }
        });
      };

      const tryNativeMp4 = async (mp4Url: string): Promise<boolean> => {
        if (!mp4Url) return false;
        return new Promise((resolve) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve(false);
            }
          }, 9000);

          const onReady = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            setActiveEngineLabel("Native MP4");
            setLoading(false);
            if (resumeTimeRef.current > 5) vid.currentTime = resumeTimeRef.current;
            vid.playbackRate = speed;
            vid.play().catch(() => {});
            resolve(true);
          };

          const onErr = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(false);
          };

          vid.addEventListener("canplay", onReady, { once: true });
          vid.addEventListener("error", onErr, { once: true });
          vid.src = mp4Url;
          vid.load();
        });
      };

      let played = false;
      if (mode === "shaka-dash") {
        played = await tryShakaDash(mpdUrl);
        if (!played) played = await tryDashJs(mpdUrl);
      } else if (mode === "dashjs-dash") {
        played = await tryDashJs(mpdUrl);
        if (!played) played = await tryShakaDash(mpdUrl);
      } else if (mode === "native-mp4") {
        played = await tryNativeMp4(fallbackUrl);
      } else if (mode === "hls-proxy") {
        const proxiedHls = hlsUrl ? `/api/stream-proxy?url=${encodeURIComponent(hlsUrl)}` : "";
        played = await tryHls(proxiedHls, "HLS Stream (Proxy)");
        if (!played && hlsUrl) played = await tryHls(hlsUrl, "HLS Stream (Direct)");
      } else {
        // Auto mode: HLS Proxy -> HLS Direct -> DASH Shaka -> DASH Dash.js -> Native MP4
        if (hlsUrl) {
          played = await tryHls(`/api/stream-proxy?url=${encodeURIComponent(hlsUrl)}`, "HLS.js (Proxy)");
          if (!played && token === playTokenRef.current) {
            await cleanupPlayers();
            played = await tryHls(hlsUrl, "HLS.js (Direct)");
          }
        }
        if (!played && mpdUrl && token === playTokenRef.current) {
          await cleanupPlayers();
          played = await tryShakaDash(mpdUrl);
        }
        if (!played && mpdUrl && token === playTokenRef.current) {
          await cleanupPlayers();
          played = await tryDashJs(mpdUrl);
        }
        if (!played && fallbackUrl && token === playTokenRef.current) {
          await cleanupPlayers();
          played = await tryNativeMp4(fallbackUrl);
        }
      }

      if (!played && token === playTokenRef.current) {
        setLoading(false);
        setActiveEngineLabel("Playback Unavailable");
        setErrorMsg("Unable to load stream in current engine. Try switching to DASH or MP4 below.");
      }
    },
    [cleanupPlayers, fallbackUrl, hlsUrl, mpdUrl, speed],
  );

  useEffect(() => {
    startPlayback(engineMode);
    return () => {
      playTokenRef.current += 1;
      cleanupPlayers();
    };
  }, [engineMode, startPlayback, cleanupPlayers]);

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (videoRef.current) videoRef.current.playbackRate = nextSpeed;
  };

  const handleQualityChange = (val: string) => {
    setSelectedQuality(val);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = val === "-1" ? -1 : Number(val);
    } else if (shakaRef.current) {
      if (val === "-1") {
        shakaRef.current.configure({ abr: { enabled: true } });
      } else {
        const targetH = Number(val);
        const match = shakaRef.current
          .getVariantTracks()
          .filter((t) => t.height === targetH)
          .sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0))[0];
        if (match) {
          shakaRef.current.configure({ abr: { enabled: false } });
          shakaRef.current.selectVariantTrack(match, true);
        }
      }
    } else if (dashRef.current) {
      if (val === "-1") {
        dashRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: true } } },
        });
      } else {
        dashRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: false } } },
        });
        dashRef.current.setQualityFor("video", Number(val));
      }
    }
  };

  const skipSeconds = (delta: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime + delta);
    }
  };

  const activeUrlForCopy =
    engineMode === "shaka-dash" || engineMode === "dashjs-dash"
      ? mpdUrl || hlsUrl || fallbackUrl
      : hlsUrl || mpdUrl || fallbackUrl;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeUrlForCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full flex flex-col bg-[#060b16] rounded-xl overflow-hidden border border-[var(--border)]">
      <div className={`relative w-full bg-black ${compact ? "aspect-video" : "aspect-video max-h-[72vh]"}`}>
        <video
          ref={videoRef}
          controls
          playsInline
          className="w-full h-full object-contain bg-black"
        />
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-3 pointer-events-none">
            <div className="w-10 h-10 rounded-full border-3 border-white/20 border-t-blue-500 animate-spin" />
            <span className="text-sm text-slate-300">Loading lecture stream...</span>
          </div>
        )}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center gap-3">
            <p className="text-sm text-red-400 max-w-md">{errorMsg}</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {mpdUrl && (
                <button
                  type="button"
                  onClick={() => setEngineMode("shaka-dash")}
                  className="btn btn-primary"
                >
                  Try MPEG-DASH (Shaka)
                </button>
              )}
              {fallbackUrl && (
                <button
                  type="button"
                  onClick={() => setEngineMode("native-mp4")}
                  className="btn btn-secondary"
                >
                  Try MP4 Fallback
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Player Controls & Engine Bar */}
      <div className="p-3 bg-[var(--surface)] border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-1 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30 font-semibold">
            {activeEngineLabel}
          </span>
          {durationLabel && <span className="text-[var(--text-muted)]">{durationLabel}</span>}
          <button
            type="button"
            onClick={() => skipSeconds(-10)}
            className="px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
          >
            -10s
          </button>
          <button
            type="button"
            onClick={() => skipSeconds(10)}
            className="px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
          >
            +10s
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Stream Engine Switcher (HLS vs MPEG-DASH) */}
          <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Stream:</span>
            <select
              value={engineMode}
              onChange={(e) => setEngineMode(e.target.value as PlayerEngineMode)}
              className="bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-main)] rounded px-2 py-1"
            >
              <option value="auto">Auto (HLS + DASH)</option>
              {hlsUrl && <option value="hls-proxy">HLS (.m3u8)</option>}
              {mpdUrl && <option value="shaka-dash">DASH Shaka (.mpd)</option>}
              {mpdUrl && <option value="dashjs-dash">DASH Dash.js (.mpd)</option>}
              {fallbackUrl && <option value="native-mp4">Direct MP4</option>}
            </select>
          </label>

          {/* Quality Selector */}
          <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Quality:</span>
            <select
              value={selectedQuality}
              onChange={(e) => handleQualityChange(e.target.value)}
              className="bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-main)] rounded px-2 py-1"
            >
              <option value="-1">Auto</option>
              {qualities.map((q) => (
                <option key={q.value} value={q.value}>
                  {q.label}
                </option>
              ))}
            </select>
          </label>

          {/* Speed */}
          <div className="flex items-center gap-1">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSpeedChange(s)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  speed === s
                    ? "bg-[var(--primary)] border-[var(--primary)] text-white font-bold"
                    : "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)]"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="px-2.5 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
          >
            {copied ? "Copied!" : "Copy URL"}
          </button>

          {fallbackUrl && (
            <a
              href={fallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold no-underline"
            >
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
