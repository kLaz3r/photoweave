import type { CollageConfig } from "./config";

export interface StylePreset {
  id: string;
  name: string;
  patch: Partial<CollageConfig>;
}

export interface TemplatePrefs {
  favorites: string[];
  recents: string[];
  stylePresets: StylePreset[];
}

export const TEMPLATE_PREFS_STORAGE_KEY = "photoweave.template-prefs.v1";
export const MAX_RECENTS = 8;
export const MAX_STYLE_PRESETS = 20;

export const EMPTY_TEMPLATE_PREFS: TemplatePrefs = {
  favorites: [],
  recents: [],
  stylePresets: [],
};

const STYLE_KEYS: ReadonlyArray<keyof CollageConfig> = [
  "spacing",
  "backgroundColor",
  "backgroundTexture",
  "maintainAspectRatio",
  "applyShadow",
  "shadowIntensity",
  "borderWidth",
  "borderColor",
  "cornerRadius",
  "captionsEnabled",
  "showNumbers",
  "decorations",
  "centerPhoto",
  "headline",
  "subheadline",
  "mosaicText",
  "faceAwareCropping",
  "faceMargin",
  "pretrimBorders",
  "textOverlays",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

const EMPTY_STYLE = {
  spacing: 40,
  backgroundColor: "#FFFFFF",
  backgroundTexture: "none",
  maintainAspectRatio: true,
  applyShadow: false,
  shadowIntensity: 50,
  borderWidth: 0,
  borderColor: "#FFFFFF",
  cornerRadius: 0,
  captionsEnabled: true,
  showNumbers: false,
  decorations: false,
  centerPhoto: true,
  headline: "",
  subheadline: "",
  mosaicText: "A",
  faceAwareCropping: false,
  faceMargin: 0.08,
  pretrimBorders: false,
  textOverlays: [] as CollageConfig["textOverlays"],
} as const;

function sanitizeStylePresets(value: unknown): StylePreset[] {
  if (!Array.isArray(value)) return [];
  const presets: StylePreset[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== "string" || typeof item.name !== "string") continue;
    if (!isRecord(item.patch)) continue;
    const patch: Partial<CollageConfig> = {};
    for (const key of STYLE_KEYS) {
      if (!(key in item.patch)) continue;
      const candidate = item.patch[key as string];
      const fallback = EMPTY_STYLE[key as keyof typeof EMPTY_STYLE];
      if (key === "textOverlays") {
        if (Array.isArray(candidate)) {
          patch.textOverlays = candidate as CollageConfig["textOverlays"];
        }
      } else if (typeof candidate === typeof fallback) {
        (patch as Record<string, unknown>)[key] = candidate;
      }
    }
    presets.push({
      id: item.id,
      name: item.name.slice(0, 60),
      patch,
    });
    if (presets.length >= MAX_STYLE_PRESETS) break;
  }
  return presets;
}

export function sanitizeTemplatePrefs(raw: unknown): TemplatePrefs {
  if (!isRecord(raw)) return { ...EMPTY_TEMPLATE_PREFS };
  return {
    favorites: toStringArray(raw.favorites),
    recents: toStringArray(raw.recents).slice(0, MAX_RECENTS),
    stylePresets: sanitizeStylePresets(raw.stylePresets),
  };
}

export function readTemplatePrefs(): TemplatePrefs {
  if (typeof window === "undefined") return { ...EMPTY_TEMPLATE_PREFS };
  try {
    const raw = window.localStorage.getItem(TEMPLATE_PREFS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_TEMPLATE_PREFS };
    return sanitizeTemplatePrefs(JSON.parse(raw));
  } catch {
    return { ...EMPTY_TEMPLATE_PREFS };
  }
}

export function writeTemplatePrefs(prefs: TemplatePrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      TEMPLATE_PREFS_STORAGE_KEY,
      JSON.stringify(prefs),
    );
  } catch {
    // Storage may be unavailable (private mode/quota); ignore.
  }
}

export function toggleFavoritePref(
  prefs: TemplatePrefs,
  templateId: string,
): TemplatePrefs {
  const isFavorite = prefs.favorites.includes(templateId);
  return {
    ...prefs,
    favorites: isFavorite
      ? prefs.favorites.filter((id) => id !== templateId)
      : [...prefs.favorites, templateId],
  };
}

export function recordRecentTemplate(
  prefs: TemplatePrefs,
  templateId: string,
): TemplatePrefs {
  const next = [
    templateId,
    ...prefs.recents.filter((id) => id !== templateId),
  ].slice(0, MAX_RECENTS);
  return { ...prefs, recents: next };
}

/** Extract the reusable styling portion of a config (no dimensions/photo ids). */
export function pickStylePatch(config: CollageConfig): Partial<CollageConfig> {
  const patch: Partial<CollageConfig> = {};
  for (const key of STYLE_KEYS) {
    if (key === "textOverlays") {
      patch.textOverlays = config.textOverlays.map((overlay) => ({ ...overlay }));
    } else {
      (patch as Record<string, unknown>)[key] = config[key];
    }
  }
  return patch;
}

export function addStylePresetPref(
  prefs: TemplatePrefs,
  name: string,
  config: CollageConfig,
): { prefs: TemplatePrefs; preset: StylePreset } {
  const preset: StylePreset = {
    id: `style-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim().slice(0, 60) || "My style",
    patch: pickStylePatch(config),
  };
  return {
    preset,
    prefs: {
      ...prefs,
      stylePresets: [preset, ...prefs.stylePresets].slice(0, MAX_STYLE_PRESETS),
    },
  };
}

export function removeStylePresetPref(
  prefs: TemplatePrefs,
  presetId: string,
): TemplatePrefs {
  return {
    ...prefs,
    stylePresets: prefs.stylePresets.filter((preset) => preset.id !== presetId),
  };
}
