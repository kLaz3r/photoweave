import type { CollageConfig, OutputFormat } from "./config";
import { effectiveDimensions } from "./dimensions";

export interface ExportPreset {
  id: string;
  label: string;
  hint: string;
  patch: Partial<CollageConfig>;
}

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: "social-media",
    label: "Social media",
    hint: "1080 × 1080 px · square post",
    patch: {
      dimensionMode: "px",
      widthPx: 1080,
      heightPx: 1080,
      dpi: 96,
    },
  },
  {
    id: "phone-wallpaper",
    label: "Phone wallpaper",
    hint: "1080 × 1920 px · vertical",
    patch: {
      dimensionMode: "px",
      widthPx: 1080,
      heightPx: 1920,
      dpi: 96,
    },
  },
  {
    id: "a4-print",
    label: "A4 printing",
    hint: "210 × 297 mm · 300 DPI",
    patch: {
      dimensionMode: "mm",
      widthMm: 210,
      heightMm: 297,
      dpi: 300,
    },
  },
  {
    id: "a3-print",
    label: "A3 printing",
    hint: "297 × 420 mm · 300 DPI",
    patch: {
      dimensionMode: "mm",
      widthMm: 297,
      heightMm: 420,
      dpi: 300,
    },
  },
  {
    id: "photo-4x6",
    label: "4 × 6 photo",
    hint: "4 × 6 in · 300 DPI",
    patch: {
      dimensionMode: "mm",
      widthMm: 101.6,
      heightMm: 152.4,
      dpi: 300,
    },
  },
  {
    id: "photo-8x10",
    label: "8 × 10 photo",
    hint: "8 × 10 in · 300 DPI",
    patch: {
      dimensionMode: "mm",
      widthMm: 203.2,
      heightMm: 254,
      dpi: 300,
    },
  },
];

function approxEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

export function matchExportPreset(
  config: CollageConfig,
): ExportPreset | null {
  for (const preset of EXPORT_PRESETS) {
    const patch = preset.patch;
    if (patch.dimensionMode && config.dimensionMode !== patch.dimensionMode) {
      continue;
    }
    if (config.dimensionMode === "px") {
      if (
        patch.widthPx !== undefined &&
        patch.heightPx !== undefined &&
        approxEqual(config.widthPx, patch.widthPx) &&
        approxEqual(config.heightPx, patch.heightPx) &&
        (patch.dpi === undefined || approxEqual(config.dpi, patch.dpi))
      ) {
        return preset;
      }
    } else if (
      patch.widthMm !== undefined &&
      patch.heightMm !== undefined &&
      approxEqual(config.widthMm, patch.widthMm) &&
      approxEqual(config.heightMm, patch.heightMm) &&
      (patch.dpi === undefined || approxEqual(config.dpi, patch.dpi))
    ) {
      return preset;
    }
  }
  return null;
}

/**
 * Rough file-size estimate in bytes based on actual output pixels, format and
 * JPEG quality. Labeled as an estimate in the UI.
 */
export function estimateExportFileSize(config: CollageConfig): number {
  const { w, h } = effectiveDimensions(config);
  const pixels = Math.max(1, w) * Math.max(1, h);
  if (config.outputFormat === "png") {
    // PNG compresses photos moderately; transparent exports tend to be larger.
    const bytesPerPixel = config.transparentBackground ? 1.9 : 1.7;
    return Math.round(pixels * bytesPerPixel);
  }
  const q = Math.max(0.5, Math.min(1, config.exportQuality / 100));
  if (config.outputFormat === "webp") {
    // WebP is typically ~25–35% smaller than JPEG at the same quality.
    const bytesPerPixel = 0.09 + 0.62 * q * q;
    return Math.round(pixels * bytesPerPixel);
  }
  // JPEG: quality 90 ≈ 0.55 bytes/px, quality 50 ≈ 0.2, quality 100 ≈ 0.95.
  const bytesPerPixel = 0.12 + 0.92 * q * q;
  return Math.round(pixels * bytesPerPixel);
}

export function extensionForFormat(format: OutputFormat): string {
  if (format === "png") return ".png";
  if (format === "webp") return ".webp";
  return ".jpg";
}

/** Strip path/extension characters and fall back to the default filename. */
export function sanitizeExportFilename(raw: string | undefined | null): string {
  const cleaned = (raw ?? "")
    .trim()
    .replace(/\.(jpe?g|png|webp)$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^\.+|\.+$/g, "")
    .trim()
    .slice(0, 80)
    .trim();
  return cleaned || "photoweave-collage";
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  const mb = bytes / (1024 * 1024);
  if (mb >= 100) return `${Math.round(mb)} MB`;
  if (mb >= 10) return `${mb.toFixed(1)} MB`;
  return `${mb.toFixed(2)} MB`;
}
