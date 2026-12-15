"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

const SCATTERED = [
  { top: "4%", left: "2%", width: "34%", rotate: -8, aspect: "4 / 3" },
  { top: "2%", left: "56%", width: "36%", rotate: 7, aspect: "4 / 3" },
  { top: "40%", left: "22%", width: "30%", rotate: 4, aspect: "4 / 3" },
  { top: "58%", left: "0%", width: "36%", rotate: -6, aspect: "4 / 3" },
  { top: "36%", left: "68%", width: "29%", rotate: -5, aspect: "3 / 4" },
  { top: "62%", left: "56%", width: "35%", rotate: 8, aspect: "4 / 3" },
];

interface HeroCollageAnimationProps {
  photos: string[];
}

/** Animated demonstration of loose photos assembling into one collage. */
export function HeroCollageAnimation({ photos }: HeroCollageAnimationProps) {
  const reduceMotion = useReducedMotion();
  const [assembled, setAssembled] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const play = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (reduceMotion) {
      setAssembled(true);
      return;
    }
    setAssembled(false);
    timerRef.current = setTimeout(() => setAssembled(true), 550);
  }, [reduceMotion]);

  useEffect(() => {
    play();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [play]);

  const shownPhotos = photos.slice(0, 6);

  return (
    <figure className="w-full">
      <div className="preview-checkerboard relative overflow-hidden rounded-[28px] border border-[color:color-mix(in_oklch,var(--theme-text)_15%,transparent)] p-4 shadow-2xl sm:p-6">
        <motion.div
          layout
          className={
            assembled
              ? "grid aspect-[4/3] w-full grid-cols-3 grid-rows-2 gap-2 rounded-2xl bg-white p-3 shadow-2xl sm:gap-3 sm:p-4"
              : "relative aspect-[4/3] w-full"
          }
          transition={{ type: "spring", stiffness: 150, damping: 20 }}
        >
          {shownPhotos.map((src, index) => {
            const config = SCATTERED[index]!;
            return (
              <motion.div
                key={src}
                layout
                animate={{ rotate: assembled ? 0 : config.rotate }}
                transition={{
                  layout: {
                    type: "spring",
                    stiffness: 170,
                    damping: 22,
                    delay: index * 0.035,
                  },
                  rotate: {
                    type: "spring",
                    stiffness: 170,
                    damping: 20,
                    delay: index * 0.035,
                  },
                }}
                className={
                  assembled
                    ? "relative min-h-0 overflow-hidden rounded-lg"
                    : "absolute overflow-hidden rounded-xl border-[5px] border-white bg-white shadow-xl"
                }
                style={
                  assembled
                    ? undefined
                    : {
                        top: config.top,
                        left: config.left,
                        width: config.width,
                        aspectRatio: config.aspect,
                        zIndex: index,
                      }
                }
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1024px) 34vw, 220px"
                  className="pointer-events-none select-none object-cover"
                  draggable={false}
                />
              </motion.div>
            );
          })}
        </motion.div>
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-3 text-xs opacity-60">
        <span>6 photos · assembled automatically</span>
        <button
          type="button"
          onClick={play}
          className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <polyline points="3 3 3 8 8 8" />
          </svg>
          Replay
        </button>
      </figcaption>
    </figure>
  );
}
