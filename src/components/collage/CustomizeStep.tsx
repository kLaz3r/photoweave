"use client";

import { useEffect, useState } from "react";
import type { CollageConfig } from "~/lib/collage/config";
import { isValidHexColor } from "~/lib/collage/color-utils";
import { TextOverlayEditor } from "./TextOverlayEditor";
import { StepIntro } from "./StepIntro";
import {
  inputClass,
  panelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./step-styles";

interface CustomizeStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  onFaceDetectorLoading: boolean;
  onFaceDetectorReady: boolean;
  onFaceDetectorError: string | null;
  onEnsureFaceDetector: () => void;
  onBack: () => void;
  onNext: () => void;
}

export function CustomizeStep({
  config,
  updateConfig,
  onFaceDetectorLoading,
  onFaceDetectorReady,
  onFaceDetectorError,
  onEnsureFaceDetector,
  onBack,
  onNext,
}: CustomizeStepProps) {
  const [bgDraft, setBgDraft] = useState(config.backgroundColor);

  useEffect(() => {
    setBgDraft(config.backgroundColor);
  }, [config.backgroundColor]);

  return (
    <div>
      <StepIntro
        number="03"
        title="Customize"
        description="Adjust spacing, background, borders, shadows, text and cropping."
      />

      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Spacing */}
          <div className={panelClass}>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="spacing-slider" className="text-sm opacity-80">
                Spacing
              </label>
              <span className="text-xs opacity-60">{config.spacing}</span>
            </div>
            <input
              id="spacing-slider"
              type="range"
              min={0}
              max={100}
              value={config.spacing}
              onChange={(e) =>
                updateConfig({ spacing: Number(e.target.value) })
              }
              className="w-full"
            />
            <p className="mt-1 text-xs opacity-50">
              Space between photos and around the edges.
            </p>
          </div>

          {/* Background color */}
          <div className={panelClass}>
            <label
              htmlFor="background-color-text"
              className="mb-2 block text-sm opacity-80"
            >
              Background
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Background color"
                value={
                  isValidHexColor(config.backgroundColor)
                    ? config.backgroundColor.slice(0, 7)
                    : "#ffffff"
                }
                onChange={(e) => {
                  const alpha =
                    config.backgroundColor.length === 9
                      ? config.backgroundColor.slice(7)
                      : "ff";
                  updateConfig({ backgroundColor: e.target.value + alpha });
                }}
                className="h-10 w-14 cursor-pointer rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]"
              />
              <input
                id="background-color-text"
                type="text"
                aria-label="Background color hex value"
                value={bgDraft}
                onChange={(e) => {
                  const next = e.target.value;
                  setBgDraft(next);
                  if (isValidHexColor(next)) {
                    updateConfig({ backgroundColor: next });
                  }
                }}
                onBlur={() => {
                  if (!isValidHexColor(bgDraft)) {
                    setBgDraft(config.backgroundColor);
                  }
                }}
                className={`${inputClass} flex-1 font-mono text-sm`}
              />
            </div>
            <p className="mt-1 text-xs opacity-50">
              Use #RRGGBB or #RRGGBBAA (alpha) for transparent backgrounds.
            </p>
          </div>
        </div>

        {/* Toggles */}
        <div className={`${panelClass} space-y-3`}>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.maintainAspectRatio}
              onChange={(e) =>
                updateConfig({ maintainAspectRatio: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            <span>
              Maintain Aspect Ratio
              <span className="block text-xs opacity-50">
                Crop photos to fill their frames instead of stretching them.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.applyShadow}
              onChange={(e) =>
                updateConfig({ applyShadow: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            <span>
              Apply Shadow
              <span className="block text-xs opacity-50">
                Add a soft drop shadow behind each photo.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.pretrimBorders}
              onChange={(e) =>
                updateConfig({ pretrimBorders: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            <span>
              Pre-trim Borders
              <span className="block text-xs opacity-50">
                Remove solid borders or letterboxing from photos before layout.
              </span>
            </span>
          </label>
        </div>

        {/* Face-aware cropping */}
        <div className={`${panelClass} space-y-3`}>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.faceAwareCropping}
              onChange={(e) => {
                const next = e.target.checked;
                if (next && !onFaceDetectorReady && !onFaceDetectorLoading) {
                  onEnsureFaceDetector();
                }
                updateConfig({ faceAwareCropping: next });
              }}
              disabled={onFaceDetectorLoading}
              className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            <span>
              Face-Aware Cropping
              <span className="block text-xs opacity-50">
                Center detected faces when fitting photos into their frames.
              </span>
            </span>
          </label>

          {config.faceAwareCropping && (
            <>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="face-margin-slider" className="text-xs opacity-70">
                    Face Margin
                  </label>
                  <span className="text-xs opacity-50">
                    {config.faceMargin}
                  </span>
                </div>
                <input
                  id="face-margin-slider"
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.01}
                  value={config.faceMargin}
                  onChange={(e) =>
                    updateConfig({ faceMargin: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
              {onFaceDetectorLoading && (
                <p className="text-xs text-[color:var(--theme-accent)]">
                  Loading face detector…
                </p>
              )}
              {onFaceDetectorError && (
                <p className="text-xs text-red-400">
                  Face detector error: {onFaceDetectorError}
                </p>
              )}

              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={config.debugFaces}
                  onChange={(e) =>
                    updateConfig({ debugFaces: e.target.checked })
                  }
                  className="h-4 w-4 accent-[color:var(--theme-accent)]"
                />
                Debug Faces
              </label>
            </>
          )}
        </div>

        {/* Text Overlays */}
        <div className={panelClass}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm opacity-80">Text Overlays</span>
            <span className="text-xs opacity-50">
              {config.textOverlays.length}
            </span>
          </div>
          <TextOverlayEditor
            overlays={config.textOverlays}
            onChange={(next) => updateConfig({ textOverlays: next })}
          />
        </div>
      </form>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-current/10 pt-5">
        <button type="button" onClick={onBack} className={secondaryButtonClass}>
          ← Back
        </button>
        <button type="button" onClick={onNext} className={primaryButtonClass}>
          Continue to export →
        </button>
      </div>
    </div>
  );
}
