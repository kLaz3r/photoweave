"use client";

import { useEffect, useState } from "react";
import type { BackgroundTexture, CollageConfig } from "~/lib/collage/config";
import { isValidHexColor } from "~/lib/collage/color-utils";
import { getTemplate } from "~/lib/collage/templates";
import { useTemplatePrefs } from "~/hooks/useTemplatePrefs";
import { TextOverlayEditor } from "./TextOverlayEditor";
import { StepIntro } from "./StepIntro";
import {
  inputClass,
  panelClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
} from "./step-styles";

const TEXTURE_OPTIONS: Array<{ value: BackgroundTexture; label: string }> = [
  { value: "none", label: "None" },
  { value: "paper", label: "Paper" },
  { value: "dots", label: "Dots" },
  { value: "grid", label: "Grid" },
];

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

interface CustomizeStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  imageOptions: Array<{ id: string; name: string }>;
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
  imageOptions,
  onFaceDetectorLoading,
  onFaceDetectorReady,
  onFaceDetectorError,
  onEnsureFaceDetector,
  onBack,
  onNext,
}: CustomizeStepProps) {
  const [bgDraft, setBgDraft] = useState(config.backgroundColor);
  const [styleName, setStyleName] = useState("");
  const { prefs, addStylePreset, removeStylePreset } = useTemplatePrefs();

  useEffect(() => {
    setBgDraft(config.backgroundColor);
  }, [config.backgroundColor]);

  const template = getTemplate(config.templateId);
  const features = template.features;
  const hasFeature = (...flags: unknown[]) =>
    flags.some((flag) => Boolean(flag));
  const showTemplateOptions = hasFeature(
    features.headline,
    features.heroPhoto,
    features.mosaic,
    features.captions,
  );
  const showFrameOptions = hasFeature(
    features.border,
    features.cornerRadius,
    features.shadow,
    features.decorations,
    features.numbering,
    features.centerPhoto,
  );

  return (
    <div>
      <StepIntro
        number="03"
        title="Customize"
        description={`Fine-tune ${template.name} — spacing, background, borders, shadows, captions, cropping and more.`}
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
            {features.backgroundTexture && (
              <div className="mt-3">
                <label
                  htmlFor="background-texture-select"
                  className="mb-1 block text-xs opacity-70"
                >
                  Background texture
                </label>
                <select
                  id="background-texture-select"
                  value={config.backgroundTexture}
                  onChange={(e) =>
                    updateConfig({
                      backgroundTexture: e.target.value as BackgroundTexture,
                    })
                  }
                  className={selectClass}
                >
                  {TEXTURE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <p className="mt-1 text-xs opacity-50">
              Use #RRGGBB or #RRGGBBAA (alpha) for transparent backgrounds.
            </p>
          </div>
        </div>

        {/* Template-specific controls */}
        {showTemplateOptions && (
          <div className={`${panelClass} space-y-3`}>
            <h3 className="text-sm font-medium opacity-85">
              {template.name} options
            </h3>

            {features.headline && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="template-headline"
                    className="mb-1 block text-xs opacity-70"
                  >
                    Title
                  </label>
                  <input
                    id="template-headline"
                    type="text"
                    value={config.headline}
                    placeholder="Add a title..."
                    onChange={(e) =>
                      updateConfig({ headline: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="template-subheadline"
                    className="mb-1 block text-xs opacity-70"
                  >
                    Subtitle / date / location
                  </label>
                  <input
                    id="template-subheadline"
                    type="text"
                    value={config.subheadline}
                    placeholder="Optional subtitle..."
                    onChange={(e) =>
                      updateConfig({ subheadline: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {features.heroPhoto && (
              <div>
                <label
                  htmlFor="template-main-photo"
                  className="mb-1 block text-xs opacity-70"
                >
                  Main photograph
                </label>
                <select
                  id="template-main-photo"
                  value={config.heroImageId ?? ""}
                  onChange={(e) =>
                    updateConfig({ heroImageId: e.target.value || null })
                  }
                  className={selectClass}
                >
                  <option value="">Default (first photo)</option>
                  {imageOptions.map((image, index) => (
                    <option key={image.id} value={image.id}>
                      Photo {index + 1}: {image.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs opacity-50">
                  You can also select a photo in the preview and choose
                  &ldquo;Set as main&rdquo;.
                </p>
              </div>
            )}

            {features.mosaic && (
              <div className="max-w-48">
                <label
                  htmlFor="template-mosaic-text"
                  className="mb-1 block text-xs opacity-70"
                >
                  {features.mosaic === "number" ? "Number" : "Letter"}
                </label>
                <select
                  id="template-mosaic-text"
                  value={
                    features.mosaic === "number"
                      ? /^[0-9]$/.test(config.mosaicText)
                        ? config.mosaicText
                        : "5"
                      : /^[A-Za-z]$/.test(config.mosaicText)
                        ? config.mosaicText.toUpperCase()
                        : "A"
                  }
                  onChange={(e) =>
                    updateConfig({ mosaicText: e.target.value })
                  }
                  className={selectClass}
                >
                  {(features.mosaic === "number"
                    ? "0123456789".split("")
                    : ALPHABET
                  ).map((char) => (
                    <option key={char} value={char}>
                      {char}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {features.captions && (
              <div>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={config.captionsEnabled}
                    onChange={(e) =>
                      updateConfig({ captionsEnabled: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
                  />
                  <span>
                    Show captions
                    <span className="block text-xs opacity-50">
                      Select a photo in the preview to type its caption.
                    </span>
                  </span>
                </label>
              </div>
            )}
          </div>
        )}

        {/* Frame, corners, shadow and decorative options */}
        {showFrameOptions && (
            <div className={`${panelClass} space-y-4`}>
              <h3 className="text-sm font-medium opacity-85">
                Frame &amp; styling
              </h3>

              {features.border && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label htmlFor="border-width-slider" className="opacity-70">
                        {features.polaroid ? "Frame thickness" : "Border thickness"}
                      </label>
                      <span className="opacity-50">{config.borderWidth}</span>
                    </div>
                    <input
                      id="border-width-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={config.borderWidth}
                      onChange={(e) =>
                        updateConfig({ borderWidth: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="border-color-input"
                      className="mb-1 block text-xs opacity-70"
                    >
                      Border colour
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="border-color-input"
                        type="color"
                        value={
                          isValidHexColor(config.borderColor)
                            ? config.borderColor.slice(0, 7)
                            : "#ffffff"
                        }
                        onChange={(e) =>
                          updateConfig({ borderColor: e.target.value })
                        }
                        className="h-9 w-12 cursor-pointer rounded-lg border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]"
                      />
                      <span className="font-mono text-xs opacity-60">
                        {isValidHexColor(config.borderColor)
                          ? config.borderColor.slice(0, 7)
                          : "#ffffff"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {features.cornerRadius && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="corner-radius-slider" className="opacity-70">
                      Corner radius
                    </label>
                    <span className="opacity-50">{config.cornerRadius}</span>
                  </div>
                  <input
                    id="corner-radius-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={config.cornerRadius}
                    onChange={(e) =>
                      updateConfig({ cornerRadius: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              )}

              {features.shadow && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="shadow-intensity-slider" className="opacity-70">
                      Shadow intensity
                    </label>
                    <span className="opacity-50">{config.shadowIntensity}</span>
                  </div>
                  <input
                    id="shadow-intensity-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={config.shadowIntensity}
                    onChange={(e) =>
                      updateConfig({ shadowIntensity: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {features.decorations && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.decorations}
                      onChange={(e) =>
                        updateConfig({ decorations: e.target.checked })
                      }
                      className="h-4 w-4 accent-[color:var(--theme-accent)]"
                    />
                    Tape &amp; stickers
                  </label>
                )}
                {features.numbering && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.showNumbers}
                      onChange={(e) =>
                        updateConfig({ showNumbers: e.target.checked })
                      }
                      className="h-4 w-4 accent-[color:var(--theme-accent)]"
                    />
                    Frame numbers
                  </label>
                )}
                {features.centerPhoto && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.centerPhoto}
                      onChange={(e) =>
                        updateConfig({ centerPhoto: e.target.checked })
                      }
                      className="h-4 w-4 accent-[color:var(--theme-accent)]"
                    />
                    Central photograph
                  </label>
                )}
              </div>
            </div>
          )}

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

        {/* Saved style presets (stored locally in this browser) */}
        <div className={panelClass}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm opacity-80">My style presets</span>
            <span className="text-xs opacity-50">
              {prefs.stylePresets.length}
            </span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label="Style preset name"
              value={styleName}
              maxLength={60}
              placeholder="Preset name (e.g. Warm scrapbook)"
              onChange={(e) => setStyleName(e.target.value)}
              className={`${inputClass} flex-1 text-sm`}
            />
            <button
              type="button"
              onClick={() => {
                addStylePreset(styleName, config);
                setStyleName("");
              }}
              className={`${secondaryButtonClass} text-sm`}
            >
              Save current style
            </button>
          </div>
          <p className="mt-1 text-xs opacity-50">
            Saves spacing, colors, borders, overlays and other styling on this
            device — not photo sizes or export settings.
          </p>
          {prefs.stylePresets.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {prefs.stylePresets.map((preset) => (
                <li
                  key={preset.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-sm"
                >
                  <span className="truncate">{preset.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateConfig(preset.patch)}
                      className="rounded-full border border-current/20 px-2.5 py-1 text-xs transition hover:bg-white/5"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove style preset ${preset.name}`}
                      onClick={() => removeStylePreset(preset.id)}
                      className="rounded-full border border-red-500/30 px-2.5 py-1 text-xs text-red-400 transition hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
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
