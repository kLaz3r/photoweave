import { describe, expect, it } from "vitest";
import {
  colorHasAlpha,
  isValidHexColor,
  parseColorRGBA,
} from "./color-utils";
import { createSeededRandom, hashString } from "./random";
import { effectiveDimensions, spacingToPixels } from "./dimensions";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import { computeFaceCropRect } from "./face-crop";
import { isMediaPipeInfoLog } from "./face-detection";
import {
  clampCrop,
  getDisplayDimensions,
  normalizeRotation,
  transformFaceForRotation,
} from "./image-transforms";

describe("color-utils", () => {
  it("parses 6- and 8-digit hex colors", () => {
    expect(parseColorRGBA("#ff0080")).toEqual({
      r: 255,
      g: 0,
      b: 128,
      a: 255,
    });
    expect(parseColorRGBA("#11223344")).toEqual({
      r: 17,
      g: 34,
      b: 51,
      a: 68,
    });
  });

  it("falls back to opaque white for invalid values", () => {
    expect(isValidHexColor("red")).toBe(false);
    expect(isValidHexColor("#12345")).toBe(false);
    expect(parseColorRGBA("not-a-color")).toEqual({
      r: 255,
      g: 255,
      b: 255,
      a: 255,
    });
  });

  it("detects alpha channels", () => {
    expect(colorHasAlpha("#ffffff")).toBe(false);
    expect(colorHasAlpha("#ffffff80")).toBe(true);
    expect(colorHasAlpha("#ffffff00")).toBe(true);
  });
});

describe("seeded random", () => {
  it("is deterministic for the same seed", () => {
    const a = Array.from({ length: 5 }, createSeededRandom(42));
    const b = Array.from({ length: 5 }, createSeededRandom(42));
    expect(a).toEqual(b);
    expect(hashString("hello")).toBe(hashString("hello"));
  });
});

describe("dimensions", () => {
  it("converts mm to pixels at the configured DPI", () => {
    const dims = effectiveDimensions({
      ...DEFAULT_COLLAGE_CONFIG,
      dimensionMode: "mm",
      widthMm: 254,
      heightMm: 127,
      dpi: 100,
    });
    expect(dims).toEqual({ w: 1000, h: 500 });
  });

  it("computes spacing consistently", () => {
    expect(spacingToPixels(1000, 500, 0)).toBe(0);
    expect(spacingToPixels(1000, 500, 100)).toBe(25);
  });
});

describe("computeFaceCropRect", () => {
  const face = { x1: 400, y1: 300, x2: 600, y2: 500, score: 0.9 };

  it("uses source-space crop dimensions, not output block dimensions", () => {
    const rect = computeFaceCropRect(4000, 3000, 500, 300, [face]);
    expect(rect).not.toBeNull();
    // 3:2 target over a 4:3 source: crop keeps the full width, 2400px tall.
    expect(rect!.width).toBeCloseTo(4000);
    expect(rect!.height).toBeCloseTo(2400);
  });

  it("centers on the face when the focus point allows it", () => {
    const offCenterFace = {
      x1: 1900,
      y1: 1400,
      x2: 2100,
      y2: 1600,
      score: 0.9,
    };
    const rect = computeFaceCropRect(4000, 3000, 500, 300, [offCenterFace]);
    expect(rect).not.toBeNull();
    expect(rect!.left).toBeCloseTo(0);
    expect(rect!.top).toBeCloseTo(300);
  });

  it("clamps centered portrait focus to source bounds", () => {
    const rect = computeFaceCropRect(3000, 4000, 300, 500, [face]);
    expect(rect).not.toBeNull();
    expect(rect!.height).toBeCloseTo(4000);
    expect(rect!.width).toBeCloseTo(2400);
    expect(rect!.left).toBeGreaterThanOrEqual(0);
    expect(rect!.top).toBeGreaterThanOrEqual(0);
    expect(rect!.left + rect!.width).toBeLessThanOrEqual(3000);
    expect(rect!.top + rect!.height).toBeLessThanOrEqual(4000);
  });

  it("returns null without faces or source", () => {
    expect(computeFaceCropRect(4000, 3000, 500, 300, [])).toBeNull();
    expect(computeFaceCropRect(0, 3000, 500, 300, [face])).toBeNull();
  });
});

describe("image transforms", () => {
  it("normalizes rotations to 0/90/180/270", () => {
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(540)).toBe(180);
  });

  it("swaps display dimensions for quarter turns", () => {
    expect(
      getDisplayDimensions({ width: 400, height: 300, rotation: 0 }),
    ).toEqual({ width: 400, height: 300, aspect: 400 / 300 });
    expect(
      getDisplayDimensions({ width: 400, height: 300, rotation: 90 }),
    ).toEqual({ width: 300, height: 400, aspect: 0.75 });
    expect(
      getDisplayDimensions({ width: 400, height: 300, rotation: 270 }),
    ).toEqual({ width: 300, height: 400, aspect: 0.75 });
  });

  it("clamps crop zoom and pan center into valid bounds", () => {
    expect(clampCrop({ zoom: 0.5, centerX: 0, centerY: 1 })).toEqual({
      zoom: 1,
      centerX: 0.5,
      centerY: 0.5,
    });
    expect(clampCrop({ zoom: 2, centerX: 0, centerY: 1 })).toEqual({
      zoom: 2,
      centerX: 0.25,
      centerY: 0.75,
    });
    expect(clampCrop({ zoom: 10, centerX: 0.5, centerY: 0.5 })).toEqual({
      zoom: 4,
      centerX: 0.5,
      centerY: 0.5,
    });
  });

  it("maps face boxes into rotated coordinates", () => {
    const face = { x1: 10, y1: 20, x2: 30, y2: 40, score: 0.9 };
    expect(transformFaceForRotation(face, 90, 100, 200)).toEqual({
      ...face,
      x1: 160,
      y1: 10,
      x2: 180,
      y2: 30,
    });
    expect(transformFaceForRotation(face, 180, 100, 200)).toEqual({
      ...face,
      x1: 70,
      y1: 160,
      x2: 90,
      y2: 180,
    });
    expect(transformFaceForRotation(face, 270, 100, 200)).toEqual({
      ...face,
      x1: 20,
      y1: 70,
      x2: 40,
      y2: 90,
    });
  });
});

describe("isMediaPipeInfoLog", () => {
  it("filters benign MediaPipe info/warning lines", () => {
    expect(
      isMediaPipeInfoLog([
        "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.",
      ]),
    ).toBe(true);
    expect(
      isMediaPipeInfoLog([
        "I1215 17:39:48.368999 2136208 gl_context_webgl.cc:91] Couldn't create webGL 2 context.",
      ]),
    ).toBe(true);
    expect(
      isMediaPipeInfoLog([
        "W1215 17:39:48.371000 2136208 gl_context_webgl.cc:116] Creating a context with WebGL 2 failed",
      ]),
    ).toBe(true);
    expect(isMediaPipeInfoLog(["Graph successfully started running."])).toBe(
      true,
    );
  });

  it("does not filter real errors", () => {
    expect(
      isMediaPipeInfoLog(["ERROR: something went wrong in MediaPipe"]),
    ).toBe(false);
    expect(isMediaPipeInfoLog([new Error("boom")])).toBe(false);
    expect(isMediaPipeInfoLog(["Uncaught TypeError: x is undefined"])).toBe(
      false,
    );
  });
});
