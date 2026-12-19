/**
 * Debounced, worker-backed preview rendering and grid hints.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import type {
  CollageConfig,
  ImageBlock,
  LoadedImage,
} from "~/lib/collage/config";
import { generatePreviewWithWorker } from "~/lib/collage/worker-bridge";
import {
  calculateOptimalGrid,
  type GridInfo,
} from "~/lib/collage/layouts/grid";
import { effectiveDimensions } from "~/lib/collage/dimensions";

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

export function usePreviewRenderer(
  images: LoadedImage[],
  config: CollageConfig,
) {
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(
    null,
  );
  const [previewBlocks, setPreviewBlocks] = useState<ImageBlock[]>([]);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [gridInfo, setGridInfo] = useState<GridInfo | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTokenRef = useRef(0);
  const previewAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trackedToken = previewTokenRef;
    const timerRef = previewTimerRef;
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      trackedToken.current++;
      previewAbortRef.current?.abort();
    };
  }, []);

  // Debounced preview generation (300ms), rendered off the main thread when
  // OffscreenCanvas/workers are available.
  useEffect(() => {
    const token = ++previewTokenRef.current;

    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;

    if (images.length < 2) {
      setPreviewCanvas(null);
      setPreviewBlocks([]);
      setIsPreviewLoading(false);
      return;
    }

    previewTimerRef.current = setTimeout(() => {
      previewTimerRef.current = null;
      const controller = new AbortController();
      previewAbortRef.current = controller;
      setIsPreviewLoading(true);
      void (async () => {
        try {
          const { bitmap, blocks } = await generatePreviewWithWorker(
            images,
            config,
            controller.signal,
          );
          if (token !== previewTokenRef.current || controller.signal.aborted) {
            bitmap.close();
            return;
          }
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            bitmap.close();
            throw new Error("Could not create preview canvas");
          }
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();
          if (token !== previewTokenRef.current) return;
          setPreviewCanvas(canvas);
          setPreviewBlocks(blocks);
        } catch (err) {
          if (controller.signal.aborted || isAbortError(err)) return;
          if (token !== previewTokenRef.current) return;
          console.error("Preview failed:", err);
          toast.error(
            "Failed to generate preview. Try adjusting your settings.",
          );
        } finally {
          if (previewAbortRef.current === controller) {
            previewAbortRef.current = null;
          }
          if (token === previewTokenRef.current) {
            setIsPreviewLoading(false);
          }
        }
      })();
    }, 300);

    return () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
    };
  }, [images, config]);

  // Update grid info when relevant params change
  useEffect(() => {
    if (config.layoutStyle !== "grid" || images.length < 2) {
      setGridInfo(null);
      return;
    }
    const { w, h } = effectiveDimensions(config);
    setGridInfo(calculateOptimalGrid(images.length, w, h, config.spacing));
  }, [images.length, config]);

  return {
    previewCanvas,
    previewBlocks,
    isPreviewLoading,
    gridInfo,
  };
}
