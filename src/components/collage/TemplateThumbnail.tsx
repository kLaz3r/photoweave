"use client";

import { useMemo } from "react";
import { DEFAULT_COLLAGE_CONFIG } from "~/lib/collage/config";
import type { CollageConfig } from "~/lib/collage/config";
import type { TemplateDefinition } from "~/lib/collage/templates";
import {
  getHeaderHeight,
  getNormalizedGaps,
  resolveTemplateSlots,
} from "~/lib/collage/template-layouts";
import { isValidHexColor } from "~/lib/collage/color-utils";

const TILE_COLORS = [
  "#7c6cf2",
  "#f4a261",
  "#e76f51",
  "#2a9d8f",
  "#e9c46a",
  "#8ab17d",
  "#d98cb3",
  "#64748b",
];

interface TemplateThumbnailProps {
  template: TemplateDefinition;
  imageCount: number;
  /** Aspect ratio (w/h) of the preview canvas. */
  aspect: number;
  /** Optional style/config overrides (used for the large selected preview). */
  config?: Partial<CollageConfig>;
}

/** SVG preview generated from the exact same normalized slot geometry as export. */
export function TemplateThumbnail({
  template,
  imageCount,
  aspect,
  config,
}: TemplateThumbnailProps) {
  const model = useMemo(() => {
    const width = 180;
    const height = Math.max(54, Math.round(width / Math.max(0.1, aspect)));
    const merged: CollageConfig = {
      ...DEFAULT_COLLAGE_CONFIG,
      ...template.defaultConfig,
      ...config,
      templateId: template.id,
      layoutStyle: template.legacyLayoutStyle,
    };
    const count = Math.max(1, imageCount);
    const slots = resolveTemplateSlots(template, count, aspect, merged);
    const header = getHeaderHeight(merged, template, aspect);
    const gap = getNormalizedGaps(merged.spacing, aspect);
    const background = isValidHexColor(merged.backgroundColor)
      ? merged.backgroundColor
      : "#FFFFFF";
    const borderColor = isValidHexColor(merged.borderColor)
      ? merged.borderColor
      : "#FFFFFF";
    return {
      width,
      height,
      slots,
      header,
      gap,
      background,
      borderColor,
      styleConfig: merged,
    };
  }, [template, imageCount, aspect, config]);

  const {
    width,
    height,
    slots,
    header,
    gap,
    background,
    borderColor,
    styleConfig,
  } = model;

  const smallDim = Math.min(width, height);
  const borderPx = template.features.border
    ? smallDim * (styleConfig.borderWidth / 100) * (template.features.polaroid ? 0.12 : 0.08)
    : 0;
  const radiusPx = template.features.cornerRadius
    ? Math.min(
        smallDim / 2,
        smallDim * (styleConfig.cornerRadius / 100) * 0.12,
      )
    : 0;

  const sortedSlots = [...slots].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0),
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full max-h-full w-auto max-w-full rounded-md shadow-sm"
      role="img"
      aria-label={`${template.name} layout preview`}
    >
      <rect width={width} height={height} fill={background} />
      {header > 0 && (
        <>
          <rect
            x={width * 0.28}
            y={height * (gap.y + header * 0.18)}
            width={width * 0.44}
            height={height * header * 0.34}
            rx={2}
            fill="currentColor"
            opacity={0.75}
          />
          <rect
            x={width * 0.34}
            y={height * (gap.y + header * 0.64)}
            width={width * 0.32}
            height={height * header * 0.14}
            rx={1.5}
            fill="currentColor"
            opacity={0.35}
          />
        </>
      )}
      {sortedSlots.map((slot, index) => {
        const x = slot.x * width;
        const y = slot.y * height;
        const w = Math.max(1, slot.width * width);
        const h = Math.max(1, slot.height * height);
        const cx = x + w / 2;
        const cy = y + h / 2;
        const rotate =
          slot.rotation && Math.abs(slot.rotation) > 0.01
            ? `rotate(${slot.rotation.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})`
            : undefined;
        const color = TILE_COLORS[index % TILE_COLORS.length]!;
        const isPolaroid = slot.style === "polaroid";
        const isFilm = slot.style === "film";
        const frame = isPolaroid
          ? Math.max(2, smallDim * (styleConfig.borderWidth / 100) * 0.1)
          : borderPx;

        return (
          <g key={index} transform={rotate}>
            {isPolaroid ? (
              <>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={Math.max(1, radiusPx)}
                  fill={borderColor}
                />
                <rect
                  x={x + frame}
                  y={y + frame}
                  width={Math.max(1, w - frame * 2)}
                  height={Math.max(1, h - frame - frame * 2.6)}
                  rx={Math.max(0.5, radiusPx * 0.6)}
                  fill={color}
                  opacity={0.9}
                />
                {styleConfig.captionsEnabled && (
                  <rect
                    x={x + w * 0.24}
                    y={y + h - frame * 1.45}
                    width={w * 0.52}
                    height={Math.max(1.5, frame * 0.45)}
                    rx={1}
                    fill="#222222"
                    opacity={0.35}
                  />
                )}
              </>
            ) : isFilm ? (
              <>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={1}
                  fill={borderColor}
                />
                <rect
                  x={x + frame}
                  y={y + frame}
                  width={Math.max(1, w - frame * 2)}
                  height={Math.max(1, h - frame * 2)}
                  fill={color}
                  opacity={0.9}
                />
              </>
            ) : (
              <>
                {frame > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={radiusPx}
                    fill={borderColor}
                  />
                )}
                <rect
                  x={x + (frame > 0 ? frame : 0)}
                  y={y + (frame > 0 ? frame : 0)}
                  width={Math.max(1, w - (frame > 0 ? frame * 2 : 0))}
                  height={Math.max(1, h - (frame > 0 ? frame * 2 : 0))}
                  rx={Math.max(0, radiusPx - (frame > 0 ? frame * 0.3 : 0))}
                  fill={color}
                  opacity={0.9}
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
