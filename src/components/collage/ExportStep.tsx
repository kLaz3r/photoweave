"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import type { CollageConfig, ExportResult } from "~/lib/collage/config";
import {
  effectiveDimensions,
  isExportSizeTooLarge,
} from "~/lib/collage/dimensions";
import {
  EXPORT_PRESETS,
  estimateExportFileSize,
  extensionForFormat,
  formatFileSize,
  matchExportPreset,
  sanitizeExportFilename,
} from "~/lib/collage/export-options";
import { ExportButton } from "./ExportButton";
import { NumberInput } from "./NumberInput";
import { StepIntro } from "./StepIntro";
import {
  DPI_OPTIONS,
  DIGITAL_PRESETS,
  FORMAT_OPTIONS,
  PRINT_PRESETS,
} from "./presets";
import {
  inputClass,
  panelClass,
  secondaryButtonClass,
  selectClass,
} from "./step-styles";

interface ExportStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  imageCount: number;
  isGenerating: boolean;
  progress: number;
  lastExport: ExportResult | null;
  onExport: () => void;
  onCancelExport: () => void;
  onBack: () => void;
}

export function ExportStep({
  config,
  updateConfig,
  imageCount,
  isGenerating,
  progress,
  lastExport,
  onExport,
  onCancelExport,
  onBack,
}: ExportStepProps) {
  const [customMode, setCustomMode] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [canCopy, setCanCopy] = useState(false);
  const { w: canvasW, h: canvasH } = effectiveDimensions(config);
  const exportTooLarge = isExportSizeTooLarge(config);
  const activePreset = customMode ? null : matchExportPreset(config);
  const estimatedBytes = useMemo(() => estimateExportFileSize(config), [config]);
  const hasLossyQuality =
    config.outputFormat === "jpeg" || config.outputFormat === "webp";

  useEffect(() => {
    setCanShare(
      typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function",
    );
    setCanCopy(
      typeof navigator !== "undefined" &&
        typeof navigator.clipboard !== "undefined" &&
        typeof navigator.clipboard.write === "function" &&
        typeof ClipboardItem !== "undefined",
    );
  }, []);

  const handleShare = async () => {
    if (!lastExport) return;
    try {
      const file = new File([lastExport.blob], lastExport.filename, {
        type: lastExport.blob.type || `image/${lastExport.format}`,
      });
      if (!navigator.canShare?.({ files: [file] })) {
        toast.error("Sharing files is not supported on this device.");
        return;
      }
      await navigator.share({
        files: [file],
        title: "PhotoWeave collage",
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      toast.error("Could not open the share sheet.");
    }
  };

  const handleCopy = async () => {
    if (!lastExport) return;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ [lastExport.blob.type]: lastExport.blob }),
      ]);
      toast.success("Collage copied to clipboard.");
    } catch {
      toast.error(
        "Couldn't copy this image. PNG usually works best for clipboard.",
      );
    }
  };

  const selectedPreset =
    config.dimensionMode === "mm"
      ? (PRINT_PRESETS.find(
          (p) => p.widthMm === config.widthMm && p.heightMm === config.heightMm,
        )?.label ?? "")
      : (DIGITAL_PRESETS.find(
          (p) => p === `${config.widthPx}x${config.heightPx}`,
        ) ?? "");

  const selectPreset = (preset: (typeof EXPORT_PRESETS)[number]) => {
    setCustomMode(false);
    updateConfig(preset.patch);
  };

  const editDimension = (patch: Partial<CollageConfig>) => {
    setCustomMode(true);
    updateConfig(patch);
  };

  return (
    <div>
      <StepIntro
        number="04"
        title="Export"
        description="Choose where your collage is going. Presets set the exact output dimensions and resolution for you."
      />

      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        {/* Beginner-friendly export presets */}
        <div className={panelClass}>
          <div className="mb-2">
            <span className="text-sm font-medium opacity-85">
              Export presets
            </span>
            <p className="mt-0.5 text-xs opacity-50">
              Pick a destination — dimensions and DPI are set for you.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {EXPORT_PRESETS.map((preset) => {
              const active = activePreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectPreset(preset)}
                  className={[
                    "rounded-xl border px-3 py-2.5 text-left transition-colors",
                    active
                      ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                      : "border-[color:color-mix(in_oklch,var(--theme-text)_18%,transparent)] hover:bg-white/5",
                  ].join(" ")}
                >
                  <span className="block text-sm font-medium">
                    {preset.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-snug opacity-60">
                    {preset.hint}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={!activePreset}
              onClick={() => setCustomMode(true)}
              className={[
                "rounded-xl border px-3 py-2.5 text-left transition-colors",
                !activePreset
                  ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                  : "border-[color:color-mix(in_oklch,var(--theme-text)_18%,transparent)] hover:bg-white/5",
              ].join(" ")}
            >
              <span className="block text-sm font-medium">
                Custom dimensions
              </span>
              <span className="mt-0.5 block text-[10px] leading-snug opacity-60">
                Set width, height, DPI and units
              </span>
            </button>
          </div>
        </div>

        {/* Dimensions / mode */}
        <div className={panelClass}>
          <span className="mb-2 block text-sm opacity-85">
            Dimensions &amp; resolution
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(["px", "mm"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  editDimension(
                    mode === "mm"
                      ? {
                          dimensionMode: "mm",
                          widthMm: 400,
                          heightMm: 300,
                          dpi: 300,
                        }
                      : {
                          dimensionMode: "px",
                          widthPx: 1920,
                          heightPx: 1080,
                          dpi: 96,
                        },
                  )
                }
                className={[
                  "rounded-xl border px-4 py-2.5 text-center text-sm font-medium transition-colors",
                  config.dimensionMode === mode
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] hover:bg-white/5",
                ].join(" ")}
              >
                {mode === "px" ? "Pixels (Digital)" : "Millimeters (Print)"}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <label
              htmlFor="size-preset-select"
              className="mb-1 block text-xs opacity-70"
            >
              More size presets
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
                      editDimension({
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
                    editDimension({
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

          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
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
                editDimension(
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
                  editDimension({
                    widthMm: config.heightMm,
                    heightMm: config.widthMm,
                  });
                } else {
                  editDimension({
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
                config.dimensionMode === "mm"
                  ? config.heightMm
                  : config.heightPx
              }
              min={config.dimensionMode === "mm" ? 50 : 320}
              max={config.dimensionMode === "mm" ? 1219.2 : 20000}
              step={config.dimensionMode === "mm" ? 0.1 : 1}
              unit={config.dimensionMode === "mm" ? "mm" : "px"}
              onChange={(v) =>
                editDimension(
                  config.dimensionMode === "mm"
                    ? { heightMm: v }
                    : { heightPx: v },
                )
              }
            />
          </div>

          {config.dimensionMode === "mm" ? (
            <div className="mt-3">
              <label
                htmlFor="dpi-select"
                className="mb-1 block text-xs opacity-70"
              >
                Resolution (DPI)
              </label>
              <div className="relative">
                <select
                  id="dpi-select"
                  className={selectClass}
                  value={config.dpi}
                  onChange={(e) =>
                    editDimension({ dpi: Number(e.target.value) })
                  }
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
              <p className="mt-1 text-[11px] opacity-50">
                DPI directly sets the exported pixel size:{" "}
                {config.widthMm.toFixed(1)} mm × {config.heightMm.toFixed(1)} mm
                at {config.dpi} DPI = {canvasW} × {canvasH} px.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-[11px] opacity-50">
              Pixels mode exports the exact pixel dimensions above at a 96 DPI
              screen reference.
            </p>
          )}

          {exportTooLarge && (
            <p className="mt-2 text-xs text-amber-500">
              This canvas exceeds 60 MP and may be too large to export in a
              browser. Lower the DPI or choose a smaller size.
            </p>
          )}
        </div>

        {/* Output format, quality, transparency */}
        <div className={panelClass}>
          <span className="mb-2 block text-sm opacity-85">Output format</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {FORMAT_OPTIONS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() =>
                  updateConfig({
                    outputFormat: f.value,
                    ...(f.value === "jpeg"
                      ? { transparentBackground: false }
                      : {}),
                  })
                }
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

          <div className="mt-3">
            <label
              htmlFor="export-filename"
              className="mb-1 block text-xs opacity-70"
            >
              File name
            </label>
            <div className="flex items-center gap-2">
              <input
                id="export-filename"
                type="text"
                value={config.exportFilename}
                maxLength={80}
                placeholder="photoweave-collage"
                onChange={(e) =>
                  updateConfig({ exportFilename: e.target.value })
                }
                onBlur={() =>
                  updateConfig({
                    exportFilename: sanitizeExportFilename(
                      config.exportFilename,
                    ),
                  })
                }
                className={`${inputClass} flex-1 font-mono text-sm`}
              />
              <span className="font-mono text-xs opacity-60">
                {extensionForFormat(config.outputFormat)}
              </span>
            </div>
          </div>

          {hasLossyQuality ? (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="export-quality-slider" className="opacity-70">
                  Export quality
                </label>
                <span className="font-medium opacity-70">
                  {config.exportQuality}%
                </span>
              </div>
              <input
                id="export-quality-slider"
                type="range"
                min={50}
                max={100}
                step={1}
                value={config.exportQuality}
                onChange={(e) =>
                  updateConfig({ exportQuality: Number(e.target.value) })
                }
                className="w-full"
              />
              <div className="mt-0.5 flex justify-between text-[10px] opacity-45">
                <span>Smaller file</span>
                <span>Higher quality</span>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs opacity-55">
              PNG is lossless — export quality is always 100%.
            </p>
          )}

          {config.outputFormat !== "jpeg" && (
            <label className="mt-3 flex items-start gap-2.5 text-sm">
              <input
                id="transparent-background-toggle"
                type="checkbox"
                checked={config.transparentBackground}
                onChange={(e) =>
                  updateConfig({
                    transparentBackground: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-[color:var(--theme-accent)]"
              />
              <span>
                Transparent background
                <span className="block text-xs opacity-50">
                  Keep transparency around your collage. JPEG exports flatten
                  transparency onto white.
                </span>
              </span>
            </label>
          )}
        </div>

        {/* Final output summary */}
        <div className={panelClass}>
          <span className="mb-3 block text-sm opacity-85">
            Final output
          </span>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-[11px] tracking-wide uppercase opacity-50">
                Output dimensions
              </dt>
              <dd className="font-display mt-0.5 text-lg">
                {canvasW} × {canvasH} px
              </dd>
              {config.dimensionMode === "mm" && (
                <dd className="text-[11px] opacity-50">
                  {config.widthMm.toFixed(1)} × {config.heightMm.toFixed(1)} mm
                </dd>
              )}
            </div>
            <div>
              <dt className="text-[11px] tracking-wide uppercase opacity-50">
                DPI
              </dt>
              <dd className="mt-0.5 font-medium">
                {config.dimensionMode === "mm"
                  ? `${config.dpi} DPI`
                  : "96 DPI (screen)"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide uppercase opacity-50">
                Export quality
              </dt>
              <dd className="mt-0.5 font-medium">
                {config.outputFormat === "jpeg"
                  ? `${config.exportQuality}% JPEG`
                  : config.outputFormat === "webp"
                    ? `${config.exportQuality}% WebP`
                    : "100% lossless PNG"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide uppercase opacity-50">
                Estimated file size
              </dt>
              <dd className="mt-0.5 font-medium">
                ~{formatFileSize(estimatedBytes)}
              </dd>
            </div>
          </dl>
          {exportTooLarge && (
            <p className="mt-2 text-xs text-amber-500">
              Final output exceeds the 60 MP browser export safety limit.
            </p>
          )}
        </div>

        {/* Export action + progress + success */}
        <div className={`${panelClass} flex flex-col gap-4`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm opacity-80">
                {imageCount} {imageCount === 1 ? "photo" : "photos"} · {canvasW}{" "}
                × {canvasH} px · {config.outputFormat.toUpperCase()}
                {hasLossyQuality
                  ? ` · quality ${config.exportQuality}%`
                  : ""}
                {config.outputFormat !== "jpeg" && config.transparentBackground
                  ? " · transparent"
                  : ""}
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
              progress={progress}
              onExport={onExport}
            />
          </div>

          {isGenerating && (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs opacity-65">
                <span>
                  {progress > 0
                    ? `Rendering full-resolution collage… ${progress}%`
                    : "Preparing images and face detection…"}
                </span>
                <span>{progress}%</span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-current/10"
                role="progressbar"
                aria-label="Export progress"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[color:var(--theme-accent)] transition-all"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={onCancelExport}
                className={`${secondaryButtonClass} mt-2`}
              >
                Cancel export
              </button>
            </div>
          )}

          {lastExport && !isGenerating && (
            <div
              role="status"
              aria-label="Export success"
              className="flex flex-col gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs">
                  ✓
                </span>
                <div className="min-w-0">
                  <p className="font-medium">Download complete</p>
                  <p className="mt-0.5 break-all text-xs opacity-80">
                    {lastExport.filename} · {lastExport.width} ×{" "}
                    {lastExport.height} px ·{" "}
                    {formatFileSize(lastExport.bytes)}
                  </p>
                </div>
              </div>
              {(canShare || canCopy) && (
                <div className="flex flex-wrap gap-2">
                  {canShare && (
                    <button
                      type="button"
                      onClick={() => void handleShare()}
                      className={`${secondaryButtonClass} text-xs`}
                    >
                      Share…
                    </button>
                  )}
                  {canCopy && (
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className={`${secondaryButtonClass} text-xs`}
                    >
                      Copy image
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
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
