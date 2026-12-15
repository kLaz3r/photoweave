"use client";

import { memo, useCallback, useEffect, useState } from "react";
import type { CollageConfig } from "~/lib/collage/config";
import {
  effectiveDimensions,
  isExportSizeTooLarge,
} from "~/lib/collage/dimensions";
import { isValidHexColor } from "~/lib/collage/color-utils";
import { TextOverlayEditor } from "~/components/collage/TextOverlayEditor";
import {
  CenteredIcon,
  GridIcon,
  MasonryIcon,
  ScatteredIcon,
  SpiralIcon,
} from "~/components/icons";

const PRINT_PRESETS = [
  { label: "9x13cm", widthMm: 90, heightMm: 130 },
  { label: "13x9cm", widthMm: 130, heightMm: 90 },
  { label: "10x15cm", widthMm: 100, heightMm: 150 },
  { label: "15x10cm", widthMm: 150, heightMm: 100 },
  { label: "13x18cm", widthMm: 130, heightMm: 180 },
  { label: "18x13cm", widthMm: 180, heightMm: 130 },
  { label: "15x20cm", widthMm: 150, heightMm: 200 },
  { label: "20x15cm", widthMm: 200, heightMm: 150 },
  { label: "21x29.7cm A4", widthMm: 210, heightMm: 297 },
  { label: "29.7x21cm A4", widthMm: 297, heightMm: 210 },
  { label: "30x40cm", widthMm: 300, heightMm: 400 },
  { label: "40x30cm", widthMm: 400, heightMm: 300 },
  { label: "29.7x42cm A3", widthMm: 297, heightMm: 420 },
  { label: "42x29.7cm A3", widthMm: 420, heightMm: 297 },
  { label: "40x50cm", widthMm: 400, heightMm: 500 },
  { label: "50x40cm", widthMm: 500, heightMm: 400 },
  { label: "50x70cm", widthMm: 500, heightMm: 700 },
  { label: "70x50cm", widthMm: 700, heightMm: 500 },
  { label: "100x70cm", widthMm: 1000, heightMm: 700 },
  { label: "70x100cm", widthMm: 700, heightMm: 1000 },
];

const DIGITAL_PRESETS = [
  "1080x1920",
  "1920x1080",
  "2560x1440",
  "3840x2160",
  "1080x1080",
  "1200x630",
  "1500x500",
  "1280x720",
  "1000x1500",
];

const DPI_OPTIONS = [
  { label: "300 DPI (High)", value: 300 },
  { label: "150 DPI (Standard)", value: 150 },
  { label: "96 DPI (Screen)", value: 96 },
];

const FORMAT_OPTIONS = [
  { label: "JPEG", value: "jpeg" },
  { label: "PNG", value: "png" },
] as const;

interface ConfigPanelProps {
  config: CollageConfig;
  onChange: (next: CollageConfig) => void;
  onFaceDetectorLoading: boolean;
  onFaceDetectorReady: boolean;
  onFaceDetectorError: string | null;
  onEnsureFaceDetector: () => void;
}

function NumberInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  const inputId = `num-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div>
      <label className="mb-1 block text-sm opacity-80" htmlFor={inputId}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={inputId}
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const n = parseFloat(raw);
            if (!Number.isNaN(n) && n >= min && n <= max && n !== value) {
              onChange(n);
            }
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="w-full rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-3 py-2 backdrop-blur-sm"
        />
        <span className="text-sm opacity-60">{unit}</span>
      </div>
    </div>
  );
}

export const ConfigPanel = memo(function ConfigPanel({
  config,
  onChange,
  onFaceDetectorLoading,
  onFaceDetectorReady,
  onFaceDetectorError,
  onEnsureFaceDetector,
}: ConfigPanelProps) {
  const update = useCallback(
    (patch: Partial<CollageConfig>) => onChange({ ...config, ...patch }),
    [config, onChange],
  );

  const [bgDraft, setBgDraft] = useState(config.backgroundColor);
  useEffect(() => {
    setBgDraft(config.backgroundColor);
  }, [config.backgroundColor]);

  const { w: canvasW, h: canvasH } = effectiveDimensions(config);
  const exportTooLarge = isExportSizeTooLarge(config);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-display text-xl sm:text-2xl md:text-3xl">Configuration</h2>

      <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
        {/* Dimension mode */}
        <div>
          <label className="mb-1 block text-sm opacity-80">
            Dimension Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["px", "mm"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode === "mm") {
                    update({
                      dimensionMode: "mm",
                      widthMm: 400,
                      heightMm: 300,
                      dpi: 300,
                    });
                  } else {
                    update({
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
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]",
                ].join(" ")}
              >
                {mode === "px" ? "Pixels (Digital)" : "Millimeters (Print)"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs opacity-50">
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
        <div>
          <label className="mb-1 block text-sm opacity-80">Size Presets</label>
          <div className="relative">
            <select
              className="w-full appearance-none rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-3 py-2 pr-9 backdrop-blur-sm"
              value={
                config.dimensionMode === "mm"
                  ? (PRINT_PRESETS.find(
                      (p) =>
                        p.widthMm === config.widthMm &&
                        p.heightMm === config.heightMm,
                    )?.label ?? "")
                  : (DIGITAL_PRESETS.find(
                      (p) => p === `${config.widthPx}x${config.heightPx}`,
                    ) ?? "")
              }
              onChange={(e) => {
                if (config.dimensionMode === "mm") {
                  const preset = PRINT_PRESETS.find(
                    (p) => p.label === e.target.value,
                  );
                  if (preset) {
                    update({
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
                  update({ widthPx: Math.round(v1), heightPx: Math.round(v2) });
                }
              }}
            >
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
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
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
              update(
                config.dimensionMode === "mm" ? { widthMm: v } : { widthPx: v },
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
                update({ widthMm: config.heightMm, heightMm: config.widthMm });
              } else {
                update({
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
              update(
                config.dimensionMode === "mm"
                  ? { heightMm: v }
                  : { heightPx: v },
              )
            }
          />
        </div>

        {/* DPI (print only) */}
        {config.dimensionMode === "mm" && (
          <div>
            <label className="mb-1 block text-sm opacity-80">Resolution</label>
            <div className="relative">
              <select
                className="w-full appearance-none rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-3 py-2 pr-9 backdrop-blur-sm"
                value={config.dpi}
                onChange={(e) => update({ dpi: Number(e.target.value) })}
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
        <div>
          <label className="mb-1 block text-sm opacity-80">Output Format</label>
          <div className="grid grid-cols-2 gap-2">
            {FORMAT_OPTIONS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => update({ outputFormat: f.value })}
                className={[
                  "rounded-xl border px-4 py-2 text-center text-sm transition-colors",
                  config.outputFormat === f.value
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]",
                ].join(" ")}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Layout */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm opacity-80">Layout</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { style: "masonry", Icon: MasonryIcon, label: "Masonry" },
              { style: "grid", Icon: GridIcon, label: "Grid" },
              { style: "scattered", Icon: ScatteredIcon, label: "Scattered" },
              { style: "centered", Icon: CenteredIcon, label: "Centered" },
              { style: "spiral", Icon: SpiralIcon, label: "Spiral" },
            ] as const).map(({ style, Icon, label }) => (
              <button
                key={style}
                type="button"
                onClick={() => update({ layoutStyle: style })}
                className={[
                  "flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-3 transition-colors",
                  config.layoutStyle === style
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]",
                ].join(" ")}
              >
                <Icon height={30} className="text-[color:var(--theme-text)]" />
                <span className="text-xs">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Spacing */}
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm opacity-80">Spacing</span>
            <span className="text-xs opacity-60">{config.spacing}</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={config.spacing}
            aria-label="Spacing between images"
            aria-valuenow={config.spacing}
            aria-valuemin={0}
            aria-valuemax={100}
            onChange={(e) => update({ spacing: Number(e.target.value) })}
            className="w-full"
          />
        </div>

        {/* Background color */}
        <div>
          <label className="mb-1 block text-sm opacity-80">Background</label>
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
                update({ backgroundColor: e.target.value + alpha });
              }}
              className="h-10 w-14 cursor-pointer rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]"
            />
            <input
              type="text"
              aria-label="Background color hex value"
              value={bgDraft}
              onChange={(e) => {
                const next = e.target.value;
                setBgDraft(next);
                if (isValidHexColor(next)) {
                  update({ backgroundColor: next });
                }
              }}
              onBlur={() => {
                if (!isValidHexColor(bgDraft)) {
                  setBgDraft(config.backgroundColor);
                }
              }}
              className="flex-1 rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-3 py-2 font-mono text-sm backdrop-blur-sm"
            />
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-3">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.maintainAspectRatio}
              onChange={(e) =>
                update({ maintainAspectRatio: e.target.checked })
              }
              className="h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            Maintain Aspect Ratio
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.applyShadow}
              onChange={(e) => update({ applyShadow: e.target.checked })}
              className="h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            Apply Shadow
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.pretrimBorders}
              onChange={(e) => update({ pretrimBorders: e.target.checked })}
              className="h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            Pre-trim Borders
          </label>
        </div>

        {/* Face-aware section */}
        <div className="space-y-3 rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_18%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_72%,transparent)] p-4">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={config.faceAwareCropping}
              onChange={(e) => {
                const next = e.target.checked;
                if (next && !onFaceDetectorReady && !onFaceDetectorLoading) {
                  onEnsureFaceDetector();
                }
                update({ faceAwareCropping: next });
              }}
              disabled={onFaceDetectorLoading}
              className="h-4 w-4 accent-[color:var(--theme-accent)]"
            />
            Face-Aware Cropping
          </label>

          {config.faceAwareCropping && (
            <>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs opacity-70">
                    Face Margin
                  </span>
                  <span className="text-xs opacity-50">
                    {config.faceMargin}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.01}
                  value={config.faceMargin}
                  aria-label="Face margin for cropping"
                  aria-valuenow={config.faceMargin}
                  aria-valuemin={0}
                  aria-valuemax={0.3}
                  onChange={(e) =>
                    update({ faceMargin: Number(e.target.value) })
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
                  onChange={(e) => update({ debugFaces: e.target.checked })}
                  className="h-4 w-4 accent-[color:var(--theme-accent)]"
                />
                Debug Faces
              </label>
            </>
          )}
        </div>

        {/* Text Overlays */}
        <div className="space-y-3 rounded-xl border border-[color:color-mix(in_oklch,var(--theme-text)_18%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_72%,transparent)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm opacity-80">Text Overlays</span>
            <span className="text-xs opacity-50">
              {config.textOverlays.length}
            </span>
          </div>
          <TextOverlayEditor
            overlays={config.textOverlays}
            onChange={(next) => update({ textOverlays: next })}
          />
        </div>
      </form>
    </div>
  );
});
