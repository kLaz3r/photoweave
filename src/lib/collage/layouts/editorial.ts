import type { ImageBlock } from "../config";
import { spacingToPixels } from "../dimensions";

interface ImageInfo {
  width: number;
  height: number;
  aspect: number;
}

/**
 * Editorial: one large hero photo paired with a tighter supporting grid,
 * magazine-style. Switches between side-by-side (landscape) and stacked
 * (portrait) compositions.
 */
export function editorialPack(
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

  if (images.length === 1) {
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

  const blocks: ImageBlock[] = [];
  const remaining = images.length - 1;
  const landscape = canvasWidth >= canvasHeight;

  if (landscape) {
    const heroW = Math.round((usableW - spacingPx) * 0.58);
    const heroH = Math.round(usableH);
    blocks.push({
      x: Math.round(margin),
      y: Math.round(margin),
      width: Math.max(1, heroW),
      height: Math.max(1, heroH),
      imageIndex: 0,
    });

    const sideX = margin + heroW + spacingPx;
    const sideW = Math.max(1, usableW - heroW - spacingPx);
    const cols = remaining <= 3 ? 1 : 2;
    const rows = Math.max(1, Math.ceil(remaining / cols));
    const cellW = Math.max(
      1,
      (sideW - spacingPx * (cols - 1)) / cols,
    );
    const cellH = Math.max(
      1,
      (usableH - spacingPx * (rows - 1)) / Math.max(1, rows),
    );

    let index = 1;
    for (let row = 0; row < rows && index < images.length; row++) {
      for (let col = 0; col < cols && index < images.length; col++) {
        blocks.push({
          x: Math.round(sideX + col * (cellW + spacingPx)),
          y: Math.round(margin + row * (cellH + spacingPx)),
          width: Math.max(1, Math.round(cellW)),
          height: Math.max(1, Math.round(cellH)),
          imageIndex: index,
        });
        index++;
      }
    }
  } else {
    const heroH = Math.round((usableH - spacingPx) * 0.56);
    blocks.push({
      x: Math.round(margin),
      y: Math.round(margin),
      width: Math.max(1, Math.round(usableW)),
      height: Math.max(1, heroH),
      imageIndex: 0,
    });

    const bottomY = margin + heroH + spacingPx;
    const bottomH = Math.max(1, usableH - heroH - spacingPx);
    const cols = Math.min(
      3,
      Math.max(1, Math.ceil(Math.sqrt(remaining))),
    );
    const rows = Math.max(1, Math.ceil(remaining / cols));
    const cellW = Math.max(
      1,
      (usableW - spacingPx * (cols - 1)) / cols,
    );
    const cellH = Math.max(
      1,
      (bottomH - spacingPx * (rows - 1)) / Math.max(1, rows),
    );

    let index = 1;
    for (let row = 0; row < rows && index < images.length; row++) {
      for (let col = 0; col < cols && index < images.length; col++) {
        blocks.push({
          x: Math.round(margin + col * (cellW + spacingPx)),
          y: Math.round(bottomY + row * (cellH + spacingPx)),
          width: Math.max(1, Math.round(cellW)),
          height: Math.max(1, Math.round(cellH)),
          imageIndex: index,
        });
        index++;
      }
    }
  }

  return blocks;
}
