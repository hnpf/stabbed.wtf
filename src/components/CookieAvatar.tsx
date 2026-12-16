import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "../constants";
import { PfpImage } from "./PfpImage";

function buildSevenSidedCookiePath(lobes = 7, outerRadius = 0.49, innerRadius = 0.405): string {
  const center = 0.5;
  const points: Array<{ x: number; y: number }> = [];

  for (let index = 0; index < lobes * 2; index++) {
    const angle = (index * Math.PI) / lobes - Math.PI / 2;
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    points.push({
      x: center + radius * Math.cos(angle),
      y: center + radius * Math.sin(angle),
    });
  }

  let path = "";
  for (let index = 0; index < points.length; index++) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const previous = points[(index - 1 + points.length) % points.length];
    const midpointPrevious = { x: (previous.x + current.x) / 2, y: (previous.y + current.y) / 2 };
    const midpointNext = { x: (current.x + next.x) / 2, y: (current.y + next.y) / 2 };

    if (index === 0) {
      path += `M ${midpointPrevious.x.toFixed(4)} ${midpointPrevious.y.toFixed(4)} `;
    }
    path += `Q ${current.x.toFixed(4)} ${current.y.toFixed(4)} ${midpointNext.x.toFixed(4)} ${midpointNext.y.toFixed(4)} `;
  }

  return `${path}Z`;
}

const COOKIE_7_PATH = buildSevenSidedCookiePath();

interface CookieAvatarProps {
  alt?: string;
  className?: string;
  imageClassName?: string;
  wiggle?: boolean;
  onClick?: () => void;
}

export function CookieAvatar({
  alt = "virex",
  className,
  imageClassName,
  wiggle = false,
  onClick,
}: CookieAvatarProps) {
  const clipId = useId();

  return (
    <div
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label="Go to info"
      className={cn("group/pfp relative overflow-hidden", className)}
      style={{ clipPath: `url(#${clipId})` }}
    >
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={COOKIE_7_PATH} />
          </clipPath>
        </defs>
      </svg>
      <motion.div
        whileHover={{ scale: 1.04, rotate: -1 }}
        whileTap={{ scale: 0.98 }}
        animate={{ rotate: wiggle ? [0, -10, 10, -10, 10, 0] : 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 22, mass: 0.6 }}
        className="absolute inset-0"
      >
        <PfpImage
          alt={alt}
          className={cn("h-full w-full object-cover", imageClassName)}
        />
      </motion.div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      >
        <path
          d={COOKIE_7_PATH}
          transform="scale(100)"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}