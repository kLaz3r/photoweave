"use client";

import type { CollageConfig } from "~/lib/collage/config";
import {
  effectiveDimensions,
  isExportSizeTooLarge,
} from "~/lib/collage/dimensions";
import { ExportButton } from "./ExportButton";
import { NumberInput } from "./NumberInput";
import { StepIntro } from "./StepIntro";
import { DPI_OPTIONS, DIGITAL_PRESETS, FORMAT_OPTIONS, PRINT_PRESETS } from "./presets";
import {
  panelClass,
  secondaryButtonClass,
  selectClass,
} from "./step-styles";

interface ExportStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  imageCount: number;
  isGenerating: boolean;
  onExport: () => void;
  onBack: () => void;
}

export function ExportStep({
  config,
  updateConfig,
  imageCount,
  isGenerating,
  onExport,
  onBack,
}: ExportStepProps) {
  const { w: canvasW, h: canvasH } = effectiveDimensions(config);
  const exportTooLarge = isExportSizeTooLarge(config);

  const selectedPreset =
    config.dimensionMode === "mm"
      ? (PRINT_PRESETS.find(
          (p) => p.widthMm === config.widthMm && p.heightMm === config.heightMm,
        )?.label ?? "")
      : (DIGITAL_PRESETS.find(
          (p) => p === `${config.widthPx}x${config.heightPx}`,
        ) ?? "");

  return (
    <div>
      <StepIntro
        number="04"
        title="Export"
        description="Choose image quality, resolution, dimensions and format, then download your collage."
      />

      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        {/* Dimension mode */}
        <div className={panelClass}>
          <label className="mb-2 block text-sm opacity-80">
            Dimension Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["px", "mm"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode === "mm") {
                    updateConfig({
                      dimensionMode: "mm",
                      widthMm: 400,
                      heightMm: 300,
                      dpi: 300,
                    });
                  } else {
                    updateConfig({
                      dimensionMode: "px",
                      widthPx: 1920,
                      heightPx: 1080,
                      dpi: 96,
                    });
                  }
                }}
                className={[
                  "rounded-xl border px-4 py-3 text-center text-sm font-medium transition-colors",
                  config.dimensionMode === mode
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] hover:bg-white/5",
                ].join(" ")}
              >
                {mode === "px" ? "Pixels (Digital)" : "Millimeters (Print)"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs opacity-50">
            Canvas: {canvasW} × {canvasH} px{" "}
            {config.dimensionMode === "mm"
              ? `(${config.widthMm.toFixed(1)} × ${config.heightMm.toFixed(1)} mm)`
              : ""}
          </p>
          {exportTooLarge && (
            <p className="mt-1 text-xs text-amber-500">
              This canvas exceeds 60 MP and may be too large to export in a
              browser. Lower the DPI or choose a smaller size.
            </p>
          )}
        </div>

        {/* Size presets */}
        <div className={panelClass}>
          <label
            htmlFor="size-preset-select"
            className="mb-2 block text-sm opacity-80"
          >
            Size Presets
          </label>
          <div className="relative">
            <select
              id="size-preset-select"
              className={selectClass}
              value={selectedPreset}
              onChange={(e) => {
                if (config.dimensionMode === "mm") {
                  const preset = PRINT_PRESETS.find(
                    (p) => p.label === e.target.value,
                  );
                  if (preset) {
                    updateConfig({
                      widthMm: preset.widthMm,
                      heightMm: preset.heightMm,
                    });
                  }
                } else {
                  const parts = e.target.value.split("x");
                  if (parts.length !== 2) return;
                  const v1 = parseFloat(parts[0]!);
                  const v2 = parseFloat(parts[1]!);
                  if (Number.isNaN(v1) || Number.isNaN(v2)) return;
                  updateConfig({
                    widthPx: Math.round(v1),
                    heightPx: Math.round(v2),
                  });
                }
              }}
            >
              {selectedPreset === "" && (
                <option value="">Custom size</option>
              )}
              {(config.dimensionMode === "mm"
                ? PRINT_PRESETS
                : DIGITAL_PRESETS
              ).map((p) => (
                <option
                  key={typeof p === "string" ? p : p.label}
                  value={typeof p === "string" ? p : p.label}
                >
                  {typeof p === "string" ? p : p.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm opacity-60">
              ▾
            </span>
          </div>
        </div>

        {/* Custom dimensions */}
        <div className={`${panelClass} grid grid-cols-[1fr_auto_1fr] items-end gap-2`}>
          <NumberInput
            label="Width"
            value={
              config.dimensionMode === "mm" ? config.widthMm : config.widthPx
            }
            min={config.dimensionMode === "mm" ? 50 : 320}
            max={config.dimensionMode === "mm" ? 1219.2 : 20000}
            step={config.dimensionMode === "mm" ? 0.1 : 1}
            unit={config.dimensionMode === "mm" ? "mm" : "px"}
            onChange={(v) =>
              updateConfig(
                config.dimensionMode === "mm"
                  ? { widthMm: v }
                  : { widthPx: v },
              )
            }
          />
          <button
            type="button"
            aria-label="Swap width and height"
            title="Swap orientation"
            className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] transition hover:bg-white/5"
            onClick={() => {
              if (config.dimensionMode === "mm") {
                updateConfig({
                  widthMm: config.heightMm,
                  heightMm: config.widthMm,
                });
              } else {
                updateConfig({
                  widthPx: config.heightPx,
                  heightPx: config.widthPx,
                });
              }
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <polyline points="17 1 21 5 17 9" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <polyline points="7 23 3 19 7 15" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
          </button>
          <NumberInput
            label="Height"
            value={
              config.dimensionMode === "mm" ? config.heightMm : config.heightPx
            }
            min={config.dimensionMode === "mm" ? 50 : 320}
            max={config.dimensionMode === "mm" ? 1219.2 : 20000}
            step={config.dimensionMode === "mm" ? 0.1 : 1}
            unit={config.dimensionMode === "mm" ? "mm" : "px"}
            onChange={(v) =>
              updateConfig(
                config.dimensionMode === "mm"
                  ? { heightMm: v }
                  : { heightPx: v },
              )
            }
          />
        </div>

        {/* DPI (print only) */}
        {config.dimensionMode === "mm" && (
          <div className={panelClass}>
            <label
              htmlFor="dpi-select"
              className="mb-2 block text-sm opacity-80"
            >
              Resolution
            </label>
            <div className="relative">
              <select
                id="dpi-select"
                className={selectClass}
                value={config.dpi}
                onChange={(e) => updateConfig({ dpi: Number(e.target.value) })}
              >
                {DPI_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm opacity-60">
                ▾
              </span>
            </div>
          </div>
        )}

        {/* Output format */}
        <div className={panelClass}>
          <span className="mb-2 block text-sm opacity-80">Output Format</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FORMAT_OPTIONS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => updateConfig({ outputFormat: f.value })}
                aria-pressed={config.outputFormat === f.value}
                className={[
                  "rounded-xl border px-4 py-3 text-left transition-colors",
                  config.outputFormat === f.value
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] hover:bg-white/5",
                ].join(" ")}
              >
                <span className="block text-sm font-medium">{f.label}</span>
                <span className="mt-0.5 block text-xs opacity-60">
                  {f.description}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Export action */}
        <div
          className={`${panelClass} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}
        >
          <div>
            <p className="text-sm opacity-80">
              {imageCount} {imageCount === 1 ? "photo" : "photos"} · {canvasW} ×{" "}
              {canvasH} px · {config.outputFormat.toUpperCase()}
            </p>
            {imageCount < 2 && (
              <p className="mt-1 text-xs text-amber-500">
                Add at least 2 photos in step 01 to export.
              </p>
            )}
          </div>
          <ExportButton
            imageCount={imageCount}
            isGenerating={isGenerating}
            outputFormat={config.outputFormat}
            onExport={onExport}
          />
        </div>
      </form>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-current/10 pt-5">
        <button type="button" onClick={onBack} className={secondaryButtonClass}>
          ← Back
        </button>
        <p className="text-xs opacity-50">
          Full resolution is rendered locally before download.
        </p>
      </div>
    </div>
  );
}
