import { describe, expect, it } from "vitest";
import { centeredPack } from "./centered";
import { editorialPack } from "./editorial";
import { gridPack } from "./grid";
import { heartPack } from "./heart";
import { masonryPack } from "./masonry";
import { scatteredPack } from "./scattered";
import { scrapbookPack } from "./scrapbook";
import { spiralPack } from "./spiral";
import type { ImageBlock } from "../config";

const images = [
  { width: 1600, height: 1200, aspect: 4 / 3 },
  { width: 900, height: 1600, aspect: 9 / 16 },
  { width: 1200, height: 1200, aspect: 1 },
  { width: 2000, height: 1000, aspect: 2 },
  { width: 1000, height: 1500, aspect: 2 / 3 },
  { width: 1400, height: 900, aspect: 14 / 9 },
];

function expectEveryImagePresent(blocks: ImageBlock[], count: number) {
  const indices = blocks.map((b) => b.imageIndex).sort((a, b) => a - b);
  expect(indices).toEqual(Array.from({ length: count }, (_, i) => i));
  for (const block of blocks) {
    expect(block.width).toBeGreaterThan(0);
    expect(block.height).toBeGreaterThan(0);
    expect(Number.isFinite(block.x)).toBe(true);
    expect(Number.isFinite(block.y)).toBe(true);
  }
}

describe("layout algorithms", () => {
  it("grid covers every image in a regular grid", () => {
    const blocks = gridPack(1920, 1080, 40, images);
    expectEveryImagePresent(blocks, images.length);
  });

  it("masonry covers every image deterministically", () => {
    const a = masonryPack(1920, 1080, 40, images);
    const b = masonryPack(1920, 1080, 40, images);
    expectEveryImagePresent(a, images.length);
    expect(a).toEqual(b);
  });

  it("scattered covers every image deterministically", () => {
    const a = scatteredPack(1920, 1080, 40, images);
    const b = scatteredPack(1920, 1080, 40, images);
    expectEveryImagePresent(a, images.length);
    expect(a).toEqual(b);
  });

  it("scattered never drops images even on a crowded canvas", () => {
    const blocks = scatteredPack(500, 500, 10, images);
    expectEveryImagePresent(blocks, images.length);
  });

  it("centered covers every image, including ring overflow cases", () => {
    const many = Array.from({ length: 18 }, (_, i) => ({
      width: 1200,
      height: i % 2 === 0 ? 800 : 1600,
      aspect: i % 2 === 0 ? 1.5 : 0.75,
    }));
    for (const dims of [
      [1920, 1080],
      [1080, 1920],
      [800, 800],
    ] as const) {
      const blocks = centeredPack(dims[0], dims[1], 40, many);
      expectEveryImagePresent(blocks, many.length);
    }
  });

  it("spiral covers every image", () => {
    const blocks = spiralPack(1920, 1080, 40, images);
    expectEveryImagePresent(blocks, images.length);
  });

  it("scrapbook covers every image deterministically without overlaps", () => {
    const a = scrapbookPack(1920, 1080, 40, images);
    const b = scrapbookPack(1920, 1080, 40, images);
    expectEveryImagePresent(a, images.length);
    expect(a).toEqual(b);
    for (let i = 0; i < a.length; i++) {
      for (let j = i + 1; j < a.length; j++) {
        const first = a[i]!;
        const second = a[j]!;
        const overlaps =
          first.x < second.x + second.width &&
          first.x + first.width > second.x &&
          first.y < second.y + second.height &&
          first.y + first.height > second.y;
        expect(overlaps).toBe(false);
      }
    }
  });

  it("editorial covers every image in landscape and portrait", () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1000, 1500],
    ] as const) {
      const blocks = editorialPack(w, h, 35, images);
      expectEveryImagePresent(blocks, images.length);
      for (const block of blocks) {
        expect(block.x).toBeGreaterThanOrEqual(0);
        expect(block.y).toBeGreaterThanOrEqual(0);
        expect(block.x + block.width).toBeLessThanOrEqual(w + 1);
        expect(block.y + block.height).toBeLessThanOrEqual(h + 1);
      }
    }
  });

  it("heart covers every image with unique positions inside the canvas", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      width: 1200,
      height: 800 + (i % 3) * 200,
      aspect: 1200 / (800 + (i % 3) * 200),
    }));
    const blocks = heartPack(1080, 1080, 30, many);
    expectEveryImagePresent(blocks, many.length);
    const positions = new Set(
      blocks.map((b) => `${String(b.x)},${String(b.y)}`),
    );
    expect(positions.size).toBe(blocks.length);
    for (const block of blocks) {
      expect(block.x).toBeGreaterThanOrEqual(0);
      expect(block.y).toBeGreaterThanOrEqual(0);
      expect(block.x + block.width).toBeLessThanOrEqual(1081);
      expect(block.y + block.height).toBeLessThanOrEqual(1081);
    }
  });

  it("heart handles 2 and 1 image edge cases", () => {
    const one = heartPack(800, 800, 20, [images[0]!]);
    expectEveryImagePresent(one, 1);
    const two = heartPack(800, 800, 20, images.slice(0, 2));
    expectEveryImagePresent(two, 2);
  });
});
