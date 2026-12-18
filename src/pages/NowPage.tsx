// @ts-nocheck
import React, { memo, useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Card } from "../components/Card";
import WavyProgress from "../components/WavyProgress";
import { materialIcon } from "../components/MaterialIcon";
import { BounceButton } from "../components/TechStack";
import { Badge } from "../components/Badge";
import { useTheme } from "../ThemeContext";
import { getImageThemeSeed } from "../utils/imageTheme";

const BuildIcon = materialIcon("terminal");
const LearnIcon = materialIcon("school");
const ListenIcon = materialIcon("headphones");
const MusicIcon = materialIcon("music_note");
const SearchIcon = materialIcon("search");
const ListIcon = materialIcon("chevron_right");
const RefreshIcon = materialIcon("refresh");
const ScheduleIcon = materialIcon("schedule");
const RadioIcon = materialIcon("radio");
const musicActionTransition = { type: "spring", stiffness: 700, damping: 32, mass: 0.35 };

interface TrackData {
  artist: string;
  name: string;
  album: string;
  url: string;
  image?: string;
  isNowPlaying: boolean;
  timestamp?: number | null;
  durationMs?: number | null;
  fetchedAt: number;
  prevScrobbleAt?: number | null;
}

const formatTime = (ms: number = 0) => {
  if (!ms || isNaN(ms) || ms < 0) return "0:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

const getRelativeTime = (timestampMs?: number | null) => {
  if (!timestampMs) return "Recently";
  const diffMs = Date.now() - timestampMs;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}d ago`;
};

const buildTrackKey = (track?: Partial<TrackData> | null) => {
  if (!track) return "";
  return `${(track.artist || "").trim().toLowerCase()}:::${(track.name || "").trim().toLowerCase()}`;
};

export const NowPage = memo(() => {
  return (
    <div className="max-w-6xl mx-auto space-y-10 md:space-y-16 pb-24">
      <header className="page-header flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 px-4 md:px-0">
        <div className="space-y-3 sm:space-y-4">
          <h2 className="page-title !text-5xl sm:!text-7xl md:!text-9xl font-expressive-bold italic">Now</h2>
          <p className="text-lg sm:text-xl md:text-2xl font-display font-medium text-[var(--on-surface-variant)] opacity-60 max-w-2xl leading-tight">
            What I'm currently building, learning, and listening to right now.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 px-4 md:px-0">
        <Card
          delay={0.1}
          innerClassName="p-5 sm:p-8 md:p-12 border-4 sm:border-6 border-[var(--outline-variant)] hover:border-[var(--secondary)] transition-all duration-300 flex flex-col justify-between min-h-[280px] sm:min-h-[360px] md:min-h-[450px] group/now rounded-[2rem] sm:rounded-[2.5rem]"
        >
          <div className="space-y-6 sm:space-y-10">
            <div className="space-y-4 sm:space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-3 sm:gap-4 text-2xl sm:text-4xl md:text-5xl font-display font-black tracking-tighter italic text-[var(--on-surface)] group-hover/now:translate-x-1 transition-transform duration-300">
                  <BuildIcon size={34} fill className="text-[var(--secondary)] shrink-0 sm:w-10 sm:h-10" />
                  Now Building
                </h3>
              </div>
            </div>
            <div className="space-y-4 sm:space-y-6 border-t-2 sm:border-t-3 border-[var(--outline-variant)] pt-6 sm:pt-10">
              <ul className="space-y-3 sm:space-y-4">
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--secondary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Helping the community and becoming more open to PRs and contributions
                </li>
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--secondary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Tinkering with personal base workflows and tools/scripts.
                </li>
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--secondary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Frequently updating and reworking stabbed.wtf for the best user experience i can possibly make
                </li>
              </ul>
            </div>
          </div>
        </Card>
        <Card
          delay={0.2}
          innerClassName="p-5 sm:p-8 md:p-12 border-4 sm:border-6 border-[var(--outline-variant)] hover:border-[var(--tertiary)] transition-all duration-300 flex flex-col justify-between min-h-[280px] sm:min-h-[360px] md:min-h-[450px] group/now rounded-[2rem] sm:rounded-[2.5rem]"
        >
          <div className="space-y-6 sm:space-y-10">
            <div className="space-y-4 sm:space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-3 sm:gap-4 text-2xl sm:text-4xl md:text-5xl font-display font-black tracking-tighter italic text-[var(--on-surface)] group-hover/now:translate-x-1 transition-transform duration-300">
                  <LearnIcon size={34} fill className="text-[var(--tertiary)] shrink-0 sm:w-10 sm:h-10" />
                  Now Learning
                </h3>
              </div>
            </div>
            <div className="space-y-4 sm:space-y-6 border-t-2 sm:border-t-3 border-[var(--outline-variant)] pt-6 sm:pt-10">
              <ul className="space-y-3 sm:space-y-4">
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--tertiary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Sound design & synthesis: wave architectures, fm synthesis basics, etc.
                </li>
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--tertiary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Hardware interfaces: managing low latency audio pipelines
                </li>
                <li className="flex gap-2.5 sm:gap-3 text-sm sm:text-[17px] opacity-80 text-[var(--on-surface)] leading-relaxed group/tip">
                  <ListIcon size={16} fill className="text-[var(--tertiary)] mt-1 shrink-0 group-hover/tip:translate-x-1 transition-transform duration-200" />
                  Hyprland plug-ins: experimenting with plugins like "Infinite canvas" and Gloview in my primary configs along with quickshell.
                </li>
              </ul>
            </div>
          </div>
        </Card>
        <ListenBrainzNowPlayingCard />
      </div>
    </div>
  );
});

const SESSION_KEY = "virex-now-playing-session-v4";

const isSameTrack = (a: TrackData | null, b: TrackData | null) => {
  if (!a || !b) return false;
  return (
    a.artist === b.artist &&
    a.name === b.name &&
    a.album === b.album &&
    a.image === b.image &&
    a.isNowPlaying === b.isNowPlaying &&
    a.durationMs === b.durationMs &&
    a.timestamp === b.timestamp
  );
};

const ListenBrainzNowPlayingCard = () => {
  const { settings, actualTheme } = useTheme();
  const isDark = actualTheme === "dark";
  const [dots, setDots] = useState("")

  const [track, setTrack] = useState<TrackData | null>(null);
  const [albumSeed, setAlbumSeed] = useState<{ hue: number; saturation: number } | null>(null);
  const trackRef = useRef<TrackData | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [imageError, setImageError] = useState(false);

  const sessionRef = useRef<{ trackKey: string; startedAt: number } | null>(null);

  if (sessionRef.current === null && typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.trackKey && typeof parsed?.startedAt === "number") {
          sessionRef.current = parsed;
        }
      }
    } catch {}
  }

  const updateSessionStart = (newStartedAt: number, key: string) => {
    sessionRef.current = { trackKey: key, startedAt: newStartedAt };
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionRef.current));
    } catch {}
    setNow(Date.now());
  };

  const setTrackState = useCallback((newTrack: TrackData | null) => {
    if (!isSameTrack(trackRef.current, newTrack)) {
      trackRef.current = newTrack;
      setTrack(newTrack);
      setImageError(false);
    }
  }, []);

  useEffect(() => {
    if (!track?.image) {
      setAlbumSeed(null);
      return;
    }

    let isCancelled = false;
    getImageThemeSeed(track.image).then((seed) => {
      if (!isCancelled) {
        setAlbumSeed(seed);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [track?.image]);

  const fetchFromListenBrainz = async (): Promise<TrackData> => {
    const response = await fetch("/api/listenbrainz/now-playing");
    const text = await response.text();
    let data: any = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok || !data?.track) {
      throw new Error(data?.error || `ListenBrainz API HTTP ${response.status}`);
    }
    return data.track;
  };

  const fetchTrack = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    let fetchedTrack: TrackData;

    try {
      fetchedTrack = await fetchFromListenBrainz();
    } catch (fetchErr: any) {
      if (!trackRef.current) {
        setStatus("error");
        setErrorMsg(fetchErr?.message || "Failed to fetch music playback.");
      }
      if (isManual) setTimeout(() => setIsRefreshing(false), 500);
      return;
    }

    const key = buildTrackKey(fetchedTrack);
    if (fetchedTrack.isNowPlaying) {
      const nowTs = Date.now();
      const prevScrobble = fetchedTrack.prevScrobbleAt;
      const duration = fetchedTrack.durationMs || 210000;
      const estimatedStart = prevScrobble && nowTs - prevScrobble > 0 && nowTs - prevScrobble < duration
        ? prevScrobble
        : nowTs;

      if (sessionRef.current?.trackKey !== key || nowTs - sessionRef.current.startedAt > duration || nowTs < sessionRef.current.startedAt) {
        updateSessionStart(estimatedStart, key);
      }
    } else {
      sessionRef.current = null;
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {}
    }

    setTrackState(fetchedTrack);
    setStatus("ready");
    setErrorMsg("");
    if (isManual) setTimeout(() => setIsRefreshing(false), 500);
  }, [setTrackState]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (active) await fetchTrack();
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetchTrack]);

  useEffect(() => {
    if (!track?.isNowPlaying) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [track?.isNowPlaying]);

  const isLoading = status === "loading";
  const isError = status === "error";
  const trackKey = buildTrackKey(track);
  const startedAt = sessionRef.current?.trackKey === trackKey
    ? sessionRef.current.startedAt
    : track?.fetchedAt || now;
  const isCurrentlyPlaying = track?.isNowPlaying ?? false;
  const durationMs = track?.durationMs && track.durationMs > 0 ? track.durationMs : null;
  const elapsedMs = isCurrentlyPlaying
    ? Math.min(durationMs || Infinity, Math.max(0, now - startedAt))
    : durationMs || 0;
  const percent = isCurrentlyPlaying
    ? durationMs ? Math.min(100, (elapsedMs / durationMs) * 100) : Math.min(95, (elapsedMs / 210000) * 100)
    : 100;

  useEffect(() => {
    if (!isCurrentlyPlaying) {
      setDots("");
      return;
    }
    let timeoutId: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const animateDots = (count: number) => {
      if (cancelled) return;
      setDots(".".repeat(count));
      timeoutId = setTimeout(() => animateDots(count >= 3 ? 0 : count + 1), count >= 3 ? 700 : 500);
    };
    timeoutId = setTimeout(() => animateDots(1), 1000);
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [isCurrentlyPlaying]);

  const scopedStyle = useMemo(() => {
    if (!albumSeed) {
      return { transition: "background-color 0.6s ease, border-color 0.6s ease, box-shadow 0.6s ease" };
    }
    const { hue, saturation } = albumSeed;
    const chroma = (saturation / 100) * 0.28;
    const primary = isDark
      ? `oklch(0.80 ${(chroma * 0.9).toFixed(3)} ${hue})`
      : `oklch(0.58 ${(chroma * 0.9).toFixed(3)} ${hue})`;
    const primaryContainer = isDark
      ? `oklch(0.32 ${(chroma * 0.5).toFixed(3)} ${hue})`
      : `oklch(0.90 ${(chroma * 0.35).toFixed(3)} ${hue})`;
    const onPrimaryContainer = isDark
      ? `oklch(0.94 ${(chroma * 0.25).toFixed(3)} ${hue})`
      : `oklch(0.20 ${(chroma * 0.25).toFixed(3)} ${hue})`;
    const backgroundColor = isDark
      ? `color-mix(in oklch, oklch(0.70 ${chroma.toFixed(3)} ${hue}) 8%, var(--surface-container))`
      : `color-mix(in oklch, oklch(0.60 ${chroma.toFixed(3)} ${hue}) 7%, var(--surface-container))`;
    const borderColor = isDark
      ? `color-mix(in oklch, oklch(0.70 ${chroma.toFixed(3)} ${hue}) 25%, var(--outline-variant))`
      : `color-mix(in oklch, oklch(0.60 ${chroma.toFixed(3)} ${hue}) 25%, var(--outline-variant))`;
    return {
      "--primary": primary,
      "--primary-container": primaryContainer,
      "--on-primary-container": onPrimaryContainer,
      backgroundColor,
      borderColor,
      transition: "background-color 0.6s ease, border-color 0.6s ease, box-shadow 0.6s ease",
    };
  }, [albumSeed, isDark]);

  return (
    <Card
      delay={0.4}
      className="md:col-span-2"
      style={scopedStyle}
      innerClassName="p-5 sm:p-8 md:p-12 border-4 sm:border-6 border-[var(--outline-variant)] hover:border-[var(--primary)] transition-all duration-300 min-h-[300px] sm:min-h-[360px] md:min-h-[450px] rounded-[2rem] sm:rounded-[2.5rem]"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-2xl sm:text-4xl font-display font-black italic text-[var(--on-surface)]">
          <ListenIcon size={32} fill className="text-[var(--primary)] shrink-0" />
          Now Listening
        </h3>
        <BounceButton
          onClick={() => fetchTrack(true)}
          disabled={isRefreshing || isLoading}
          loading={isRefreshing}
          title="Refresh ListenBrainz status"
          icon={RefreshIcon}
          iconClassName={isRefreshing ? "animate-spin" : ""}
          hideLabelOnMobile
          label={<span className="hidden sm:inline sm:ml-2">Force sync</span>}
          className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--outline-variant)] bg-[var(--surface-variant)]/60 p-2 sm:px-4 sm:py-2 text-sm font-bold text-[var(--on-surface)] cursor-pointer"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.4fr_0.9fr] items-stretch gap-5 sm:gap-6 md:gap-10 border-t-2 border-[var(--outline-variant)] pt-6">
        <div className="flex h-full flex-col justify-between space-y-4 sm:space-y-6">
          {isLoading && (
            <div className="flex h-full flex-col justify-center items-center py-10 text-center">
              <RadioIcon size={40} fill className="animate-bounce text-[var(--primary)] opacity-80" />
              <p className="mt-3 text-base sm:text-lg font-medium text-[var(--on-surface-variant)]">Connecting to ListenBrainz…</p>
            </div>
          )}
          {isError && (
            <div className="flex h-full flex-col justify-center py-8 space-y-4">
              <p className="text-base sm:text-lg font-semibold text-[var(--on-surface)]">{errorMsg || "Unable to retrieve playback status."}</p>
              <BounceButton
                onClick={() => fetchTrack(true)}
                icon={RefreshIcon}
                label="Retry Connection"
                className="self-start inline-flex items-center gap-2 rounded-2xl border-3 sm:border-4 border-[var(--outline-variant)] bg-[var(--surface-variant)] px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/80"
              />
            </div>
          )}
          {!isLoading && !isError && track && (
            <div className="flex h-full flex-col justify-between space-y-4 sm:space-y-6">
              <div className="space-y-3 sm:space-y-6">
                <div className="flex items-center justify-center sm:justify-start gap-3">
                  {isCurrentlyPlaying ? (
                    <Badge className="bg-[var(--primary-container)] text-md text-[var(--on-primary-container)] border-2 sm:border-3 border-[var(--primary)]/40 font-extrabold tracking-widest shadow-xs">
                      <span className="ml-2">Now playing<span className="inline-block w-5 text-left">{dots}</span></span>
                    </Badge>
                  ) : (
                    <Badge icon={ScheduleIcon} iconClassName="text-[var(--primary)]" className="bg-[var(--surface-variant)] text-[var(--on-surface)] border-2 sm:border-3 border-[var(--outline-variant)] font-bold tracking-wider shadow-xs">
                      <span>Recently played - {getRelativeTime(track.timestamp)}</span>
                    </Badge>
                  )}
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <h4 className="text-xl sm:text-3xl md:text-4xl lg:text-5xl font-display font-black leading-tight text-[var(--on-surface)] line-clamp-2">{track.name}</h4>
                  <p className="text-sm sm:text-base md:text-lg font-medium text-[var(--on-surface-variant)] leading-relaxed">
                    <span className="font-bold text-[var(--primary)]">{track.artist}</span>
                    {track.album && <span className="opacity-75"> on {track.album}</span>}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-4 sm:space-y-6">
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-2xl border-2 sm:border-4 border-[var(--outline-variant)] bg-[var(--surface-variant)]/50 p-2 sm:p-3 shadow-inner">
                    <WavyProgress percent={percent} showHandle={isCurrentlyPlaying && percent < 100} className="h-6 sm:h-8 pointer-events-none text-[var(--primary)]" />
                  </div>
                  <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono font-bold text-[var(--on-surface-variant)] px-1">
                    <span>{formatTime(elapsedMs)}</span>
                    <span>{durationMs ? isCurrentlyPlaying ? `-${formatTime(Math.max(0, durationMs - elapsedMs))}` : formatTime(durationMs) : ""}</span>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-1 sm:gap-1.5 pt-1">
                  {track.url && (
                    <BounceButton
                      url={track.url}
                      icon={MusicIcon}
                      iconClassName="text-[var(--primary)]"
                      label={<><span className="sm:hidden">ListenBrainz</span><span className="hidden sm:inline">View on ListenBrainz</span></>}
                      transition={musicActionTransition}
                      className="inline-flex min-h-14 flex-1 sm:flex-none items-center justify-center gap-2 rounded-tl-[1.75rem] rounded-bl-[1.75rem] rounded-tr-xl rounded-br-xl border-4 border-[var(--primary)] bg-[var(--primary-container)] hover:bg-[var(--primary)] hover:text-[var(--on-primary-container)] px-4 sm:px-6 py-2 sm:py-3 text-[12px] font-bold text-[var(--on-primary-container)] transition-colors duration-100"
                    />
                  )}
                  <BounceButton
                    url={`https://open.spotify.com/search/${encodeURIComponent(`${track.artist} ${track.name}`)}`}
                    icon={SearchIcon}
                    iconClassName="text-[var(--primary)]"
                    label="Search Spotify"
                    transition={musicActionTransition}
                    className={`inline-flex min-h-14 flex-1 sm:flex-none items-center justify-center gap-2 border-4 border-[var(--outline-variant)] bg-[var(--surface-variant)]/60 hover:bg-[var(--primary-container)] hover:text-[var(--on-primary-container)] hover:border-[var(--primary)] px-4 sm:px-6 py-2 sm:py-3 text-[12px] font-bold text-[var(--on-surface)] transition-colors duration-100 ${track.url ? "rounded-tl-xl rounded-bl-xl rounded-tr-[1.75rem] rounded-br-[1.75rem]" : "rounded-full"}`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
        {track && (
          <div className="order-first lg:order-last relative overflow-hidden rounded-2xl sm:rounded-[2.5rem] lg:rounded-[3rem] border-3 sm:border-6 border-[var(--outline-variant)] hover:border-[var(--primary)] bg-[var(--surface-variant)]/50 shadow-xl group/cover w-full max-w-[220px] sm:max-w-[280px] lg:max-w-none mx-auto aspect-square lg:aspect-auto min-h-[180px] sm:min-h-[260px] lg:min-h-[320px] max-h-[220px] sm:max-h-[320px] lg:max-h-[440px] flex items-center justify-center transition-colors duration-300">
            {track.image && !imageError ? (
              <>
                <img src={track.image} alt={`${track.name} album cover`} onError={() => setImageError(true)} className="h-full w-full object-cover aspect-square lg:aspect-auto transition-transform duration-700 group-hover/cover:scale-105" />
                <div className="hidden lg:flex absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-8 flex-col justify-end text-white">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/70">{track.artist}</p>
                  <h4 className="mt-1 text-2xl font-display font-black text-white">{track.name}</h4>
                  {track.album && <p className="mt-1 text-sm text-white/80">{track.album}</p>}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center w-full h-full p-4 text-center" aria-label="Album artwork unavailable">
                <div className={`relative w-36 h-36 sm:w-48 sm:h-48 rounded-full border-[10px] border-current opacity-80 ${isCurrentlyPlaying ? "animate-[spin_10s_linear_infinite]" : ""}`} style={{ color: "var(--primary)" }}>
                  <div className="absolute inset-[12%] rounded-full border-2 border-current opacity-40" />
                  <div className="absolute inset-[28%] rounded-full border-2 border-current opacity-40" />
                  <div className="absolute inset-[42%] rounded-full bg-current" />
                </div>
                <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[var(--on-surface-variant)]">{track.name}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
};
