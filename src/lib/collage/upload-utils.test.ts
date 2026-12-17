import { describe, expect, it } from "vitest";
import {
  computeScaledDimensions,
  getMaxSourceDimension,
  isHeicFile,
} from "./upload-utils";

describe("upload memory helpers", () => {
  it("scales working sources down more aggressively for large batches", () => {
    expect(getMaxSourceDimension(4)).toBe(3000);
    expect(getMaxSourceDimension(12)).toBe(1800);
    expect(getMaxSourceDimension(30)).toBe(1400);
    expect(getMaxSourceDimension(60)).toBe(1280);
    expect(getMaxSourceDimension(100)).toBe(1100);
    // Monotonically decreasing with photo count
    expect(getMaxSourceDimension(100)).toBeLessThan(
      getMaxSourceDimension(50),
    );
    expect(getMaxSourceDimension(50)).toBeLessThan(
      getMaxSourceDimension(10),
    );
  });

  it("keeps aspect ratio and never upscales", () => {
    expect(computeScaledDimensions(4000, 3000, 2000)).toEqual({
      width: 2000,
      height: 1500,
      scaled: true,
    });
    expect(computeScaledDimensions(1200, 1600, 2000)).toEqual({
      width: 1200,
      height: 1600,
      scaled: false,
    });
    expect(computeScaledDimensions(1000, 5000, 1000)).toEqual({
      width: 200,
      height: 1000,
      scaled: true,
    });
  });

  it("detects HEIC/HEIF files by extension or MIME type", () => {
    expect(isHeicFile({ name: "IMG_1234.HEIC", type: "" })).toBe(true);
    expect(isHeicFile({ name: "photo.heif", type: "image/heif" })).toBe(true);
    expect(isHeicFile({ name: "photo.jpg", type: "image/heic" })).toBe(true);
    expect(isHeicFile({ name: "photo.jpg", type: "image/jpeg" })).toBe(false);
    expect(isHeicFile({ name: "photo.png" })).toBe(false);
  });
});
