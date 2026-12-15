"use client";

import type { CollageConfig, LayoutStyle } from "~/lib/collage/config";
import type { GridInfo } from "~/lib/collage/layouts/grid";
import {
  CenteredIcon,
  GridIcon,
  MasonryIcon,
  ScatteredIcon,
  SpiralIcon,
} from "~/components/icons";
import { GridOptimization } from "./GridOptimization";
import { StepIntro } from "./StepIntro";
import { primaryButtonClass, secondaryButtonClass } from "./step-styles";

const LAYOUT_OPTIONS: ReadonlyArray<{
  style: LayoutStyle;
  label: string;
  description: string;
  Icon: typeof GridIcon;
}> = [
  {
    style: "grid",
    label: "Grid",
    description: "Clean, even rows and columns — great for matching or evenly sized photos.",
    Icon: GridIcon,
  },
  {
    style: "masonry",
    label: "Masonry",
    description: "Balanced columns that adapt to photos of different shapes and sizes.",
    Icon: MasonryIcon,
  },
  {
    style: "scattered",
    label: "Scattered",
    description: "A playful, loosely arranged layout with no overlapping photos.",
    Icon: ScatteredIcon,
  },
  {
    style: "centered",
    label: "Centered",
    description: "One large focal photo in the middle with the rest arranged around it.",
    Icon: CenteredIcon,
  },
  {
    style: "spiral",
    label: "Spiral",
    description: "Photos winding outward from the center in a spiral pattern.",
    Icon: SpiralIcon,
  },
];

interface LayoutStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  imageCount: number;
  gridInfo: GridInfo | null;
  onAddPhotos: () => void;
  onRemovePhotos: (count: number) => void;
  onBack: () => void;
  onNext: () => void;
}

export function LayoutStep({
  config,
  updateConfig,
  imageCount,
  gridInfo,
  onAddPhotos,
  onRemovePhotos,
  onBack,
  onNext,
}: LayoutStepProps) {
  return (
    <div>
      <StepIntro
        number="02"
        title="Choose a layout"
        description="Pick how your photos should be arranged. You can change this at any time."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {LAYOUT_OPTIONS.map(({ style, label, description, Icon }) => {
          const active = config.layoutStyle === style;
          return (
            <button
              key={style}
              type="button"
              aria-pressed={active}
              onClick={() => updateConfig({ layoutStyle: style })}
              className={[
                "flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
                active
                  ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 shadow-sm"
                  : "border-[color:color-mix(in_oklch,var(--theme-text)_15%,transparent)] hover:-translate-y-0.5 hover:border-[color:color-mix(in_oklch,var(--theme-accent)_50%,transparent)] hover:bg-white/5",
              ].join(" ")}
            >
              <span className="flex w-full items-center justify-between">
                <Icon height={40} className="text-[color:var(--theme-text)]" />
                <span
                  className={[
                    "flex h-5 w-5 items-center justify-center rounded-full border text-[10px]",
                    active
                      ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)] text-white"
                      : "border-current/20 opacity-40",
                  ].join(" ")}
                  aria-hidden
                >
                  {active ? "✓" : ""}
                </span>
              </span>
              <span className="font-display text-lg">{label}</span>
              <span className="text-xs leading-relaxed opacity-60">
                {description}
              </span>
            </button>
          );
        })}
      </div>

      {config.layoutStyle === "grid" && imageCount >= 2 && (
        <div className="mt-4">
          <GridOptimization
            gridInfo={gridInfo}
            onAddPhotos={onAddPhotos}
            onRemovePhotos={onRemovePhotos}
          />
        </div>
      )}

      {imageCount < 2 && (
        <p className="mt-4 text-xs text-amber-500 sm:text-sm">
          Add at least 2 photos in step 01 to preview and export a collage.
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-current/10 pt-5">
        <button type="button" onClick={onBack} className={secondaryButtonClass}>
          ← Back
        </button>
        <button type="button" onClick={onNext} className={primaryButtonClass}>
          Continue to customize →
        </button>
      </div>
    </div>
  );
}
