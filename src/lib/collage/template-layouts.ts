import type { CollageConfig, LoadedImage, SlotStyle } from "./config";
import type { TemplateDefinition } from "./templates";
import { createSeededRandom, hashString } from "./random";
import { centeredPack } from "./layouts/centered";
import { GLYPHS_5X7 } from "./layouts/glyphs";
import { heartPack } from "./layouts/heart";
import { masonryPack } from "./layouts/masonry";
import { scatteredPack } from "./layouts/scattered";
import { scrapbookPack } from "./layouts/scrapbook";

export interface NormalizedSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex?: number;
  style?: SlotStyle;
  captionSlot?: boolean;
}

interface Gaps {
  x: number;
  y: number;
}

/** Convert spacing 0–100 into normalized x/y gaps that look even physically. */
export function getNormalizedGaps(
  spacingPercent: number,
  aspect: number,
): Gaps {
  const g = Math.max(0, Math.min(100, spacingPercent)) * 0.0005;
  return aspect >= 1 ? { x: g / aspect, y: g } : { x: g, y: g * aspect };
}

/**
 * Normalized height reserved at the top when a template supports a headline
 * and text has been entered. Shared by the layout resolver and renderer.
 */
export function getHeaderHeight(
  config: Pick<CollageConfig, "headline" | "subheadline">,
  template: TemplateDefinition,
  aspect: number,
): number {
  if (!template.features.headline) return 0;
  const hasText =
    config.headline.trim().length > 0 || config.subheadline.trim().length > 0;
  if (!hasText) return 0;
  const physical = 0.16;
  return aspect >= 1 ? physical : physical * aspect;
}

interface ContentArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

function getContentArea(
  config: Pick<CollageConfig, "spacing" | "headline" | "subheadline">,
  template: TemplateDefinition,
  aspect: number,
  extraPhysicalInset = 0,
): { area: ContentArea; gap: Gaps; header: number } {
  const gap = getNormalizedGaps(config.spacing, aspect);
  const header = getHeaderHeight(config, template, aspect);
  const extraX = aspect >= 1 ? extraPhysicalInset / aspect : extraPhysicalInset;
  const extraY = aspect >= 1 ? extraPhysicalInset : extraPhysicalInset * aspect;
  const x = gap.x + extraX;
  const y =
    gap.y + extraY + (header > 0 ? header + gap.y * 0.75 : 0);
  const w = Math.max(0.08, 1 - 2 * x);
  const h = Math.max(0.08, 1 - y - gap.y - extraY);
  return { area: { x, y, w, h }, gap, header };
}

function tileGrid(
  count: number,
  cols: number,
  area: ContentArea,
  gap: Gaps,
  style: SlotStyle = "photo",
): NormalizedSlot[] {
  const safeCols = Math.max(1, Math.min(cols, count));
  const rows = Math.max(1, Math.ceil(count / safeCols));
  const cellW = Math.max(0.01, (area.w - gap.x * (safeCols - 1)) / safeCols);
  const cellH = Math.max(0.01, (area.h - gap.y * (rows - 1)) / rows);
  const slots: NormalizedSlot[] = [];

  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / safeCols);
    const col = i % safeCols;
    const itemsInRow = Math.min(safeCols, count - row * safeCols);
    const span = safeCols / itemsInRow;
    const width = span * cellW + (span - 1) * gap.x;
    const x = area.x + col * span * (cellW + gap.x);
    const y = area.y + row * (cellH + gap.y);
    slots.push({
      x,
      y,
      width,
      height: cellH,
      style,
    });
  }
  return slots;
}

function chooseGridCols(
  count: number,
  aspect: number,
  maxCols = 8,
): number {
  let best = 1;
  let bestScore = Infinity;
  const max = Math.max(1, Math.min(count, maxCols));
  for (let cols = 1; cols <= max; cols++) {
    const rows = Math.ceil(count / cols);
    const ratio = cols / rows;
    const remainder = count % cols;
    const score =
      Math.abs(ratio - aspect) +
      (remainder === 0 ? 0 : 0.35) +
      (cols > 4 && count <= 12 ? 0.1 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = cols;
    }
  }
  return best;
}

function sampleDims(count: number) {
  const aspects = [4 / 3, 3 / 4, 1, 3 / 2, 2 / 3, 16 / 9];
  return Array.from({ length: count }, (_, i) => {
    const aspect = aspects[i % aspects.length]!;
    return { width: 1000, height: 1000 / aspect, aspect };
  });
}

function normalizeBlocks(
  blocks: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>,
  canvasW: number,
  canvasH: number,
): NormalizedSlot[] {
  return blocks.map((block) => ({
    x: block.x / canvasW,
    y: block.y / canvasH,
    width: block.width / canvasW,
    height: block.height / canvasH,
    style: "photo",
  }));
}

function legacySlots(
  layout:
    | "masonry"
    | "centered"
    | "scattered"
    | "scrapbook"
    | "heart",
  count: number,
  aspect: number,
  config: Pick<CollageConfig, "spacing" | "headline" | "subheadline">,
  template: TemplateDefinition,
): NormalizedSlot[] {
  const w = 1000;
  const h = 1000 / Math.max(0.1, aspect);
  const dims = sampleDims(count);
  let blocks;
  switch (layout) {
    case "masonry":
      blocks = masonryPack(w, h, config.spacing, dims);
      break;
    case "centered":
      blocks = centeredPack(w, h, config.spacing, dims);
      break;
    case "scattered":
      blocks = scatteredPack(w, h, config.spacing, dims);
      break;
    case "scrapbook":
      blocks = scrapbookPack(w, h, config.spacing, dims);
      break;
    case "heart":
      blocks = heartPack(w, h, config.spacing, dims);
      break;
  }
  let slots = normalizeBlocks(blocks, w, h);

  const header = getHeaderHeight(config, template, aspect);
  if (header > 0) {
    const gap = getNormalizedGaps(config.spacing, aspect);
    const top = header + gap.y * 0.75;
    const scale = Math.max(0.2, 1 - top);
    slots = slots.map((slot) => ({
      ...slot,
      y: top + slot.y * scale,
      height: slot.height * scale,
    }));
  }
  return slots;
}

function shrinkSlots(
  slots: NormalizedSlot[],
  factor: number,
): NormalizedSlot[] {
  return slots.map((slot) => {
    const dw = (slot.width * (1 - factor)) / 2;
    const dh = (slot.height * (1 - factor)) / 2;
    return {
      ...slot,
      x: slot.x + dw,
      y: slot.y + dh,
      width: slot.width * factor,
      height: slot.height * factor,
    };
  });
}

function deterministicRotations(
  seedBase: number,
  count: number,
  maxAngle: number,
): number[] {
  const rng = createSeededRandom(seedBase ^ (count * 7919));
  return Array.from({ length: count }, () => (rng() * 2 - 1) * maxAngle);
}

function guillotineSlots(
  count: number,
  aspect: number,
  config: CollageConfig,
  template: TemplateDefinition,
): NormalizedSlot[] {
  const { area, gap } = getContentArea(config, template, aspect);
  interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
  }
  const rects: Rect[] = [{ ...area }];
  const rng = createSeededRandom(hashString(template.id) ^ (count * 40503));
  let splitIndex = 0;

  while (rects.length < count) {
    let target = 0;
    let best = -1;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i]!;
      const score = r.w * aspect * r.h;
      if (score > best) {
        best = score;
        target = i;
      }
    }
    const rect = rects[target]!;
    const physicalW = rect.w * aspect;
    const physicalH = rect.h;
    const ratio = splitIndex % 2 === 0 ? 0.58 + rng() * 0.05 : 0.42 - rng() * 0.05;
    splitIndex++;
    let a: Rect;
    let b: Rect;
    if (physicalW >= physicalH) {
      const cut = rect.w * ratio;
      a = {
        x: rect.x,
        y: rect.y,
        w: Math.max(0.01, cut - gap.x / 2),
        h: rect.h,
      };
      b = {
        x: rect.x + cut + gap.x / 2,
        y: rect.y,
        w: Math.max(0.01, rect.w - cut - gap.x / 2),
        h: rect.h,
      };
    } else {
      const cut = rect.h * ratio;
      a = {
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: Math.max(0.01, cut - gap.y / 2),
      };
      b = {
        x: rect.x,
        y: rect.y + cut + gap.y / 2,
        w: rect.w,
        h: Math.max(0.01, rect.h - cut - gap.y / 2),
      };
    }
    rects.splice(target, 1, a, b);
  }

  return rects.map((r) => ({
    x: r.x,
    y: r.y,
    width: r.w,
    height: r.h,
    style: "photo",
  }));
}

function magazineSlots(
  count: number,
  aspect: number,
  config: CollageConfig,
  template: TemplateDefinition,
): NormalizedSlot[] {
  const { area, gap } = getContentArea(config, template, aspect);
  if (count === 1) {
    return [
      {
        x: area.x,
        y: area.y,
        width: area.w,
        height: area.h,
        style: "photo",
      },
    ];
  }
  const remaining = count - 1;
  const landscape = aspect >= 1;
  const slots: NormalizedSlot[] = [];

  if (landscape) {
    const heroW = (area.w - gap.x) * 0.58;
    const heroH = area.h;
    slots.push({
      x: area.x,
      y: area.y,
      width: heroW,
      height: heroH,
      style: "photo",
    });
    const sideX = area.x + heroW + gap.x;
    const sideW = Math.max(0.02, area.w - heroW - gap.x);
    const cols = remaining <= 3 ? 1 : 2;
    const rows = Math.max(1, Math.ceil(remaining / cols));
    const cellW = Math.max(0.01, (sideW - gap.x * (cols - 1)) / cols);
    const cellH = Math.max(0.01, (area.h - gap.y * (rows - 1)) / rows);
    let index = 0;
    for (let r = 0; r < rows && index < remaining; r++) {
      for (let c = 0; c < cols && index < remaining; c++) {
        slots.push({
          x: sideX + c * (cellW + gap.x),
          y: area.y + r * (cellH + gap.y),
          width: cellW,
          height: cellH,
          style: "photo",
        });
        index++;
      }
    }
  } else {
    const heroH = (area.h - gap.y) * 0.56;
    const heroW = area.w;
    slots.push({
      x: area.x,
      y: area.y,
      width: heroW,
      height: heroH,
      style: "photo",
    });
    const bottomY = area.y + heroH + gap.y;
    const bottomH = Math.max(0.02, area.h - heroH - gap.y);
    const cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(remaining))));
    const rows = Math.max(1, Math.ceil(remaining / cols));
    const cellW = Math.max(0.01, (area.w - gap.x * (cols - 1)) / cols);
    const cellH = Math.max(0.01, (bottomH - gap.y * (rows - 1)) / rows);
    let index = 0;
    for (let r = 0; r < rows && index < remaining; r++) {
      for (let c = 0; c < cols && index < remaining; c++) {
        slots.push({
          x: area.x + c * (cellW + gap.x),
          y: bottomY + r * (cellH + gap.y),
          width: cellW,
          height: cellH,
          style: "photo",
        });
        index++;
      }
    }
  }
  return slots;
}

function circleSlots(
  count: number,
  aspect: number,
  config: CollageConfig,
  template: TemplateDefinition,
): NormalizedSlot[] {
  const { area, gap } = getContentArea(config, template, aspect);
  // Work in physical coordinates where height = 1 and width = aspect.
  const physX = area.x * aspect;
  const physY = area.y;
  const physW = area.w * aspect;
  const physH = area.h;
  const cx = physX + physW / 2;
  const cy = physY + physH / 2;
  const minDim = Math.min(physW, physH);
  const useCenter = config.centerPhoto && count >= 4;
  const slots: NormalizedSlot[] = [];

  const toSlot = (
    xPhys: number,
    yPhys: number,
    sizePhys: number,
  ): NormalizedSlot => ({
    x: (xPhys - sizePhys / 2) / aspect,
    y: yPhys - sizePhys / 2,
    width: sizePhys / aspect,
    height: sizePhys,
    style: "photo",
  });

  if (useCenter) {
    const centerSize = minDim * 0.36;
    slots.push(toSlot(cx, cy, centerSize));
  }

  const ringCount = useCenter ? count - 1 : count;
  if (ringCount > 0) {
    const radius = minDim * 0.36;
    const maxByCircumference =
      ringCount > 1
        ? (2 * Math.PI * radius * 0.62) / ringCount
        : minDim * 0.3;
    const ringSize = Math.max(
      minDim * 0.08,
      Math.min(minDim * 0.28, maxByCircumference),
    );
    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      const clampedX = Math.min(
        physX + physW - ringSize / 2,
        Math.max(physX + ringSize / 2, x),
      );
      const clampedY = Math.min(
        physY + physH - ringSize / 2,
        Math.max(physY + ringSize / 2, y),
      );
      slots.push(toSlot(clampedX, clampedY, ringSize));
    }
  }
  // Clamp any rounding sliver; suppress unused gap warning intentionally.
  void gap;
  return slots;
}

interface MosaicCell {
  col: number;
  row: number;
}

function selectSpreadCells(
  cells: MosaicCell[],
  count: number,
): MosaicCell[] {
  if (cells.length <= count) return cells;
  const selected: MosaicCell[] = [];
  const minDist = cells.map((cell) => {
    // Start from the top-most, left-most-ish central cell for determinism.
    return (cell.col - 2) ** 2 + (cell.row - 3.5) ** 2;
  });
  // Pick first = cell nearest the glyph centroid.
  let firstIdx = 0;
  let best = -1;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]!;
    let sum = 0;
    for (const c of cells) {
      sum += (cell.col - c.col) ** 2 + (cell.row - c.row) ** 2;
    }
    if (sum > best) {
      best = sum;
      firstIdx = i;
    }
  }
  selected.push(cells[firstIdx]!);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!;
    const s = cells[firstIdx]!;
    minDist[i] = (c.col - s.col) ** 2 + (c.row - s.row) ** 2;
  }
  while (selected.length < count) {
    let next = -1;
    let far = -1;
    for (let i = 0; i < cells.length; i++) {
      if (minDist[i]! > far) {
        far = minDist[i]!;
        next = i;
      }
    }
    if (next === -1) break;
    const chosen = cells[next]!;
    selected.push(chosen);
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
      const d = (c.col - chosen.col) ** 2 + (c.row - chosen.row) ** 2;
      if (d < minDist[i]!) minDist[i] = d;
    }
  }
  return selected;
}

function mosaicSlots(
  count: number,
  aspect: number,
  config: CollageConfig,
  template: TemplateDefinition,
): NormalizedSlot[] {
  const { area, gap } = getContentArea(config, template, aspect);
  const requested = config.mosaicText.trim().toUpperCase();
  const isNumber = template.features.mosaic === "number";
  const fallback = isNumber ? "5" : "A";
  const char = isNumber
    ? /^[0-9]$/.test(requested)
      ? requested
      : fallback
    : /^[A-Z]$/.test(requested)
      ? requested
      : fallback;
  const glyph = GLYPHS_5X7[char] ?? GLYPHS_5X7[fallback]!;

  const cells: MosaicCell[] = [];
  for (let row = 0; row < glyph.length; row++) {
    const line = glyph[row]!;
    for (let col = 0; col < line.length; col++) {
      if (line[col] === "#") cells.push({ col, row });
    }
  }
  const picked = selectSpreadCells(cells, Math.min(count, cells.length));
  if (picked.length < count) {
    // More photos than glyph cells: flow grid keeps every photo visible.
    return tileGrid(count, chooseGridCols(count, aspect, 6), area, gap);
  }

  // Fit the 5×7 glyph grid into the content area with square physical cells.
  const cols = 5;
  const rows = 7;
  const cellPhysical = Math.min(
    (area.w * aspect) / cols,
    area.h / rows,
  );
  const gridPhysW = cellPhysical * cols;
  const gridPhysH = cellPhysical * rows;
  const physX = area.x * aspect + (area.w * aspect - gridPhysW) / 2;
  const physY = area.y + (area.h - gridPhysH) / 2;
  const tile = cellPhysical * 0.84;

  return picked.map((cell) => {
    const cx = physX + (cell.col + 0.5) * cellPhysical;
    const cy = physY + (cell.row + 0.5) * cellPhysical;
    return {
      x: (cx - tile / 2) / aspect,
      y: cy - tile / 2,
      width: tile / aspect,
      height: tile,
      style: "photo",
    };
  });
}

/**
 * Resolve normalized slot geometry for any template and photo count.
 * Preview, export and thumbnails all share this function.
 */
export function resolveTemplateSlots(
  template: TemplateDefinition,
  count: number,
  aspect: number,
  config: CollageConfig,
): NormalizedSlot[] {
  const safeCount = Math.max(1, count);
  const safeAspect = Math.max(0.1, aspect);

  const seeds = (maxAngle: number) =>
      deterministicRotations(
        hashString(template.id) ^ (config.shuffleSeed * 2654435761),
        safeCount,
        maxAngle,
      );

    switch (template.id) {
      case "classic-2x2": {
        const { area, gap } = getContentArea(config, template, safeAspect);
        return tileGrid(safeCount, Math.min(2, safeCount), area, gap);
      }
      case "masonry": {
        return legacySlots("masonry", safeCount, safeAspect, config, template);
      }
      case "perfect-3x3": {
        const { area, gap } = getContentArea(config, template, safeAspect);
        return tileGrid(safeCount, Math.min(3, safeCount), area, gap);
      }
      case "photo-wall":
      case "film-contact-sheet":
      case "instagram-post": {
        const { area, gap } = getContentArea(config, template, safeAspect);
        const cols = chooseGridCols(
          safeCount,
          safeAspect,
          template.id === "film-contact-sheet" ? 4 : 5,
        );
        const style: SlotStyle =
          template.id === "film-contact-sheet" ? "film" : "photo";
        return tileGrid(safeCount, cols, area, gap, style);
      }
      case "asymmetric-grid": {
        return guillotineSlots(safeCount, safeAspect, config, template);
      }
      case "magazine":
      case "instagram-story":
      case "pinterest-collage":
      case "wedding-memories":
      case "travel-memories": {
        if (template.id === "instagram-story" || template.id === "pinterest-collage") {
          return legacySlots("masonry", safeCount, safeAspect, config, template);
        }
        return magazineSlots(safeCount, safeAspect, config, template);
      }
      case "landscape-banner": {
        const { area, gap } = getContentArea(config, template, safeAspect);
        return tileGrid(
          safeCount,
          Math.min(safeCount, Math.max(3, Math.min(5, safeCount))),
          area,
          gap,
        );
      }
      case "focus-layout":
      case "circle": {
        if (template.id === "circle") {
          return circleSlots(safeCount, safeAspect, config, template);
        }
        return legacySlots("centered", safeCount, safeAspect, config, template);
      }
      case "film-strip": {
        const { area, gap } = getContentArea(config, template, safeAspect);
        const rows = Math.max(
          1,
          Math.round(Math.sqrt(safeCount / Math.max(0.4, safeAspect))),
        );
        const cols = Math.ceil(safeCount / rows);
        return tileGrid(safeCount, cols, area, gap, "film");
      }
      case "overlap": {
        const slots = legacySlots("scattered", safeCount, safeAspect, config, template);
        const rotations = seeds(7);
        return slots.map((slot, i) => {
          const expand = 1.16;
          const cx = slot.x + slot.width / 2;
          const cy = slot.y + slot.height / 2;
          return {
            ...slot,
            x: cx - (slot.width * expand) / 2,
            y: cy - (slot.height * expand) / 2,
            width: slot.width * expand,
            height: slot.height * expand,
            rotation: rotations[i] ?? 0,
            zIndex: (i % 3) * 2,
          };
        });
      }
      case "polaroid":
      case "family-memories": {
        const { area, gap } = getContentArea(config, template, safeAspect, 0.012);
        const cols = chooseGridCols(safeCount, safeAspect, 5);
        const base = tileGrid(safeCount, cols, area, gap, "polaroid");
        const rotations = seeds(3.2);
        const shrunk = shrinkSlots(base, 0.9);
        return shrunk.map((slot, i) => ({
          ...slot,
          rotation: rotations[i] ?? 0,
          captionSlot: true,
        }));
      }
      case "scrapbook":
      case "birthday-memories": {
        const slots = legacySlots("scrapbook", safeCount, safeAspect, config, template);
        const rotations = seeds(5);
        return slots.map((slot, i) => ({
          ...slot,
          rotation: rotations[i] ?? 0,
        }));
      }
      case "memory-wall": {
        const slots = legacySlots("scattered", safeCount, safeAspect, config, template);
        const rotations = seeds(4.5);
        return slots.map((slot, i) => ({
          ...slot,
          rotation: rotations[i] ?? 0,
        }));
      }
      case "heart": {
        return legacySlots("heart", safeCount, safeAspect, config, template);
      }
      case "number-mosaic":
      case "letter-mosaic": {
        return mosaicSlots(safeCount, safeAspect, config, template);
      }
      default:
        return legacySlots("masonry", safeCount, safeAspect, config, template);
    }
}

/**
 * Determine which image index occupies each template slot. Handles pinned hero
 * photos and deterministic shuffle while keeping every slot filled.
 */
export function computeSlotImageOrder(
  images: Array<Pick<LoadedImage, "id">>,
  count: number,
  template: TemplateDefinition,
  config: Pick<CollageConfig, "heroImageId" | "shuffleSeed" | "layoutStyle">,
): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  if (count <= 1) return order;

  let lockedSlot = -1;
  if (template.features.heroPhoto && config.heroImageId) {
    const heroIndex = images.findIndex((img) => img.id === config.heroImageId);
    if (heroIndex >= 0 && heroIndex < count) {
      if (heroIndex !== 0) {
        const first = order[0]!;
        order[0] = order[heroIndex]!;
        order[heroIndex] = first;
      }
      lockedSlot = 0;
    }
  }

  if (config.shuffleSeed !== 0) {
    const rng = createSeededRandom(
      (config.shuffleSeed * 2654435761) ^
        hashString(template.id) ^
        (count * 40503),
    );
    const movableSlots = order
      .map((_, slot) => slot)
      .filter((slot) => slot !== lockedSlot);
    const values = movableSlots.map((slot) => order[slot]!);
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = values[i]!;
      values[i] = values[j]!;
      values[j] = tmp;
    }
    movableSlots.forEach((slot, i) => {
      order[slot] = values[i]!;
    });
  }

  return order;
}
