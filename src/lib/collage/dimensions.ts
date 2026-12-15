import type { CollageConfig } from "./config";

/** Compute canvas pixel dimensions from config. */
export function effectiveDimensions(config: CollageConfig): {
  w: number;
  h: number;
} {
  if (config.dimensionMode === "mm") {
    return {
      w: Math.round((config.widthMm / 25.4) * config.dpi),
      h: Math.round((config.heightMm / 25.4) * config.dpi),
    };
  }
  return { w: config.widthPx, h: config.heightPx };
}

/**
 * Conservative upper bound for a single canvas allocation.
 * Mobile Safari caps canvas area well below desktop browsers; 60 MP keeps
 * print presets usable while avoiding guaranteed out-of-memory failures.
 */
export const MAX_EXPORT_PIXELS = 60_000_000;

export function isExportSizeTooLarge(config: CollageConfig): boolean {
  const { w, h } = effectiveDimensions(config);
  return Math.max(1, w) * Math.max(1, h) > MAX_EXPORT_PIXELS;
}

/** Spacing in pixels, shared by generator and layout algorithms. */
export function spacingToPixels(
  width: number,
  height: number,
  spacingPercent: number,
): number {
  return Math.round(
    Math.min(width, height) * (spacingPercent / 100) * 0.05,
  );
}
