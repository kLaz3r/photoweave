import { describe, expect, it } from "vitest";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import {
  TEMPLATES,
  applyTemplatePatch,
  getTemplate,
  getTemplateSuggestions,
} from "./templates";
import {
  computeSlotImageOrder,
  getHeaderHeight,
  resolveTemplateSlots,
} from "./template-layouts";

function configFor(templateId: string) {
  const template = getTemplate(templateId);
  return {
    ...DEFAULT_COLLAGE_CONFIG,
    ...applyTemplatePatch(template),
  };
}

describe("template layout resolution", () => {
  for (const template of TEMPLATES) {
    it(`${template.id} produces valid slots across supported counts and aspects`, () => {
      const counts = [
        Math.max(1, template.minPhotos),
        template.recommendedPhotos,
        template.maxPhotos,
      ];
      const aspects = [
        template.fixedAspect ? template.aspect : 4 / 3,
        template.fixedAspect ? template.aspect : 0.75,
      ];
      const config = configFor(template.id);

      for (const count of counts) {
        for (const aspect of aspects) {
          const slots = resolveTemplateSlots(template, count, aspect, config);
          expect(slots.length).toBe(count);
          for (const slot of slots) {
            expect(Number.isFinite(slot.x)).toBe(true);
            expect(Number.isFinite(slot.y)).toBe(true);
            expect(Number.isFinite(slot.width)).toBe(true);
            expect(Number.isFinite(slot.height)).toBe(true);
            expect(slot.width).toBeGreaterThan(0);
            expect(slot.height).toBeGreaterThan(0);
            expect(slot.x).toBeGreaterThanOrEqual(-0.06);
            expect(slot.y).toBeGreaterThanOrEqual(-0.06);
            expect(slot.x + slot.width).toBeLessThanOrEqual(1.08);
            expect(slot.y + slot.height).toBeLessThanOrEqual(1.08);
          }
        }
      }
    });
  }

  it("is deterministic for the same inputs and seed", () => {
    const config = { ...configFor("scrapbook"), shuffleSeed: 4 };
    const template = getTemplate("scrapbook");
    const a = resolveTemplateSlots(template, 7, 4 / 3, config);
    const b = resolveTemplateSlots(template, 7, 4 / 3, config);
    expect(a).toEqual(b);
  });

  it("reserves a header only when supported and text is present", () => {
    const magazine = getTemplate("magazine");
    expect(getHeaderHeight({ headline: "", subheadline: "" }, magazine, 4 / 3)).toBe(0);
    expect(
      getHeaderHeight({ headline: "Hello", subheadline: "" }, magazine, 4 / 3),
    ).toBeGreaterThan(0);
    const grid = getTemplate("classic-2x2");
    expect(
      getHeaderHeight({ headline: "Hello", subheadline: "" }, grid, 4 / 3),
    ).toBe(0);
  });

  it("handles out-of-range photo counts without crashing", () => {
    const template = getTemplate("classic-2x2");
    const config = configFor("classic-2x2");
    for (const count of [1, 2, 6, 12]) {
      const slots = resolveTemplateSlots(template, count, 4 / 3, config);
      expect(slots.length).toBe(count);
      for (const slot of slots) {
        expect(slot.width).toBeGreaterThan(0);
        expect(slot.height).toBeGreaterThan(0);
      }
    }
  });

  it("renders heart and mosaic slots as recognizable non-grid shapes", () => {
    const heartConfig = configFor("heart");
    const heart = resolveTemplateSlots(
      getTemplate("heart"),
      12,
      1,
      heartConfig,
    );
    const rows = new Set(heart.map((slot) => Math.round(slot.y * 10)));
    expect(rows.size).toBeGreaterThan(2);

    const mosaic = resolveTemplateSlots(
      getTemplate("number-mosaic"),
      15,
      4 / 5,
      { ...configFor("number-mosaic"), mosaicText: "5" },
    );
    expect(mosaic.length).toBe(15);
  });
});

describe("template metadata and assignment", () => {
  it("applies template patches with id and legacy style", () => {
    const patch = applyTemplatePatch(getTemplate("instagram-story"));
    expect(patch.templateId).toBe("instagram-story");
    expect(patch.layoutStyle).toBe("masonry");
    expect(patch.widthPx).toBe(1080);
    expect(patch.heightPx).toBe(1920);
  });

  it("suggests four distinct templates for uploaded photo counts", () => {
    for (const count of [2, 4, 7, 9, 12, 16]) {
      for (const aspect of [4 / 3, 9 / 16]) {
        const suggestions = getTemplateSuggestions(count, aspect);
        expect(suggestions).toHaveLength(4);
        const ids = suggestions.map((suggestion) => suggestion.template.id);
        expect(new Set(ids).size).toBe(4);
        for (const suggestion of suggestions) {
          expect(suggestion.template).toBeDefined();
          expect(suggestion.role.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("shuffles slot assignment deterministically and keeps the main photo pinned", () => {
    const images = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    const template = getTemplate("magazine");
    const base = {
      layoutStyle: template.legacyLayoutStyle,
      heroImageId: null,
      shuffleSeed: 0,
    };
    expect(computeSlotImageOrder(images, 4, template, base)).toEqual([
      0, 1, 2, 3,
    ]);

    const shuffled = computeSlotImageOrder(images, 4, template, {
      ...base,
      shuffleSeed: 3,
    });
    expect([...shuffled].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    expect(
      computeSlotImageOrder(images, 4, template, {
        ...base,
        shuffleSeed: 3,
      }),
    ).toEqual(shuffled);

    const withHero = computeSlotImageOrder(images, 4, template, {
      layoutStyle: template.legacyLayoutStyle,
      heroImageId: "c",
      shuffleSeed: 7,
    });
    expect(withHero[0]).toBe(2);
    expect([...withHero].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });
});
