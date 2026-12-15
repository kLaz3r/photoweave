import type { ImageBlock } from "../config";
import { spacingToPixels } from "../dimensions";
import { createSeededRandom } from "../random";

interface ImageInfo {
  width: number;
  height: number;
  aspect: number;
}

/**
 * Scrapbook: photos stay inside a tidy grid of cells but are rendered at
 * slightly varied sizes and off-center offsets for a casual, personal feel.
 * Deterministic and overlap-free.
 */
export function scrapbookPack(
  canvasWidth: number,
  canvasHeight: number,
  spacingPercent: number,
  images: ImageInfo[],
): ImageBlock[] {
  if (!images.length) return [];

  const spacingPx = spacingToPixels(canvasWidth, canvasHeight, spacingPercent);
  const count = images.length;
  const usableW = Math.max(1, canvasWidth - spacingPx * 2);
  const usableH = Math.max(1, canvasHeight - spacingPx * 2);

  const cols = Math.max(
    1,
    Math.min(
      count,
      Math.round(Math.sqrt(count * (canvasWidth / Math.max(1, canvasHeight)))),
    ),
  );
  const rows = Math.max(1, Math.ceil(count / cols));

  const cellW = Math.max(
    1,
    (usableW - spacingPx * (cols - 1)) / Math.max(1, cols),
  );
  const cellH = Math.max(
    1,
    (usableH - spacingPx * (rows - 1)) / Math.max(1, rows),
  );

  const rng = createSeededRandom(0x5c4a9b00 ^ count);
  const blocks: ImageBlock[] = [];

  for (let i = 0; i < count; i++) {
    const img = images[i]!;
    const row = Math.floor(i / cols);
    const col = i % cols;
    const cellX = spacingPx + col * (cellW + spacingPx);
    const cellY = spacingPx + row * (cellH + spacingPx);

    const aspect = img.aspect > 0 ? img.aspect : 1;
    let w = cellW;
    let h = w / aspect;
    if (h > cellH) {
      h = cellH;
      w = h * aspect;
    }

    const scale = 0.8 + rng() * 0.18;
    w = Math.max(1, w * scale);
    h = Math.max(1, h * scale);

    const slackX = Math.max(0, cellW - w);
    const slackY = Math.max(0, cellH - h);
    const x = cellX + slackX * (0.15 + rng() * 0.7);
    const y = cellY + slackY * (0.15 + rng() * 0.7);

    blocks.push({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(1, Math.round(w)),
      height: Math.max(1, Math.round(h)),
      imageIndex: i,
    });
  }

  return blocks;
}
