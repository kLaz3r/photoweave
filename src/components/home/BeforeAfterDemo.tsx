"use client";

import Image from "next/image";
import { useState } from "react";

const BEFORE_LAYOUT = [
  { top: "6%", left: "4%", width: "30%", rotate: -8, aspect: "4 / 3" },
  { top: "2%", left: "58%", width: "33%", rotate: 7, aspect: "4 / 3" },
  { top: "38%", left: "26%", width: "28%", rotate: 4, aspect: "4 / 3" },
  { top: "62%", left: "6%", width: "32%", rotate: -5, aspect: "4 / 3" },
  { top: "28%", left: "70%", width: "26%", rotate: -6, aspect: "3 / 4" },
  { top: "62%", left: "60%", width: "33%", rotate: 8, aspect: "4 / 3" },
];

interface BeforeAfterDemoProps {
  photos: string[];
  collageSrc: string;
  photoCount?: number;
}

/** Interactive before/after comparison between loose photos and one collage. */
export function BeforeAfterDemo({
  photos,
  collageSrc,
  photoCount,
}: BeforeAfterDemoProps) {
  const [position, setPosition] = useState(52);
  const count = photoCount ?? photos.length;

  return (
    <figure className="w-full">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] border border-[color:color-mix(in_oklch,var(--theme-text)_15%,transparent)] bg-white shadow-2xl focus-within:ring-2 focus-within:ring-[color:var(--theme-accent)]">
        {/* Before: loose individual photos */}
        <div className="preview-checkerboard absolute inset-0 p-5 sm:p-8">
          <div className="relative h-full w-full">
            {photos.map((src, index) => {
              const layout = BEFORE_LAYOUT[index];
              if (!layout) return null;
              return (
                <div
                  key={src}
                  className="absolute overflow-hidden rounded-lg border-4 border-white bg-white shadow-lg"
                  style={{
                    top: layout.top,
                    left: layout.left,
                    width: layout.width,
                    aspectRatio: layout.aspect,
                    rotate: `${layout.rotate}deg`,
                  }}
                >
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="(max-width: 768px) 30vw, 220px"
                    className="object-cover"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* After: finished collage revealed from the right */}
        <div
          className="absolute inset-0 bg-[#f2ede3]"
          style={{ clipPath: `inset(0 0 0 ${position}%)` }}
        >
          <Image
            src={collageSrc}
            alt="Finished collage example made with PhotoWeave"
            fill
            sizes="(max-width: 1024px) 100vw, 760px"
            className="object-cover"
          />
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-3 left-3 z-30 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          Before · {count} photos
        </span>
        <span className="pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          After · One collage
        </span>

        {/* Divider + handle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-white shadow-[0_0_12px_rgba(0,0,0,0.35)]"
          style={{ left: `${position}%` }}
        >
          <span className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm font-semibold text-gray-900 shadow-xl">
            ↔
          </span>
        </div>

        {/* Invisible full-area range control for mouse, touch and keyboard */}
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Drag to compare individual photos with the finished collage"
          aria-valuetext={`${position}% finished collage revealed`}
          className="absolute inset-0 z-40 h-full w-full cursor-ew-resize opacity-0"
        />

        <span className="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white backdrop-blur-sm">
          Drag to compare
        </span>
      </div>
    </figure>
  );
}
