import React, { useState, memo, useId } from "react";
import { motion } from "motion/react";
import { cn } from "../constants";
import { haptic } from "../haptics";
import { ChevronRight } from "./MaterialIcon";
import { ExpressiveTooltip } from "./ExpressiveTooltip";
import { Ripple } from "./Ripple";

type NavIconShapeName = "cookie-6" | "oval" | "square" | "cookie-7" | "sunny" | "flower" | "puffy-diamond";

function scallopPath(lobes: number, innerRadius: number): string {
  const points = Array.from({ length: lobes * 2 }, (_, index) => {
    const angle = (index * Math.PI) / lobes - Math.PI / 2;
    const radius = index % 2 === 0 ? 0.49 : innerRadius;
    return { x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) };
  });

  return points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const midpointPrevious = { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
    const midpointNext = { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 };
    const command = index === 0 ? `M ${midpointPrevious.x} ${midpointPrevious.y} ` : "";
    return `${command}Q ${point.x} ${point.y} ${midpointNext.x} ${midpointNext.y}`;
  }).join(" ") + " Z";
}

const NAV_ICON_SHAPES: Record<NavIconShapeName, string> = {
  "cookie-6": scallopPath(6, 0.415),
  oval: "M 0.5 0.04 C 0.76 0.04 0.96 0.24 0.96 0.5 C 0.96 0.76 0.76 0.96 0.5 0.96 C 0.24 0.96 0.04 0.76 0.04 0.5 C 0.04 0.24 0.24 0.04 0.5 0.04 Z",
  square: "M 0.3 0.04 H 0.7 Q 0.96 0.04 0.96 0.3 V 0.7 Q 0.96 0.96 0.7 0.96 H 0.3 Q 0.04 0.96 0.04 0.7 V 0.3 Q 0.04 0.04 0.3 0.04 Z",
  "cookie-7": scallopPath(7, 0.405),
  sunny: scallopPath(8, 0.385),
  flower: scallopPath(6, 0.255),
  "puffy-diamond": "M 0.5 0.04 C 0.66 0.04 0.66 0.26 0.76 0.26 C 0.94 0.26 0.96 0.38 0.96 0.5 C 0.96 0.64 0.74 0.64 0.74 0.76 C 0.74 0.94 0.62 0.96 0.5 0.96 C 0.36 0.96 0.36 0.74 0.24 0.74 C 0.06 0.74 0.04 0.62 0.04 0.5 C 0.04 0.36 0.26 0.36 0.26 0.24 C 0.26 0.06 0.38 0.04 0.5 0.04 Z",
};

function NavIconShape({
  shape,
  isSelected,
  isHovered,
  isMini,
  children,
}: {
  shape: NavIconShapeName;
  isSelected: boolean;
  isHovered: boolean;
  isMini: boolean;
  children: React.ReactNode;
}) {
  const clipId = useId();

  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden transition-colors duration-200"
      style={{
        width: isMini ? 36 : 44,
        height: isMini ? 36 : 44,
        clipPath: `url(#${clipId})`,
        backgroundColor: isSelected
          ? isMini ? "var(--primary-container)" : "var(--primary)"
          : `color-mix(in oklch, var(--surface-variant) ${isHovered ? "56%" : "72%"}, var(--on-surface) ${isHovered ? "44%" : "28%"})`,
        color: isSelected
          ? isMini ? "var(--on-primary-container)" : "var(--on-primary)"
          : "var(--primary)",
      }}
    >
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={NAV_ICON_SHAPES[shape]} />
          </clipPath>
        </defs>
      </svg>
      {children}
    </div>
  );
}

export const SideItem = memo(
  ({
    glyph: Icon,
    text,
    isSelected,
    onSelect,
    isMini,
    isFirst,
    isLast,
    isFloating,
    isShort,
    layoutId,
    highHz,
    isFlipped,
    iconShape = "cookie-6",
  }: any) => {
    const [isHovered, setIsHovered] = useState(false);

    const squishySpring = {
      type: "spring" as const,
      stiffness: highHz ? 450 : 380,
      damping: highHz ? 32 : 28,
      mass: 0.6,
    };

    const rd =
      isFirst && isLast
        ? "rounded-[24px]"
        : isFirst
          ? "rounded-t-[22px] rounded-b-[6px]"
          : isLast
            ? "rounded-t-[6px] rounded-b-[22px]"
            : "rounded-[6px]";

    if (isMini) {
      const handleMiniSelect = (e: React.MouseEvent<HTMLButtonElement>) => {
        haptic.light();
        window.setTimeout(() => onSelect(e), 90);
      };

      return (
        <motion.button
          initial={false}
          animate={{
            opacity: 1,
            scale: 1,
          }}
          transition={squishySpring}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={(e) => {
            handleMiniSelect(e);
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={cn(
            "relative group outline-none cursor-pointer select-none flex flex-col justify-center items-center w-full shadow-none bg-transparent gap-0 sidebar-item rounded-2xl shrink-0",
            isShort ? "h-12" : "h-16",
            isSelected && "active",
          )}
          data-ripple-skip
        >
          <NavIconShape shape={iconShape} isSelected={isSelected} isHovered={isHovered} isMini>
            <Ripple enableHaptics={false} className="z-[1]" />
            <div className="relative z-10 flex items-center justify-center">
              <Icon size={24} weight={isSelected ? 400 : 350} fill={isSelected} />
            </div>
          </NavIconShape>

          <span className="text-[11px] font-expressive font-black uppercase tracking-widest mt-1 opacity-60 group-hover:opacity-100 transition-opacity relative z-10 italic">
            {text}
          </span>

          <ExpressiveTooltip text={text} show={isHovered} isFlipped={isFlipped} />
        </motion.button>
      );
    }

    return (
      <motion.button
        initial={false}
        animate={{
          opacity: 1,
          scale: 1,
          x: 0,
        }}
        transition={squishySpring}
        whileHover={{ scale: 1.015, x: 4 }}
        whileTap={{ scale: 0.98, x: -1 }}
        onClick={(e) => {
          haptic.light();
          onSelect(e);
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={cn(
          "relative group outline-none cursor-pointer flex items-center w-full px-3.5 gap-3.5 transition-colors duration-200 sidebar-item select-none border-0 shadow-none ring-0 overflow-hidden shrink-0",
          isFloating ? "py-4" : isShort ? "py-2.5" : "py-3.5",
          rd,
          isSelected
            ? "bg-[var(--primary-container)] text-[var(--on-primary-container)]"
            : "bg-[var(--surface-variant)]/40 text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/80"
        )}
      >
        <Ripple enableHaptics={false} />
        {/* left icon container */}
        <NavIconShape shape={iconShape} isSelected={isSelected} isHovered={isHovered} isMini={false}>
          <div className="flex items-center justify-center">
            <Icon size={24} weight={isSelected ? 400 : 350} fill={isSelected} />
          </div>
        </NavIconShape>

        {/* centered text */}
        <span
          className={cn(
            "flex-1 text-center ml-3 font-bold tracking-[0.5px] text-[16px] min-w-0 relative z-10 transition-colors duration-200 leading-none",
            isSelected
              ? "text-[var(--on-primary-container)] font-black"
              : "text-[var(--on-surface)] font-bold opacity-90 group-hover:opacity-100"
          )}
        >
          {text}
        </span>

        {/* right icon container/s */}
        <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center">
          <div
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-200",
              isSelected
                ? "bg-[var(--primary)]/10 text-[var(--on-primary-container)]"
                : "bg-[var(--surface)]/50 text-[var(--on-surface-variant)] group-hover:bg-[var(--primary)]/10 group-hover:text-[var(--primary)]"
            )}
          >
            <ChevronRight
              size={18}
              className={cn(
                "transition-transform duration-200",
                isSelected
                  ? "opacity-80"
                  : "opacity-50 group-hover:translate-x-0.5 group-hover:opacity-100"
              )}
            />
          </div>
        </div>
      </motion.button>
    );
  },
);
