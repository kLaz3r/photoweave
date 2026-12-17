import { describe, expect, it } from "vitest";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import { effectiveDimensions } from "./dimensions";
import {
  EXPORT_PRESETS,
  estimateExportFileSize,
  extensionForFormat,
  formatFileSize,
  matchExportPreset,
  sanitizeExportFilename,
} from "./export-options";

describe("export presets", () => {
  it("maps preset dimensions + DPI to the exact exported pixel canvas", () => {
    const expected: Record<string, [number, number]> = {
      "social-media": [1080, 1080],
      "phone-wallpaper": [1080, 1920],
      "a4-print": [2480, 3508],
      "a3-print": [3508, 4961],
      "photo-4x6": [1200, 1800],
      "photo-8x10": [2400, 3000],
    };
    for (const preset of EXPORT_PRESETS) {
      const config = { ...DEFAULT_COLLAGE_CONFIG, ...preset.patch };
      const dims = effectiveDimensions(config);
      expect([dims.w, dims.h]).toEqual(expected[preset.id]);
      expect(matchExportPreset(config)?.id).toBe(preset.id);
    }
  });

  it("detects custom dimensions as not matching a preset", () => {
    const config = {
      ...DEFAULT_COLLAGE_CONFIG,
      ...EXPORT_PRESETS.find((p) => p.id === "a4-print")!.patch,
      widthMm: 220,
    };
    expect(matchExportPreset(config)).toBeNull();
  });
});

describe("export size estimation", () => {
  it("reports positive estimates that grow with JPEG quality and pixel count", () => {
    const low = estimateExportFileSize({
      ...DEFAULT_COLLAGE_CONFIG,
      dimensionMode: "px",
      widthPx: 1920,
      heightPx: 1080,
      outputFormat: "jpeg",
      exportQuality: 50,
    });
    const high = estimateExportFileSize({
      ...DEFAULT_COLLAGE_CONFIG,
      dimensionMode: "px",
      widthPx: 1920,
      heightPx: 1080,
      outputFormat: "jpeg",
      exportQuality: 95,
    });
    const png = estimateExportFileSize({
      ...DEFAULT_COLLAGE_CONFIG,
      dimensionMode: "px",
      widthPx: 1920,
      heightPx: 1080,
      outputFormat: "png",
    });
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low);
    expect(png).toBeGreaterThan(0);
  });

  it("estimates WebP as smaller than JPEG at the same quality", () => {
    const base = {
      ...DEFAULT_COLLAGE_CONFIG,
      dimensionMode: "px" as const,
      widthPx: 1920,
      heightPx: 1080,
      exportQuality: 90,
    };
    const jpeg = estimateExportFileSize({ ...base, outputFormat: "jpeg" });
    const webp = estimateExportFileSize({ ...base, outputFormat: "webp" });
    expect(webp).toBeGreaterThan(0);
    expect(webp).toBeLessThan(jpeg);
  });

  it("formats byte sizes", () => {
    expect(formatFileSize(512 * 1024)).toBe("512 KB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2.50 MB");
    expect(formatFileSize(12 * 1024 * 1024)).toBe("12.0 MB");
  });

  it("sanitizes export filenames and picks extensions", () => {
    expect(sanitizeExportFilename("  summer trip.jpg ")).toBe("summer trip");
    expect(sanitizeExportFilename('a/b:c*?"<>|')).toBe("a-b-c-");
    expect(sanitizeExportFilename("   ")).toBe("photoweave-collage");
    expect(sanitizeExportFilename("...")).toBe("photoweave-collage");
    expect(extensionForFormat("jpeg")).toBe(".jpg");
    expect(extensionForFormat("png")).toBe(".png");
    expect(extensionForFormat("webp")).toBe(".webp");
  });
});
