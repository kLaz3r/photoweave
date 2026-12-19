/**
 * Parallel photo decoding, downscaling and thumbnail generation.
 */
"use client";

import { useCallback, useState } from "react";
import toast from "react-hot-toast";
import type {
  ImageCrop,
  ImageRotation,
  LoadedImage,
} from "~/lib/collage/config";
import {
  clampCrop,
  normalizeRotation,
} from "~/lib/collage/image-transforms";
import {
  computeScaledDimensions,
  createThumbnailBlob,
  getMaxSourceDimension,
  isHeicFile,
} from "~/lib/collage/upload-utils";
import { createCanvas, get2dContext } from "~/lib/collage/canvas-utils";

export interface LoadImageMetadata {
  rotation?: ImageRotation;
  crop?: ImageCrop;
  caption?: string;
}

let imageIdCounter = 0;

function createImageId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${imageIdCounter++}`;
}

interface UseImageLoaderOptions {
  trackedBitmapsRef: { current: Map<string, ImageBitmap> };
  mountedRef: { current: boolean };
  currentImageCount: () => number;
}

export function useImageLoader({
  trackedBitmapsRef,
  mountedRef,
  currentImageCount,
}: UseImageLoaderOptions) {
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);

  const loadFiles = useCallback(
    async (
      files: File[],
      metadata?: Array<LoadImageMetadata | undefined>,
    ): Promise<LoadedImage[]> => {
      if (files.length === 0) return [];

      const totalAfter = currentImageCount() + files.length;
      const maxSourceDim = getMaxSourceDimension(totalAfter);
      const results = new Array<LoadedImage | null>(files.length).fill(null);
      let completed = 0;
      let failedHeic = 0;
      let failedOther = 0;
      let nextIndex = 0;

      setUploadProgress({ completed: 0, total: files.length });

      const processFile = async (
        file: File,
        index: number,
      ): Promise<LoadedImage> => {
        let decoded = await createImageBitmap(file);
        try {
          const dims = computeScaledDimensions(
            decoded.width,
            decoded.height,
            maxSourceDim,
          );

          if (dims.scaled) {
            const canvas = createCanvas(dims.width, dims.height);
            const ctx = get2dContext(canvas);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(decoded, 0, 0, dims.width, dims.height);
            const scaledBitmap = await createImageBitmap(canvas);
            decoded.close();
            decoded = scaledBitmap;
          }

          const width = decoded.width;
          const height = decoded.height;
          if (width === 0 || height === 0) {
            throw new Error(`Image has zero dimensions: ${file.name}`);
          }

          const thumbnailBlob = await createThumbnailBlob(decoded);
          if (!mountedRef.current) {
            decoded.close();
            throw new Error("Component unmounted while loading images");
          }
          const id = createImageId();
          trackedBitmapsRef.current.set(id, decoded);
          const meta = metadata?.[index];

          return {
            id,
            bitmap: decoded,
            width,
            height,
            aspect: width / height,
            file,
            thumbnailBlob,
            ...(meta?.rotation !== undefined
              ? { rotation: normalizeRotation(meta.rotation) }
              : {}),
            ...(meta?.crop ? { crop: clampCrop(meta.crop) } : {}),
            ...(meta?.caption ? { caption: meta.caption } : {}),
          };
        } catch (err) {
          try {
            decoded.close();
          } catch {
            // Already closed.
          }
          throw err;
        }
      };

      const worker = async () => {
        while (mountedRef.current) {
          const index = nextIndex++;
          if (index >= files.length) break;
          const file = files[index]!;
          try {
            results[index] = await processFile(file, index);
          } catch (err) {
            if (isHeicFile(file)) {
              failedHeic++;
            } else {
              failedOther++;
            }
            if (mountedRef.current) {
              console.error("Failed to decode image:", file.name, err);
            }
          }
          completed++;
          if (mountedRef.current) {
            setUploadProgress({ completed, total: files.length });
          }
        }
      };

      try {
        const concurrency = Math.min(2, files.length);
        await Promise.all(
          Array.from({ length: concurrency }, () => worker()),
        );
      } finally {
        if (mountedRef.current) setUploadProgress(null);
      }

      const loaded = results.filter(
        (item): item is LoadedImage => item !== null,
      );

      if (!mountedRef.current) {
        for (const item of loaded) {
          try {
            item.bitmap.close();
          } catch {
            // Already closed.
          }
          trackedBitmapsRef.current.delete(item.id);
        }
        return [];
      }

      if (failedHeic > 0 && failedOther === 0) {
        toast.error(
          `${
            failedHeic === 1
              ? "1 HEIC/HEIF photo could not be decoded by this browser and was"
              : `${failedHeic} HEIC/HEIF photos could not be decoded by this browser and were`
          } skipped. Convert them to JPG/PNG or set iPhone Camera to “Most Compatible” and try again.`,
        );
      } else if (failedHeic + failedOther > 0) {
        const total = failedHeic + failedOther;
        const base =
          total === 1
            ? "1 file could not be read as an image"
            : `${total} files could not be read as images`;
        const heicNote =
          failedHeic > 0
            ? ` (${failedHeic} HEIC/HEIF — convert to JPG if needed)`
            : "";
        toast.error(
          `${base} and ${total === 1 ? "was" : "were"} skipped${heicNote}.`,
        );
      }

      return loaded;
    },
    [currentImageCount, mountedRef, trackedBitmapsRef],
  );

  return { loadFiles, uploadProgress };
}
