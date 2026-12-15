"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ImageCrop, LoadedImage } from "~/lib/collage/config";
import {
  DEFAULT_IMAGE_CROP,
  clampCrop,
  drawImageCropPreview,
  getImageCrop,
  getImageRotation,
} from "~/lib/collage/image-transforms";
import {
  panelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./step-styles";

interface CropDialogProps {
  image: LoadedImage;
  onApply: (crop: ImageCrop) => void;
  onCancel: () => void;
  onRotate?: (delta: number) => void;
}

export function CropDialog({
  image,
  onApply,
  onCancel,
  onRotate,
}: CropDialogProps) {
  const [crop, setCrop] = useState<ImageCrop>(() => getImageCrop(image));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCrop: ImageCrop;
  } | null>(null);

  const clamped = clampCrop(crop);
  const half = 0.5 / clamped.zoom;
  const rotation = getImageRotation(image);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawImageCropPreview(canvas, image, clamped);
  }, [image, clamped]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [onCancel]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startCrop: clamped,
      };
    },
    [clamped],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const next = clampCrop({
        zoom: drag.startCrop.zoom,
        centerX:
          drag.startCrop.centerX - dx / Math.max(1, rect.width * drag.startCrop.zoom),
        centerY:
          drag.startCrop.centerY - dy / Math.max(1, rect.height * drag.startCrop.zoom),
      });
      setCrop(next);
    },
    [],
  );

  const endDrag = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }, []);

  const isDefault =
    clamped.zoom === 1 &&
    Math.abs(clamped.centerX - 0.5) < 0.001 &&
    Math.abs(clamped.centerY - 0.5) < 0.001;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-dialog-title"
        className="bg-background max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[color:color-mix(in_oklch,var(--theme-text)_18%,transparent)] p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="crop-dialog-title" className="font-display text-xl">
              Adjust crop
            </h2>
            <p className="truncate text-xs opacity-60">{image.file.name}</p>
          </div>
          <button
            type="button"
            aria-label="Close crop dialog"
            onClick={onCancel}
            className="rounded-full border border-current/15 px-3 py-1 text-xs transition hover:bg-white/5"
          >
            Close
          </button>
        </div>

        <div className="preview-checkerboard flex items-center justify-center overflow-hidden rounded-2xl p-3">
          <canvas
            ref={canvasRef}
            aria-label="Crop preview — drag to reposition"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="max-h-[48vh] max-w-full cursor-grab touch-none rounded-lg active:cursor-grabbing"
          />
        </div>
        <p className="mt-2 text-center text-xs opacity-55">
          Drag the image to reposition, or use the controls below.
        </p>

        <div className="mt-4 space-y-3">
          <div className={panelClass}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <label htmlFor="crop-zoom" className="opacity-80">
                Zoom
              </label>
              <span className="text-xs opacity-60">
                {clamped.zoom.toFixed(2)}×
              </span>
            </div>
            <input
              id="crop-zoom"
              type="range"
              min={1}
              max={4}
              step={0.05}
              value={clamped.zoom}
              onChange={(e) =>
                setCrop(clampCrop({ ...clamped, zoom: Number(e.target.value) }))
              }
              className="w-full"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className={panelClass}>
              <label
                htmlFor="crop-pan-x"
                className="mb-1 block text-xs opacity-70"
              >
                Horizontal position
              </label>
              <input
                id="crop-pan-x"
                type="range"
                min={half}
                max={1 - half}
                step={0.005}
                value={clamped.centerX}
                disabled={clamped.zoom <= 1}
                onChange={(e) =>
                  setCrop(
                    clampCrop({ ...clamped, centerX: Number(e.target.value) }),
                  )
                }
                className="w-full disabled:opacity-40"
              />
            </div>
            <div className={panelClass}>
              <label
                htmlFor="crop-pan-y"
                className="mb-1 block text-xs opacity-70"
              >
                Vertical position
              </label>
              <input
                id="crop-pan-y"
                type="range"
                min={half}
                max={1 - half}
                step={0.005}
                value={clamped.centerY}
                disabled={clamped.zoom <= 1}
                onChange={(e) =>
                  setCrop(
                    clampCrop({ ...clamped, centerY: Number(e.target.value) }),
                  )
                }
                className="w-full disabled:opacity-40"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {onRotate && (
            <>
              <button
                type="button"
                onClick={() => onRotate(-90)}
                className="rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5"
                title={`Rotate counter-clockwise (current: ${rotation}°)`}
              >
                ↺ Rotate left
              </button>
              <button
                type="button"
                onClick={() => onRotate(90)}
                className="rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5"
                title={`Rotate clockwise (current: ${rotation}°)`}
              >
                ↻ Rotate right
              </button>
            </>
          )}
          <button
            type="button"
            disabled={isDefault}
            onClick={() => setCrop(DEFAULT_IMAGE_CROP)}
            className="rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5 disabled:opacity-30"
          >
            Reset crop
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-current/10 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className={secondaryButtonClass}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onApply(clamped)}
            className={primaryButtonClass}
          >
            Apply crop
          </button>
        </div>
      </div>
    </div>
  );
}
