import type { CollageConfig, ImageBlock } from "../config";
import { centeredPack } from "./centered";
import { editorialPack } from "./editorial";
import { gridPack } from "./grid";
import { heartPack } from "./heart";
import { masonryPack } from "./masonry";
import { scatteredPack } from "./scattered";
import { scrapbookPack } from "./scrapbook";
import { spiralPack } from "./spiral";

export interface LayoutImageDims {
  width: number;
  height: number;
  aspect: number;
}

/** Shared layout dispatcher used by both rendering and template thumbnails. */
export function packLayout(
  canvasW: number,
  canvasH: number,
  spacing: number,
  layoutStyle: CollageConfig["layoutStyle"],
  imageDims: LayoutImageDims[],
): ImageBlock[] {
  switch (layoutStyle) {
    case "masonry":
      return masonryPack(canvasW, canvasH, spacing, imageDims);
    case "grid":
      return gridPack(canvasW, canvasH, spacing, imageDims);
    case "scattered":
      return scatteredPack(canvasW, canvasH, spacing, imageDims);
    case "centered":
      return centeredPack(canvasW, canvasH, spacing, imageDims);
    case "spiral":
      return spiralPack(canvasW, canvasH, spacing, imageDims);
    case "scrapbook":
      return scrapbookPack(canvasW, canvasH, spacing, imageDims);
    case "editorial":
      return editorialPack(canvasW, canvasH, spacing, imageDims);
    case "heart":
      return heartPack(canvasW, canvasH, spacing, imageDims);
  }
}
