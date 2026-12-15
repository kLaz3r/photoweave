import type { ImageBlock } from "../config";
import { spacingToPixels } from "../dimensions";

interface ImageInfo {
  width: number;
  height: number;
  aspect: number;
}

interface HeartCell {
  x: number;
  y: number;
}

/** Implicit heart curve: (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0. */
function insideHeart(x: number, y: number): boolean {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

/**
 * Heart: places every photo inside a heart-shaped region, scaling and
 * evenly distributing tiles across the heart silhouette. Deterministic.
 */
export function heartPack(
  canvasWidth: number,
  canvasHeight: number,
  spacingPercent: number,
  images: ImageInfo[],
): ImageBlock[] {
  if (!images.length) return [];

  const spacingPx = spacingToPixels(canvasWidth, canvasHeight, spacingPercent);
  const margin = spacingPx;
  const usableW = Math.max(1, canvasWidth - margin * 2);
  const usableH = Math.max(1, canvasHeight - margin * 2);
  const count = images.length;

  if (count === 1) {
    return [
      {
        x: Math.round(margin),
        y: Math.round(margin),
        width: Math.max(1, Math.round(usableW)),
        height: Math.max(1, Math.round(usableH)),
        imageIndex: 0,
      },
    ];
  }

  // Find the smallest grid that yields at least `count` cells inside the heart.
  let cols = Math.max(4, Math.ceil(Math.sqrt(count * 2)));
  let rows = cols;
  let cells: HeartCell[] = [];
  let stepX = 2.6 / cols;
  let stepY = 2.55 / rows;

  for (let attempt = 0; attempt < 40; attempt++) {
    cells = [];
    rows = Math.max(4, Math.round(cols * 0.98));
    stepX = 2.6 / cols;
    stepY = 2.55 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -1.3 + (c + 0.5) * stepX;
        const y = 1.35 - (r + 0.5) * stepY;
        if (insideHeart(x, y)) {
          cells.push({ x, y });
        }
      }
    }
    if (cells.length >= count) break;
    cols += 1;
  }

  if (cells.length < count) {
    // Extremely defensive fallback: evenly tile the canvas.
    cols = Math.ceil(Math.sqrt(count));
    rows = Math.ceil(count / cols);
    const cellW = usableW / cols;
    const cellH = usableH / rows;
    return images.map((_, i) => ({
      x: Math.round(margin + (i % cols) * cellW),
      y: Math.round(margin + Math.floor(i / cols) * cellH),
      width: Math.max(1, Math.round(cellW)),
      height: Math.max(1, Math.round(cellH)),
      imageIndex: i,
    }));
  }

  // Select `count` cells spread evenly across the heart using farthest-point
  // sampling (deterministic, starting near the centroid).
  const selected: HeartCell[] = [];
  if (cells.length > count) {
    let cx = 0;
    let cy = 0;
    for (const cell of cells) {
      cx += cell.x;
      cy += cell.y;
    }
    cx /= cells.length;
    cy /= cells.length;

    let first = cells[0]!;
    let firstDist = Infinity;
    for (const cell of cells) {
      const d = (cell.x - cx) ** 2 + (cell.y - cy) ** 2;
      if (d < firstDist) {
        firstDist = d;
        first = cell;
      }
    }
    selected.push(first);

    const minDistSq = cells.map(
      (cell) => (cell.x - first.x) ** 2 + (cell.y - first.y) ** 2,
    );

    while (selected.length < count) {
      let bestIndex = -1;
      let bestDist = -1;
      for (let i = 0; i < cells.length; i++) {
        if (minDistSq[i]! > bestDist) {
          const cell = cells[i]!;
          // Skip already-selected cells (their distance array is 0).
          if (cell.x === selected[0]!.x && cell.y === selected[0]!.y) continue;
          bestDist = minDistSq[i]!;
          bestIndex = i;
        }
      }
      if (bestIndex === -1) break;
      const chosen = cells[bestIndex]!;
      selected.push(chosen);
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]!;
        const d =
          (cell.x - chosen.x) ** 2 + (cell.y - chosen.y) ** 2;
        if (d < minDistSq[i]!) minDistSq[i] = d;
      }
    }
  } else {
    selected.push(...cells);
  }

  // Bounding box of the heart cells (including half-step padding).
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    if (cell.x < minX) minX = cell.x;
    if (cell.x > maxX) maxX = cell.x;
    if (cell.y < minY) minY = cell.y;
    if (cell.y > maxY) maxY = cell.y;
  }
  minX -= stepX / 2;
  maxX += stepX / 2;
  minY -= stepY / 2;
  maxY += stepY / 2;

  const bboxW = Math.max(0.001, maxX - minX);
  const bboxH = Math.max(0.001, maxY - minY);
  const scale = Math.min(usableW / bboxW, usableH / bboxH);
  const contentW = bboxW * scale;
  const contentH = bboxH * scale;
  const offsetX = margin + (usableW - contentW) / 2;
  const offsetY = margin + (usableH - contentH) / 2;

  const tileW = stepX * scale * 0.88;
  const tileH = stepY * scale * 0.88;

  const blocks: ImageBlock[] = [];
  for (let i = 0; i < count; i++) {
    const cell = selected[i];
    if (!cell) break;
    const centerX = offsetX + (cell.x - minX) * scale;
    // Cell y increases upward; convert to canvas y (downward).
    const centerY = offsetY + (maxY - cell.y) * scale;
    blocks.push({
      x: Math.round(centerX - tileW / 2),
      y: Math.round(centerY - tileH / 2),
      width: Math.max(1, Math.round(tileW)),
      height: Math.max(1, Math.round(tileH)),
      imageIndex: i,
    });
  }

  return blocks;
}
