import type { CollageConfig, LayoutStyle } from "./config";

export type TemplateCategory =
  | "classic"
  | "editorial"
  | "creative"
  | "shapes"
  | "social"
  | "events";

export const TEMPLATE_CATEGORIES: ReadonlyArray<{
  id: "all" | TemplateCategory;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "classic", label: "Classic" },
  { id: "editorial", label: "Modern & Editorial" },
  { id: "creative", label: "Creative & Scrapbook" },
  { id: "shapes", label: "Shape-Based" },
  { id: "social", label: "Social Media" },
  { id: "events", label: "Events & Occasions" },
];

export interface TemplateFeatures {
  border?: boolean;
  cornerRadius?: boolean;
  shadow?: boolean;
  backgroundTexture?: boolean;
  captions?: boolean;
  headline?: boolean;
  heroPhoto?: boolean;
  decorations?: boolean;
  film?: boolean;
  polaroid?: boolean;
  numbering?: boolean;
  centerPhoto?: boolean;
  mosaic?: "number" | "letter";
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  legacyLayoutStyle: LayoutStyle;
  /** Aspect ratio (w/h). For flexible layouts it is the reference preview ratio. */
  aspect: number;
  fixedAspect: boolean;
  minPhotos: number;
  maxPhotos: number;
  recommendedPhotos: number;
  features: TemplateFeatures;
  defaultConfig: Partial<CollageConfig>;
}

const BASE_STYLE: Partial<CollageConfig> = {
  shuffleSeed: 0,
  spacing: 40,
  backgroundColor: "#FFFFFF",
  backgroundTexture: "none",
  applyShadow: false,
  shadowIntensity: 50,
  borderWidth: 0,
  borderColor: "#FFFFFF",
  cornerRadius: 0,
  captionsEnabled: false,
  showNumbers: false,
  decorations: false,
  centerPhoto: true,
  heroImageId: null,
  headline: "",
  subheadline: "",
  mosaicText: "A",
};

function style(patch: Partial<CollageConfig>): Partial<CollageConfig> {
  return { ...BASE_STYLE, ...patch };
}

export const TEMPLATES: TemplateDefinition[] = [
  // ─── A. CLASSIC ──────────────────────────────────────────────────────────
  {
    id: "classic-2x2",
    name: "Classic 2×2",
    category: "classic",
    description:
      "Four equally sized photographs in a clean, symmetrical grid. Adjustable spacing and borders.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 2,
    maxPhotos: 4,
    recommendedPhotos: 4,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({ spacing: 30 }),
  },
  {
    id: "masonry",
    name: "Masonry",
    category: "classic",
    description:
      "Balanced columns that adapt to different photo dimensions and shapes.",
    legacyLayoutStyle: "masonry",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 2,
    maxPhotos: 24,
    recommendedPhotos: 7,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({ spacing: 28 }),
  },
  {
    id: "perfect-3x3",
    name: "Perfect 3×3",
    category: "classic",
    description:
      "Nine equally sized photographs in a symmetrical three-by-three composition.",
    legacyLayoutStyle: "grid",
    aspect: 1,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 9,
    recommendedPhotos: 9,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({ spacing: 24 }),
  },
  {
    id: "photo-wall",
    name: "Photo Wall",
    category: "classic",
    description:
      "A dense, symmetrical photo wall that automatically adjusts rows and columns to the number of photos.",
    legacyLayoutStyle: "grid",
    aspect: 1,
    fixedAspect: false,
    minPhotos: 9,
    maxPhotos: 16,
    recommendedPhotos: 12,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({ spacing: 20 }),
  },
  {
    id: "asymmetric-grid",
    name: "Asymmetric Grid",
    category: "classic",
    description:
      "A balanced modern composition combining different rectangular photo sizes.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 8,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({ spacing: 24 }),
  },

  // ─── B. MODERN & EDITORIAL ───────────────────────────────────────────────
  {
    id: "magazine",
    name: "Magazine",
    category: "editorial",
    description:
      "One dominant hero photograph with smaller supporting images, editorial style. Optional title and subtitle.",
    legacyLayoutStyle: "editorial",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 3,
    maxPhotos: 10,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      headline: true,
      heroPhoto: true,
    },
    defaultConfig: style({ spacing: 30 }),
  },
  {
    id: "focus-layout",
    name: "Focus Layout",
    category: "editorial",
    description:
      "A dominant central photograph with supporting photos arranged around it. Choose which photo takes the spotlight.",
    legacyLayoutStyle: "centered",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 7,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      heroPhoto: true,
    },
    defaultConfig: style({ spacing: 26 }),
  },
  {
    id: "film-strip",
    name: "Film Strip",
    category: "editorial",
    description:
      "Photographs arranged in horizontal or vertical film strips with adjustable borders, spacing and frame thickness.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 6,
    features: {
      border: true,
      shadow: true,
      film: true,
      numbering: true,
    },
    defaultConfig: style({
      spacing: 24,
      borderWidth: 30,
      borderColor: "#141414",
      backgroundColor: "#F3F1EA",
      showNumbers: true,
    }),
  },
  {
    id: "overlap",
    name: "Overlap",
    category: "editorial",
    description:
      "Layered photographs with controlled overlapping, subtle rotations, shadows and borders.",
    legacyLayoutStyle: "scattered",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 3,
    maxPhotos: 9,
    recommendedPhotos: 5,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({
      spacing: 16,
      backgroundColor: "#F4F1EA",
      applyShadow: true,
      shadowIntensity: 65,
      borderWidth: 10,
      borderColor: "#FFFFFF",
      cornerRadius: 6,
    }),
  },

  // ─── C. CREATIVE & SCRAPBOOK ─────────────────────────────────────────────
  {
    id: "polaroid",
    name: "Polaroid",
    category: "creative",
    description:
      "Instant-film frames with a larger white bottom border, optional captions, slight rotation and shadows.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 2,
    maxPhotos: 12,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      captions: true,
      polaroid: true,
    },
    defaultConfig: style({
      spacing: 30,
      backgroundColor: "#EEE8DC",
      backgroundTexture: "paper",
      applyShadow: true,
      shadowIntensity: 55,
      borderWidth: 24,
      borderColor: "#FFFFFF",
      cornerRadius: 12,
      captionsEnabled: true,
    }),
  },
  {
    id: "scrapbook",
    name: "Scrapbook",
    category: "creative",
    description:
      "A freeform scrapbook page with varied photo sizes, paper texture, tape, stickers and individual captions.",
    legacyLayoutStyle: "scrapbook",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 2,
    maxPhotos: 16,
    recommendedPhotos: 7,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      captions: true,
      decorations: true,
    },
    defaultConfig: style({
      spacing: 26,
      backgroundColor: "#F5EEDD",
      backgroundTexture: "paper",
      applyShadow: true,
      shadowIntensity: 50,
      borderWidth: 8,
      borderColor: "#FFFFFF",
      cornerRadius: 8,
      captionsEnabled: true,
      decorations: true,
    }),
  },
  {
    id: "memory-wall",
    name: "Memory Wall",
    category: "creative",
    description:
      "Scattered photographs with slight rotations for a natural, informal memory wall. Add shadows and a coloured background.",
    legacyLayoutStyle: "scattered",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 16,
    recommendedPhotos: 8,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      captions: true,
    },
    defaultConfig: style({
      spacing: 22,
      backgroundColor: "#F7F3EC",
      applyShadow: true,
      shadowIntensity: 50,
      borderWidth: 8,
      borderColor: "#FFFFFF",
      cornerRadius: 6,
    }),
  },
  {
    id: "film-contact-sheet",
    name: "Film Contact Sheet",
    category: "creative",
    description:
      "Analog film-style frames in a consistent grid with optional frame borders and numbering.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 3,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 16,
    recommendedPhotos: 8,
    features: {
      border: true,
      shadow: true,
      film: true,
      numbering: true,
    },
    defaultConfig: style({
      spacing: 20,
      backgroundColor: "#1E1E1E",
      borderWidth: 22,
      borderColor: "#0C0C0C",
      showNumbers: true,
      applyShadow: false,
    }),
  },

  // ─── D. SHAPE-BASED ──────────────────────────────────────────────────────
  {
    id: "heart",
    name: "Heart",
    category: "shapes",
    description:
      "Photographs arranged within a heart silhouette, with the background visible around the shape.",
    legacyLayoutStyle: "heart",
    aspect: 1,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 20,
    recommendedPhotos: 10,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
    },
    defaultConfig: style({
      spacing: 16,
      backgroundColor: "#FFF4F6",
      cornerRadius: 8,
    }),
  },
  {
    id: "circle",
    name: "Circle",
    category: "shapes",
    description:
      "Photographs arranged in a circular composition with an optional central photograph.",
    legacyLayoutStyle: "centered",
    aspect: 1,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 16,
    recommendedPhotos: 8,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      centerPhoto: true,
    },
    defaultConfig: style({
      spacing: 16,
      backgroundColor: "#F4F7FF",
      cornerRadius: 10,
      centerPhoto: true,
    }),
  },
  {
    id: "number-mosaic",
    name: "Number Mosaic",
    category: "shapes",
    description:
      "Photographs arranged to form a chosen number — perfect for birthdays, anniversaries and celebrations.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 5,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 35,
    recommendedPhotos: 15,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      mosaic: "number",
    },
    defaultConfig: style({
      spacing: 12,
      backgroundColor: "#FFFFFF",
      mosaicText: "5",
    }),
  },
  {
    id: "letter-mosaic",
    name: "Letter Mosaic",
    category: "shapes",
    description:
      "Photographs arranged to form a chosen letter or initial, ideal for personalised gifts.",
    legacyLayoutStyle: "grid",
    aspect: 4 / 5,
    fixedAspect: false,
    minPhotos: 4,
    maxPhotos: 35,
    recommendedPhotos: 18,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      mosaic: "letter",
    },
    defaultConfig: style({
      spacing: 12,
      backgroundColor: "#FFFFFF",
      mosaicText: "A",
    }),
  },

  // ─── E. SOCIAL MEDIA ─────────────────────────────────────────────────────
  {
    id: "instagram-post",
    name: "Instagram Post",
    category: "social",
    description:
      "Square 1:1 canvas composed for social media feed posts. 1080 × 1080 px.",
    legacyLayoutStyle: "grid",
    aspect: 1,
    fixedAspect: true,
    minPhotos: 2,
    maxPhotos: 9,
    recommendedPhotos: 4,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      headline: true,
    },
    defaultConfig: style({
      dimensionMode: "px",
      widthPx: 1080,
      heightPx: 1080,
      dpi: 96,
      spacing: 20,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "instagram-story",
    name: "Instagram Story",
    category: "social",
    description:
      "Vertical 9:16 story composition optimized for mobile viewing with safe margins and optional text. 1080 × 1920 px.",
    legacyLayoutStyle: "masonry",
    aspect: 9 / 16,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 10,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      headline: true,
    },
    defaultConfig: style({
      dimensionMode: "px",
      widthPx: 1080,
      heightPx: 1920,
      dpi: 96,
      spacing: 25,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "pinterest-collage",
    name: "Pinterest Collage",
    category: "social",
    description:
      "Vertical 2:3 collage for Pinterest with room for an optional title and text. 1000 × 1500 px.",
    legacyLayoutStyle: "masonry",
    aspect: 2 / 3,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      headline: true,
    },
    defaultConfig: style({
      dimensionMode: "px",
      widthPx: 1000,
      heightPx: 1500,
      dpi: 96,
      spacing: 22,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "landscape-banner",
    name: "Landscape Banner",
    category: "social",
    description:
      "Wide 3:1 horizontal banner suitable for social media covers and headers. 1920 × 640 px.",
    legacyLayoutStyle: "grid",
    aspect: 3,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 6,
    recommendedPhotos: 4,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      headline: true,
    },
    defaultConfig: style({
      dimensionMode: "px",
      widthPx: 1920,
      heightPx: 640,
      dpi: 96,
      spacing: 18,
      outputFormat: "jpeg",
    }),
  },

  // ─── F. EVENTS & OCCASIONS ───────────────────────────────────────────────
  {
    id: "birthday-memories",
    name: "Birthday Memories",
    category: "events",
    description:
      "Festive colours, playful decorations and optional birthday title and date. 150 × 100 mm, 300 DPI.",
    legacyLayoutStyle: "scrapbook",
    aspect: 1.5,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 7,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      headline: true,
      captions: true,
      decorations: true,
    },
    defaultConfig: style({
      dimensionMode: "mm",
      widthMm: 150,
      heightMm: 100,
      dpi: 300,
      spacing: 28,
      backgroundColor: "#FFF4D6",
      backgroundTexture: "dots",
      applyShadow: true,
      shadowIntensity: 55,
      borderWidth: 8,
      borderColor: "#FFFFFF",
      cornerRadius: 10,
      captionsEnabled: true,
      decorations: true,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "wedding-memories",
    name: "Wedding Memories",
    category: "events",
    description:
      "Elegant, minimal editorial composition with a soft ivory background and optional names and wedding date. 200 × 300 mm, 300 DPI.",
    legacyLayoutStyle: "editorial",
    aspect: 2 / 3,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 10,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      headline: true,
      heroPhoto: true,
    },
    defaultConfig: style({
      dimensionMode: "mm",
      widthMm: 200,
      heightMm: 300,
      dpi: 300,
      spacing: 30,
      backgroundColor: "#FAF6F1",
      backgroundTexture: "paper",
      borderWidth: 6,
      borderColor: "#FFFFFF",
      cornerRadius: 4,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "travel-memories",
    name: "Travel Memories",
    category: "events",
    description:
      "Travel-inspired composition with a large main photograph, supporting images and optional location and date. 300 × 200 mm, 300 DPI.",
    legacyLayoutStyle: "editorial",
    aspect: 1.5,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      headline: true,
      heroPhoto: true,
    },
    defaultConfig: style({
      dimensionMode: "mm",
      widthMm: 300,
      heightMm: 200,
      dpi: 300,
      spacing: 26,
      backgroundColor: "#F2F8FC",
      applyShadow: true,
      shadowIntensity: 45,
      borderWidth: 8,
      borderColor: "#FFFFFF",
      cornerRadius: 8,
      outputFormat: "jpeg",
    }),
  },
  {
    id: "family-memories",
    name: "Family Memories",
    category: "events",
    description:
      "Warm, personal polaroid-style composition with optional title and individual captions. 150 × 100 mm, 300 DPI.",
    legacyLayoutStyle: "scrapbook",
    aspect: 1.5,
    fixedAspect: true,
    minPhotos: 3,
    maxPhotos: 12,
    recommendedPhotos: 6,
    features: {
      border: true,
      cornerRadius: true,
      shadow: true,
      backgroundTexture: true,
      headline: true,
      captions: true,
      polaroid: true,
    },
    defaultConfig: style({
      dimensionMode: "mm",
      widthMm: 150,
      heightMm: 100,
      dpi: 300,
      spacing: 28,
      backgroundColor: "#FFF8EE",
      backgroundTexture: "paper",
      applyShadow: true,
      shadowIntensity: 50,
      borderWidth: 22,
      borderColor: "#FFFFFF",
      cornerRadius: 10,
      captionsEnabled: true,
      outputFormat: "jpeg",
    }),
  },
];

const TEMPLATE_MAP = new Map(TEMPLATES.map((template) => [template.id, template]));

export function getTemplate(id: string | undefined | null): TemplateDefinition {
  return (
    (id ? TEMPLATE_MAP.get(id) : undefined) ??
    TEMPLATE_MAP.get("masonry")!
  );
}

export function findTemplate(id: string | undefined | null): TemplateDefinition | null {
  return id ? (TEMPLATE_MAP.get(id) ?? null) : null;
}

export function applyTemplatePatch(
  template: TemplateDefinition,
): Partial<CollageConfig> {
  return {
    ...template.defaultConfig,
    templateId: template.id,
    layoutStyle: template.legacyLayoutStyle,
  };
}

export function filterTemplates(
  category: "all" | TemplateCategory,
  search: string,
): TemplateDefinition[] {
  const query = search.trim().toLowerCase();
  return TEMPLATES.filter((template) => {
    if (category !== "all" && template.category !== category) return false;
    if (!query) return true;
    return (
      template.name.toLowerCase().includes(query) ||
      template.description.toLowerCase().includes(query) ||
      template.category.toLowerCase().includes(query)
    );
  });
}

export interface TemplateSuggestion {
  role: string;
  template: TemplateDefinition;
  reason: string;
}

export function getTemplateSuggestions(
  photoCount: number,
  aspect: number,
): TemplateSuggestion[] {
  const used = new Set<string>();
  const pick = (ids: string[]): TemplateDefinition => {
    for (const id of ids) {
      if (used.has(id)) continue;
      const template = TEMPLATE_MAP.get(id);
      if (
        template &&
        photoCount >= template.minPhotos &&
        photoCount <= template.maxPhotos
      ) {
        used.add(id);
        return template;
      }
    }
    // Fallback to any unused template that supports the count.
    const compatible = TEMPLATES.find(
      (t) =>
        !used.has(t.id) &&
        photoCount >= t.minPhotos &&
        photoCount <= t.maxPhotos,
    );
    if (compatible) {
      used.add(compatible.id);
      return compatible;
    }
    const unused = TEMPLATES.find((t) => !used.has(t.id));
    const fallback = unused ?? getTemplate("masonry");
    used.add(fallback.id);
    return fallback;
  };

  const balanced = pick(
    photoCount <= 4
      ? ["classic-2x2"]
      : photoCount === 9
        ? ["perfect-3x3"]
        : ["photo-wall", "masonry"],
  );
  const creative = pick(
    aspect < 0.85
      ? ["magazine", "instagram-story", "pinterest-collage", "scrapbook"]
      : photoCount <= 6
        ? ["polaroid", "scrapbook", "magazine"]
        : ["magazine", "scrapbook", "overlap", "polaroid"],
  );
  const dynamic = pick(
    photoCount <= 8
      ? ["asymmetric-grid", "overlap", "focus-layout", "film-strip"]
      : ["memory-wall", "masonry", "film-strip", "focus-layout"],
  );
  const memories = pick(
    photoCount <= 8
      ? ["scrapbook", "polaroid", "family-memories", "travel-memories"]
      : [
          "travel-memories",
          "family-memories",
          "scrapbook",
          "film-contact-sheet",
          "memory-wall",
        ],
  );

  return [
    { role: "Balanced", template: balanced, reason: "Clean and dependable" },
    { role: "Creative", template: creative, reason: "A little more personality" },
    { role: "Dynamic", template: dynamic, reason: "Playful and modern" },
    { role: "Memories", template: memories, reason: "Warm and personal" },
  ];
}

export function getAlternativeTemplate(
  current: TemplateDefinition,
  photoCount: number,
): TemplateDefinition | null {
  if (photoCount >= current.minPhotos && photoCount <= current.maxPhotos) {
    return null;
  }
  const candidates = TEMPLATES.filter(
    (t) =>
      t.id !== current.id &&
      photoCount >= t.minPhotos &&
      photoCount <= t.maxPhotos &&
      t.category === current.category,
  );
  if (candidates.length > 0) return candidates[0]!;
  return getTemplate("masonry");
}
