// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef, useCallback, memo } from "react";
import { motion, AnimatePresence } from "motion/react";
import rawPuppyPhotos from "virtual:puppies-gallery";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Download,
  materialIcon,
} from "../components/MaterialIcon";
import { cn } from "../constants";
import { useTheme } from "../ThemeContext";
import { TiltContainer } from "../components/TiltContainer";
import { haptic } from "../haptics";
import { getImageThemeSeed } from "../utils/imageTheme";

const Pets = materialIcon("pets");
const ShuffleIcon = materialIcon("shuffle");
const GridView = materialIcon("grid_view");
const MasonryView = materialIcon("view_quilt");
const Schedule = materialIcon("schedule");
const SortAlpha = materialIcon("sort_by_alpha");
const VisibilityOff = materialIcon("visibility_off");
const FolderIcon = materialIcon("folder");
const HeartFilled = materialIcon("favorite", { fill: true });

type SortMode = "newest" | "oldest" | "name" | "shuffle";
type LayoutMode = "masonry" | "grid";

const PAGE_SIZE = 36;

function shuffleList<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatPhotoDate(mtimeMs: number): string {
  try {
    return new Date(mtimeMs).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

const PuppyCard = memo(
  ({
    photo,
    index,
    layout,
    onClick,
    settings,
  }: {
    photo: PuppyPhoto;
    index: number;
    layout: LayoutMode;
    onClick: (i: number) => void;
    settings: any;
  }) => {
    const [isLoaded, setIsLoaded] = useState(false);

    const aspectStyle =
      layout === "masonry" && photo.width && photo.height
        ? { aspectRatio: `${photo.width} / ${photo.height}` }
        : undefined;

    const handleClick = () => {
      onClick(index);
      haptic.light();
    };

    return (
      <div
        className={cn(
          layout === "masonry" ? "break-inside-avoid mb-5 md:mb-7" : "w-full"
        )}
      >
        <TiltContainer
          id={`puppy-photo-${index}`}
          settings={settings}
          onClick={handleClick}
          initial={settings.disableAnimations ? false : { opacity: 0, y: 12 }}
          whileInView={settings.disableAnimations ? false : { opacity: 1, y: 0 }}
          viewport={{ margin: "120px", once: true }}
          whileHover={settings.disableAnimations ? undefined : "hover"}
          whileTap={settings.disableAnimations ? undefined : { scale: 0.98 }}
          transition={{
            duration: 0.35,
            ease: [0.22, 1, 0.36, 1],
          }}
          innerClassName={cn(
            "rounded-[2.25rem] md:rounded-[2.5rem] cursor-pointer relative group overflow-hidden bg-[var(--surface-variant)]/25",
            layout === "grid" ? "aspect-square" : "w-full"
          )}
          style={aspectStyle}
        >
          {/* subtle loading shimmer */}
          {!isLoaded && (
            <div
              className="absolute inset-0 bg-[var(--surface-variant)]/40 animate-pulse flex items-center justify-center"
              aria-hidden="true"
            >
              <Pets size={28} className="text-[var(--on-surface-variant)] opacity-25" />
            </div>
          )}

          <motion.img
            src={photo.url}
            alt={photo.name}
            onLoad={() => setIsLoaded(true)}
            loading={index < 6 ? "eager" : "lazy"}
            decoding="async"
            className={cn(
              "block w-full transition-opacity duration-500",
              layout === "grid" || aspectStyle
                ? "h-full object-cover"
                : "h-auto object-cover",
              isLoaded ? "opacity-100" : "opacity-0"
            )}
            variants={{
              hover: { scale: 1.04 },
            }}
            transition={{
              type: "spring",
              stiffness: settings.highHz ? 400 : 300,
              damping: 25,
            }}
            referrerPolicy="no-referrer"
          />

          {/* hover caption overlay (desktop) */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden sm:flex items-end p-6 md:p-7 z-20 pointer-events-none">
            <div className="translate-y-3 group-hover:translate-y-0 transition-transform duration-300 w-full flex flex-col gap-1">
              {photo.folder && (
                <span className="inline-flex items-center gap-1.5 w-fit px-2.5 py-0.5 rounded-full bg-[var(--primary)]/90 text-[var(--on-primary)] text-[11px] font-black tracking-wide mb-0.5">
                  <FolderIcon size={12} fill />
                  {photo.folder}
                </span>
              )}
              <p className="text-white md:text-lg font-bold leading-tight drop-shadow-md truncate">
                {photo.name}
              </p>
              <p className="text-white/75 text-xs font-medium drop-shadow-md">
                {formatPhotoDate(photo.mtimeMs)}
              </p>
            </div>
          </div>

          {/* static outline border */}
          <div className="absolute inset-0 border-6 border-[var(--outline-variant)] rounded-[2.25rem] md:rounded-[2.5rem] pointer-events-none z-30" />
          {/* hover primary border (compositor-only opacity transition) */}
          <div className="absolute inset-0 border-6 border-[var(--primary)] rounded-[2.25rem] md:rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-30" />
        </TiltContainer>
      </div>
    );
  }
);

export const PuppiesPage = memo(({ viewport }: { viewport: any }) => {
  const { settings, setDynamicTheme } = useTheme();
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [layout, setLayout] = useState<LayoutMode>("masonry");
  const [selectedFolder, setSelectedFolder] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [idx, setIdx] = useState<number | null>(null);
  const [isExpandedLoaded, setIsExpandedLoaded] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const allPhotos: PuppyPhoto[] = rawPuppyPhotos || [];

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const p of allPhotos) {
      if (p.folder) set.add(p.folder);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allPhotos]);

  const filteredPhotos = useMemo(() => {
    const base =
      selectedFolder === "all"
        ? allPhotos
        : allPhotos.filter((p) => p.folder === selectedFolder);

    if (sortMode === "shuffle") {
      // shuffleSeed triggers a fresh random order on click
      void shuffleSeed;
      return shuffleList(base);
    }
    if (sortMode === "oldest") {
      return [...base].sort(
        (a, b) => a.mtimeMs - b.mtimeMs || a.filename.localeCompare(b.filename)
      );
    }
    if (sortMode === "name") {
      return [...base].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
      );
    }
    return [...base].sort(
      (a, b) => b.mtimeMs - a.mtimeMs || a.filename.localeCompare(b.filename)
    );
  }, [allPhotos, selectedFolder, sortMode, shuffleSeed]);

  const visiblePhotos = useMemo(
    () => filteredPhotos.slice(0, visibleCount),
    [filteredPhotos, visibleCount]
  );
  const hasMore = visibleCount < filteredPhotos.length;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedFolder, sortMode, shuffleSeed]);

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredPhotos.length));
        }
      },
      { rootMargin: "600px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, filteredPhotos.length]);

  useEffect(() => {
    if (idx !== null && idx >= filteredPhotos.length) {
      setIdx(null);
    }
  }, [idx, filteredPhotos.length]);

  useEffect(() => {
    if (!settings.lensDynamicTheming || idx === null || !filteredPhotos[idx]) {
      setDynamicTheme(null);
      return;
    }
    let cancelled = false;
    getImageThemeSeed(filteredPhotos[idx].url).then((seed) => {
      if (!cancelled) setDynamicTheme(seed);
    });
    return () => {
      cancelled = true;
    };
  }, [idx, filteredPhotos, settings.lensDynamicTheming, setDynamicTheme]);

  useEffect(() => () => setDynamicTheme(null), [setDynamicTheme]);

  const handlePhotoClick = useCallback((i: number) => {
    setIdx(i);
    setIsExpandedLoaded(false);
  }, []);

  const next = useCallback(
    (e?: any) => {
      e?.stopPropagation();
      if (filteredPhotos.length === 0) return;
      setIdx((prev) => (prev !== null ? (prev + 1) % filteredPhotos.length : null));
      setIsExpandedLoaded(false);
    },
    [filteredPhotos.length]
  );

  const prev = useCallback(
    (e?: any) => {
      e?.stopPropagation();
      if (filteredPhotos.length === 0) return;
      setIdx((prev) =>
        prev !== null
          ? (prev - 1 + filteredPhotos.length) % filteredPhotos.length
          : null
      );
      setIsExpandedLoaded(false);
    },
    [filteredPhotos.length]
  );

  const randomPhoto = useCallback(
    (e?: any) => {
      e?.stopPropagation();
      if (filteredPhotos.length <= 1) return;
      setIdx((prev) => {
        let nextIdx = Math.floor(Math.random() * filteredPhotos.length);
        if (nextIdx === prev) nextIdx = (nextIdx + 1) % filteredPhotos.length;
        return nextIdx;
      });
      setIsExpandedLoaded(false);
    },
    [filteredPhotos.length]
  );

  const cycleSort = useCallback(() => {
    haptic.light();
    setSortMode((prev) => {
      if (prev === "newest") return "oldest";
      if (prev === "oldest") return "name";
      return "newest";
    });
  }, []);

  const handleShuffle = useCallback(() => {
    haptic.light();
    setSortMode("shuffle");
    setShuffleSeed((s) => s + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (idx === null) return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "Escape") setIdx(null);
      if (e.key.toLowerCase() === "r") randomPhoto();
    };

    let lastScroll = 0;
    const onWheel = (e: WheelEvent) => {
      if (idx === null) return;
      if (Math.abs(e.deltaX) < 15) return;
      const now = Date.now();
      if (now - lastScroll < 350) return;
      lastScroll = now;
      if (e.deltaX > 0) next();
      else prev();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });

    let timeout: any;
    if (idx !== null && filteredPhotos.length > 0) {
      document.body.style.overflow = "hidden";
      timeout = setTimeout(() => {
        const nextIdx = (idx + 1) % filteredPhotos.length;
        const prevIdx = (idx - 1 + filteredPhotos.length) % filteredPhotos.length;
        [nextIdx, prevIdx].forEach((i) => {
          const img = new window.Image();
          img.src = filteredPhotos[i].url;
        });
      }, 250);
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      document.body.style.overflow = "";
      if (timeout) clearTimeout(timeout);
    };
  }, [idx, next, prev, randomPhoto, filteredPhotos]);

  const activePhoto = idx !== null ? filteredPhotos[idx] : null;
  const sortLabel =
    sortMode === "newest"
      ? "Newest"
      : sortMode === "oldest"
        ? "Oldest"
        : sortMode === "name"
          ? "A–Z"
          : "Shuffled";

  return (
    <div className="max-w-[1600px] mx-auto space-y-10 md:space-y-12">
      <header className="page-header font-expressive-bold space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] border-4 border-[var(--outline-variant)]/40 text-xs md:text-sm font-black tracking-[0.14em]">
            <VisibilityOff size={16} fill />
            <span>hidden pups (js like me fr!)</span>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] border-4 border-[var(--outline-variant)]/40 text-xs md:text-sm font-black tracking-wide">
            <Pets size={16} fill className="text-[var(--primary)]" />
            <span>
              {allPhotos.length === 1
                ? "1 puppy"
                : `${allPhotos.length} puppies`}
            </span>
          </div>
        </div>

        <h2 className="page-title !text-6xl md:!text-9xl font-expressive-bold italic">
          Puppies
        </h2>
        <p className="text-xl md:text-2xl font-display font-medium text-[var(--on-surface-variant)] opacity-60 max-w-2xl leading-tight">
          shhh... you found the secret gallery filled with puppy photos! :3
        </p>
      </header>

      {allPhotos.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              whileHover={settings.disableAnimations ? undefined : { scale: 1.03 }}
              whileTap={settings.disableAnimations ? undefined : { scale: 0.95 }}
              onClick={handleShuffle}
              className={cn(
                "inline-flex items-center gap-2 px-5 py-2.5 rounded-full border-4 font-expressive font-black text-sm tracking-wide transition-colors cursor-pointer",
                sortMode === "shuffle"
                  ? "bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]/30"
                  : "bg-[var(--surface-variant)]/60 text-[var(--on-surface)] border-[var(--outline-variant)]/40 hover:bg-[var(--primary-container)] hover:text-[var(--on-primary-container)]"
              )}
            >
              <ShuffleIcon size={18} />
              <span>Shuffle</span>
            </motion.button>

            <motion.button
              whileHover={settings.disableAnimations ? undefined : { scale: 1.03 }}
              whileTap={settings.disableAnimations ? undefined : { scale: 0.95 }}
              onClick={cycleSort}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--surface-variant)]/60 text-[var(--on-surface)] border-4 border-[var(--outline-variant)]/40 hover:bg-[var(--primary-container)] hover:text-[var(--on-primary-container)] font-expressive font-black text-sm tracking-wide transition-colors cursor-pointer"
            >
              {sortMode === "name" ? <SortAlpha size={18} /> : <Schedule size={18} />}
              <span>{sortLabel}</span>
            </motion.button>

            <div className="inline-flex items-center p-1 rounded-full bg-[var(--surface-variant)]/60 border-4 border-[var(--outline-variant)]/40">
              <button
                onClick={() => {
                  haptic.light();
                  setLayout("masonry");
                }}
                aria-label="Masonry layout"
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-black transition-colors cursor-pointer",
                  layout === "masonry"
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
                )}
              >
                <MasonryView size={18} />
                <span className="hidden sm:inline">Masonry</span>
              </button>
              <button
                onClick={() => {
                  haptic.light();
                  setLayout("grid");
                }}
                aria-label="Grid layout"
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-black transition-colors cursor-pointer",
                  layout === "grid"
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
                )}
              >
                <GridView size={18} />
                <span className="hidden sm:inline">Grid</span>
              </button>
            </div>

            <motion.button
              whileHover={settings.disableAnimations ? undefined : { scale: 1.03 }}
              whileTap={settings.disableAnimations ? undefined : { scale: 0.95 }}
              onClick={() => {
                if (filteredPhotos.length === 0) return;
                haptic.light();
                setIdx(Math.floor(Math.random() * filteredPhotos.length));
                setIsExpandedLoaded(false);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] border-4 border-[var(--outline-variant)]/40 hover:bg-[var(--primary)] hover:text-[var(--on-primary)] font-expressive font-black text-sm tracking-wide transition-colors cursor-pointer"
            >
              <HeartFilled size={18} />
              <span>Surprise me</span>
            </motion.button>
          </div>

          {folders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  haptic.light();
                  setSelectedFolder("all");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border-4 text-xs md:text-sm font-black transition-colors cursor-pointer",
                  selectedFolder === "all"
                    ? "bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]/30"
                    : "bg-[var(--surface-variant)]/40 text-[var(--on-surface-variant)] border-[var(--outline-variant)]/30 hover:text-[var(--on-surface)]"
                )}
              >
                <span>All</span>
                <span className="opacity-70">{allPhotos.length}</span>
              </button>
              {folders.map((folder) => {
                const count = allPhotos.filter((p) => p.folder === folder).length;
                return (
                  <button
                    key={folder}
                    onClick={() => {
                      haptic.light();
                      setSelectedFolder(folder);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border-4 text-xs md:text-sm font-black transition-colors cursor-pointer",
                      selectedFolder === folder
                        ? "bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]/30"
                        : "bg-[var(--surface-variant)]/40 text-[var(--on-surface-variant)] border-[var(--outline-variant)]/30 hover:text-[var(--on-surface)]"
                    )}
                  >
                    <FolderIcon size={14} fill />
                    <span>{folder}</span>
                    <span className="opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {allPhotos.length === 0 ? (
        <motion.div
          initial={settings.disableAnimations ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[3rem] bg-[var(--surface-variant)]/25 border-6 border-[var(--outline-variant)]/40 px-8 py-20 md:py-28 flex flex-col items-center justify-center text-center gap-6"
        >
          <div className="w-24 h-24 md:w-28 md:h-28 rounded-[2.25rem] bg-[var(--primary-container)] text-[var(--on-primary-container)] border-6 border-[var(--outline-variant)]/30 flex items-center justify-center shadow-xl">
            <Pets size={48} fill />
          </div>
          <div className="space-y-3 max-w-xl">
            <h3 className="text-3xl md:text-5xl font-expressive-bold italic tracking-tight text-[var(--on-surface)]">
              No pups here yet :(
            </h3>
            <p className="text-base md:text-xl font-medium text-[var(--on-surface-variant)] opacity-70 leading-relaxed">
              for maintainer, add images into the link below {" "}
              <code className="font-mono text-sm md:text-base bg-[var(--surface-variant)] px-2.5 py-1 rounded-xl border-2 border-[var(--outline-variant)]/50 text-[var(--primary)]">
                public/photography/puppies/
              </code>{" "}
              and it&apos;ll automatically show up here (upon deployment)!
            </p>
            <p className="text-xs md:text-sm font-mono text-[var(--on-surface-variant)] opacity-50 pt-1">
              gallery supports webp, png, jpg, jpeg, gif, avif, svg, bmp — subfolders too!
            </p>
          </div>
        </motion.div>
      ) : (
        <>
          <div
            className={cn(
              layout === "masonry"
                ? "columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5 md:gap-7"
                : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6"
            )}
          >
            {visiblePhotos.map((photo, i) => (
              <PuppyCard
                key={`${sortMode}-${shuffleSeed}-${photo.id}`}
                photo={photo}
                index={i}
                layout={layout}
                settings={settings}
                onClick={handlePhotoClick}
              />
            ))}
          </div>

          {hasMore && (
            <div ref={sentinelRef} className="flex flex-col items-center gap-4 py-8">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <motion.button
                  whileHover={settings.disableAnimations ? undefined : { scale: 1.03 }}
                  whileTap={settings.disableAnimations ? undefined : { scale: 0.96 }}
                  onClick={() => {
                    haptic.light();
                    setVisibleCount((prev) =>
                      Math.min(prev + PAGE_SIZE, filteredPhotos.length)
                    );
                  }}
                  className="px-7 py-3.5 rounded-full bg-[var(--primary)] text-[var(--on-primary)] font-expressive font-black text-sm md:text-base tracking-wide border-4 border-[var(--outline-variant)]/20 shadow-lg cursor-pointer"
                >
                  Load more ({filteredPhotos.length - visibleCount} left)
                </motion.button>
                <motion.button
                  whileHover={settings.disableAnimations ? undefined : { scale: 1.03 }}
                  whileTap={settings.disableAnimations ? undefined : { scale: 0.96 }}
                  onClick={() => {
                    haptic.light();
                    setVisibleCount(filteredPhotos.length);
                  }}
                  className="px-6 py-3.5 rounded-full bg-[var(--surface-variant)]/60 text-[var(--on-surface)] font-expressive font-black text-sm md:text-base tracking-wide border-4 border-[var(--outline-variant)]/40 cursor-pointer"
                >
                  Show all
                </motion.button>
              </div>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {idx !== null && activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex flex-col bg-[var(--surface)]/95 backdrop-blur-md overflow-hidden"
            onClick={() => setIdx(null)}
          >
            <div className="z-[230] p-6 md:p-8 flex justify-center items-center gap-3 md:gap-4 pointer-events-none">
              <div className="bg-[var(--surface-variant)]/60 backdrop-blur-md px-6 py-3 md:px-8 md:py-4 rounded-[2.5rem] border-6 border-[var(--outline-variant)]/40 flex flex-col shadow-2xl pointer-events-auto min-w-0 max-w-[260px] md:max-w-lg">
                <div className="flex items-center gap-2 text-[11px] md:text-[15px] font-black tracking-[0.12em] text-[var(--primary)] mb-0.5 md:mb-1 uppercase">
                  <Pets size={16} fill />
                  <span>{activePhoto.folder || "Puppy"}</span>
                </div>
                <div className="text-[var(--on-surface)] font-display font-black text-[14px] first-letter:uppercase md:text-2xl tracking-tight leading-tight truncate">
                  {activePhoto.name}
                </div>
                <div className="text-[var(--on-surface)]/60 font-medium text-xs md:text-sm mt-0.5 truncate">
                  {formatPhotoDate(activePhoto.mtimeMs)}
                  {activePhoto.width && activePhoto.height
                    ? ` • ${activePhoto.width}×${activePhoto.height}`
                    : ""}
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.9, rotate: -8 }}
                transition={{
                  type: "spring",
                  stiffness: 800,
                  damping: 15,
                  mass: 0.5,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  haptic.light();
                  setIdx(null);
                }}
                aria-label="Close lightbox"
                className="w-14 h-14 md:w-18 md:h-18 bg-[var(--primary)] text-[var(--on-primary)] rounded-full flex items-center justify-center border-6 border-[var(--outline-variant)]/40 shadow-2xl pointer-events-auto cursor-pointer shrink-0"
              >
                <X size={viewport.w < 768 ? 28 : 36} />
              </motion.button>
            </div>

            <div className="flex-1 relative w-full flex items-center justify-center px-4 md:px-32 lg:px-48 min-h-0 overflow-hidden">
              {filteredPhotos.length > 1 && (
                <div className="hidden md:flex absolute left-8 inset-y-0 items-center z-[220] pointer-events-none">
                  <button
                    onClick={prev}
                    aria-label="Previous photo"
                    className="w-20 h-20 bg-[var(--surface-variant)]/40 hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-surface)] rounded-full flex items-center justify-center transition-all border-6 border-[var(--outline-variant)]/40 backdrop-blur-md pointer-events-auto active:scale-90 shadow-2xl cursor-pointer"
                  >
                    <ChevronLeft size={44} />
                  </button>
                </div>
              )}

              <motion.div
                key={activePhoto.id}
                initial={
                  settings.disableAnimations
                    ? false
                    : { opacity: 0, scale: 0.9, x: 30 }
                }
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={
                  settings.disableAnimations
                    ? undefined
                    : { opacity: 0, scale: 0.9, x: -30 }
                }
                transition={{
                  type: "spring",
                  damping: 22,
                  stiffness: 180,
                  mass: 0.9,
                }}
                drag={filteredPhotos.length > 1 ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.4}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 50) prev();
                  else if (info.offset.x < -50) next();
                  haptic.light();
                }}
                className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing z-[205]"
                onClick={(e) => e.stopPropagation()}
              >
                {!isExpandedLoaded && (
                  <div className="absolute flex items-center justify-center text-[var(--primary)] opacity-40 animate-pulse pointer-events-none">
                    <Pets size={48} fill />
                  </div>
                )}
                <img
                  src={activePhoto.url}
                  alt={activePhoto.name}
                  onLoad={() => setIsExpandedLoaded(true)}
                  className={cn(
                    "max-w-full max-h-full object-contain rounded-[36px] md:rounded-[56px] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] dark:shadow-[0_48px_96px_-24px_rgba(0,0,0,0.6)] border-[10px] md:border-[12px] border-[var(--outline-variant)]/20 dark:border-white/10 pointer-events-none select-none transition-opacity duration-300",
                    isExpandedLoaded ? "opacity-100" : "opacity-0"
                  )}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="async"
                />
              </motion.div>

              {filteredPhotos.length > 1 && (
                <div className="hidden md:flex absolute right-8 inset-y-0 items-center z-[220] pointer-events-none">
                  <button
                    onClick={next}
                    aria-label="Next photo"
                    className="w-20 h-20 bg-[var(--surface-variant)]/40 hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-surface)] rounded-full flex items-center justify-center transition-all border-6 border-[var(--outline-variant)]/40 backdrop-blur-md pointer-events-auto active:scale-90 shadow-2xl cursor-pointer"
                  >
                    <ChevronRight size={44} />
                  </button>
                </div>
              )}
            </div>

            <div className="z-[230] p-6 md:p-10 flex flex-col items-center gap-4">
              <div
                className="flex items-center gap-1 md:gap-2 bg-[var(--surface-variant)]/60 backdrop-blur-md p-2 md:p-3 rounded-full border-6 border-[var(--outline-variant)]/40 shadow-2xl pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {filteredPhotos.length > 1 && (
                  <div className="flex md:hidden items-center gap-1 pr-2 border-r-2 border-[var(--outline-variant)]/20">
                    <button
                      aria-label="Previous photo"
                      className="w-11 h-11 bg-transparent hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-surface)] rounded-full flex items-center justify-center transition-all active:scale-90"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptic.light();
                        prev();
                      }}
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      aria-label="Next photo"
                      className="w-11 h-11 bg-transparent hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-surface)] rounded-full flex items-center justify-center transition-all active:scale-90"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptic.light();
                        next();
                      }}
                    >
                      <ChevronRight size={22} />
                    </button>
                  </div>
                )}

                <div className="px-3 md:px-6 py-1 md:py-2 flex flex-col items-center">
                  <span className="text-[10px] md:text-[13px] capitalize font-black text-[var(--on-surface-variant)] opacity-60">
                    puppy:
                  </span>
                  <div className="flex items-center gap-1 md:gap-2 text-[var(--on-surface)] font-mono font-bold text-xs md:text-base">
                    <span className="text-[var(--primary)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="opacity-20">/</span>
                    <span className="opacity-60">
                      {String(filteredPhotos.length).padStart(2, "0")}
                    </span>
                  </div>
                </div>

                <div className="w-[2px] h-8 md:h-10 bg-[var(--outline-variant)]/30 rounded-full mx-1" />

                {filteredPhotos.length > 1 && (
                  <button
                    onClick={(e) => {
                      haptic.light();
                      randomPhoto(e);
                    }}
                    aria-label="Random puppy"
                    className="w-11 h-11 md:w-14 md:h-14 bg-[var(--primary-container)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-primary-container)] rounded-full flex items-center justify-center transition-all border-4 md:border-6 border-[var(--outline-variant)]/20 active:scale-90 group relative cursor-pointer"
                  >
                    <ShuffleIcon size={viewport.w < 768 ? 18 : 24} />
                    <span className="hidden md:block absolute -top-14 left-1/2 -translate-x-1/2 bg-[var(--surface-variant)] text-[var(--on-surface)] text-[10px] font-black px-4 py-2 rounded-xl border-4 border-[var(--outline-variant)] opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100 whitespace-nowrap pointer-events-none shadow-xl">
                      Random (R)
                    </span>
                  </button>
                )}

                <a
                  href={activePhoto.url}
                  download={activePhoto.filename}
                  onClick={() => haptic.light()}
                  aria-label="Download puppy photo"
                  className="w-11 h-11 md:w-14 md:h-14 bg-[var(--primary-container)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-primary-container)] rounded-full flex items-center justify-center transition-all border-4 md:border-6 border-[var(--outline-variant)]/20 active:scale-90 group relative cursor-pointer"
                >
                  <Download size={viewport.w < 768 ? 18 : 24} />
                  <span className="hidden md:block absolute -top-14 left-1/2 -translate-x-1/2 bg-[var(--surface-variant)] text-[var(--on-surface)] text-[10px] font-black px-4 py-2 rounded-xl border-4 border-[var(--outline-variant)] opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100 whitespace-nowrap pointer-events-none shadow-xl">
                    Download
                  </span>
                </a>

                <button
                  onClick={() => {
                    haptic.light();
                    window.open(activePhoto.url, "_blank");
                  }}
                  aria-label="Open raw image"
                  className="w-11 h-11 md:w-14 md:h-14 bg-[var(--primary-container)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)] text-[var(--on-primary-container)] rounded-full flex items-center justify-center transition-all border-4 md:border-6 border-[var(--outline-variant)]/20 active:scale-90 group relative cursor-pointer"
                >
                  <ExternalLink size={viewport.w < 768 ? 18 : 24} />
                  <span className="hidden md:block absolute -top-14 left-1/2 -translate-x-1/2 bg-[var(--surface-variant)] text-[var(--on-surface)] text-[10px] font-black px-4 py-2 rounded-xl border-4 border-[var(--outline-variant)] opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100 whitespace-nowrap pointer-events-none shadow-xl">
                    Open Raw
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
