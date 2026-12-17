import { describe, expect, it } from "vitest";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import {
  EMPTY_TEMPLATE_PREFS,
  MAX_RECENTS,
  addStylePresetPref,
  pickStylePatch,
  recordRecentTemplate,
  removeStylePresetPref,
  sanitizeTemplatePrefs,
  toggleFavoritePref,
} from "./template-prefs";

describe("template preferences", () => {
  it("toggles favorites", () => {
    const added = toggleFavoritePref(EMPTY_TEMPLATE_PREFS, "polaroid");
    expect(added.favorites).toEqual(["polaroid"]);
    const removed = toggleFavoritePref(added, "polaroid");
    expect(removed.favorites).toEqual([]);
  });

  it("records recent templates uniquely, newest first, capped", () => {
    let prefs = EMPTY_TEMPLATE_PREFS;
    for (let i = 0; i < MAX_RECENTS + 3; i++) {
      prefs = recordRecentTemplate(prefs, `t${i}`);
    }
    expect(prefs.recents).toHaveLength(MAX_RECENTS);
    expect(prefs.recents[0]).toBe(`t${MAX_RECENTS + 2}`);
    prefs = recordRecentTemplate(prefs, "t5");
    expect(prefs.recents[0]).toBe("t5");
    expect(prefs.recents.filter((id) => id === "t5")).toHaveLength(1);
  });

  it("sanitizes stored preferences", () => {
    const prefs = sanitizeTemplatePrefs({
      favorites: ["a", "a", 4],
      recents: "nope",
      stylePresets: [
        null,
        { id: "p1", name: "Warm", patch: { spacing: 12, widthPx: 5000 } },
      ],
    });
    expect(prefs.favorites).toEqual(["a"]);
    expect(prefs.recents).toEqual([]);
    expect(prefs.stylePresets).toHaveLength(1);
    expect(prefs.stylePresets[0]!.patch.spacing).toBe(12);
    expect(
      (prefs.stylePresets[0]!.patch as Record<string, unknown>).widthPx,
    ).toBeUndefined();
    expect(sanitizeTemplatePrefs("garbage")).toEqual(EMPTY_TEMPLATE_PREFS);
  });

  it("saves and removes style presets without dimensions", () => {
    const config = {
      ...DEFAULT_COLLAGE_CONFIG,
      widthPx: 4000,
      spacing: 12,
      headline: "Summer",
    };
    const patch = pickStylePatch(config);
    expect(patch.spacing).toBe(12);
    expect(patch.headline).toBe("Summer");
    expect((patch as Record<string, unknown>).widthPx).toBeUndefined();
    expect((patch as Record<string, unknown>).templateId).toBeUndefined();

    const { prefs, preset } = addStylePresetPref(EMPTY_TEMPLATE_PREFS, " Warm ", config);
    expect(preset.name).toBe("Warm");
    expect(prefs.stylePresets).toHaveLength(1);
    const removed = removeStylePresetPref(prefs, preset.id);
    expect(removed.stylePresets).toHaveLength(0);
  });
});
