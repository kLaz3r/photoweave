/**
 * Full-resolution collage export with progress and cancellation.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import type {
  CollageConfig,
  ExportResult,
  LoadedImage,
  OutputFormat,
} from "~/lib/collage/config";
import {
  extensionForFormat,
  formatFileSize,
  sanitizeExportFilename,
} from "~/lib/collage/export-options";
import { colorHasAlpha } from "~/lib/collage/color-utils";
import {
  effectiveDimensions,
  isExportSizeTooLarge,
} from "~/lib/collage/dimensions";
import {
  downloadCanvas,
  generateCollageWithWorker,
} from "~/lib/collage/worker-bridge";

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

export function useCollageExport(
  images: LoadedImage[],
  config: CollageConfig,
) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const isGeneratingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      exportAbortRef.current?.abort();
    };
  }, []);

  const cancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const exportCollage = useCallback(
    async (outputFormat?: OutputFormat) => {
      if (images.length < 2) return;
      if (isGeneratingRef.current) return;

      if (isExportSizeTooLarge(config)) {
        const { w, h } = effectiveDimensions(config);
        const megapixels = ((w * h) / 1_000_000).toFixed(1);
        toast.error(
          `Export size ${w} × ${h}px (${megapixels} MP) is too large for the browser canvas. Lower the DPI, use a smaller size, or switch to pixel mode.`,
        );
        return;
      }

      isGeneratingRef.current = true;
      setIsGenerating(true);
      setProgress(0);
      setLastExport(null);
      const controller = new AbortController();
      exportAbortRef.current = controller;

      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await generateCollageWithWorker(
          images,
          config,
          (pct) => {
            if (mountedRef.current) setProgress(pct);
          },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) {
          bitmap.close();
          bitmap = null;
          const abortErr = new Error("Export cancelled");
          abortErr.name = "AbortError";
          throw abortErr;
        }

        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not create export canvas");

        const fmt = outputFormat ?? config.outputFormat;

        // JPEG has no alpha channel; flatten transparent backgrounds onto white.
        if (
          fmt === "jpeg" &&
          (config.transparentBackground ||
            colorHasAlpha(config.backgroundColor))
        ) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        bitmap = null;

        const base = sanitizeExportFilename(config.exportFilename);
        const filename = `${base}${extensionForFormat(fmt)}`;

        const { bytes, blob } = await downloadCanvas(
          canvas,
          fmt,
          filename,
          config.exportQuality / 100,
        );
        const result: ExportResult = {
          filename,
          width: canvas.width,
          height: canvas.height,
          bytes,
          format: fmt,
          blob,
        };
        setLastExport(result);
        toast.success(
          `Exported ${filename} · ${canvas.width} × ${canvas.height} px · ${formatFileSize(bytes)}`,
        );
      } catch (err) {
        if (isAbortError(err)) {
          toast("Export cancelled");
          return;
        }
        console.error("Export failed:", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Export failed. Please try again.",
        );
      } finally {
        bitmap?.close();
        if (exportAbortRef.current === controller) {
          exportAbortRef.current = null;
        }
        isGeneratingRef.current = false;
        if (mountedRef.current) setIsGenerating(false);
      }
    },
    [images, config],
  );

  return {
    isGenerating,
    progress,
    lastExport,
    exportCollage,
    cancelExport,
  };
}
