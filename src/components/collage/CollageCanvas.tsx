"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { ImageBlock, LoadedImage } from "~/lib/collage/config";
import { getImageRotation } from "~/lib/collage/image-transforms";
import { getSwapDirection } from "~/lib/keyboard";

interface CollageCanvasProps {
  canvas: HTMLCanvasElement | null;
  blocks?: ImageBlock[];
  images?: LoadedImage[];
  isPreviewLoading: boolean;
  isGenerating: boolean;
  progress: number;
  label?: string;
  selectedImageId?: string | null;
  onSelectImage?: (id: string | null) => void;
  onSwapImages?: (from: number, to: number) => void;
  onRemoveImage?: (id: string) => void;
}

const PreviewBlock = memo(function PreviewBlock({
  block,
  canvasWidth,
  canvasHeight,
  photo,
  selected,
  imageCount,
  onSelect,
  onRemove,
  onSwap,
}: {
  block: ImageBlock;
  canvasWidth: number;
  canvasHeight: number;
  photo: LoadedImage;
  selected: boolean;
  imageCount: number;
  onSelect: (id: string) => void;
  onRemove?: (id: string) => void;
  onSwap?: (from: number, to: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    transform,
    isDragging,
  } = useDraggable({ id: block.imageIndex });
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: block.imageIndex,
  });

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      setDragRef(node);
      setDropRef(node);
    },
    [setDragRef, setDropRef],
  );

  const rotation = getImageRotation(photo);
  const zIndex = isDragging ? 30 : selected ? 20 : isOver ? 15 : 1;

  return (
    <div
      ref={setRef}
      style={{
        left: `${(block.x / canvasWidth) * 100}%`,
        top: `${(block.y / canvasHeight) * 100}%`,
        width: `${(block.width / canvasWidth) * 100}%`,
        height: `${(block.height / canvasHeight) * 100}%`,
        transform: CSS.Translate.toString(transform),
        rotate:
          block.rotation && Math.abs(block.rotation) > 0.01
            ? `${block.rotation}deg`
            : undefined,
        zIndex: (block.zIndex ?? 0) + zIndex,
      }}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-label={`Photo ${block.imageIndex + 1}: ${photo.file.name}`}
      aria-pressed={selected}
      title="Drag to swap · Click/Enter to select · Arrow keys swap position"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(photo.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(photo.id);
          return;
        }
        const direction = getSwapDirection(e.key);
        if (direction === null || !onSwap) return;
        const target = block.imageIndex + direction;
        if (target < 0 || target >= imageCount) return;
        e.preventDefault();
        onSwap(block.imageIndex, target);
      }}
      className={[
        "group absolute touch-none rounded-sm outline-none transition-[box-shadow,background-color]",
        "cursor-grab focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] active:cursor-grabbing",
        isDragging ? "bg-white/20 ring-2 ring-[color:var(--theme-accent)]" : "",
        isOver && !isDragging
          ? "bg-[color:var(--theme-accent)]/20 ring-2 ring-[color:var(--theme-accent)]"
          : "",
        selected
          ? "ring-2 ring-[color:var(--theme-accent)] ring-offset-1 ring-offset-transparent"
          : "hover:ring-2 hover:ring-[color:var(--theme-accent)]/70",
      ].join(" ")}
    >
      {rotation !== 0 && (
        <span
          className={[
            "pointer-events-none absolute top-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
            selected ? "opacity-100" : "opacity-0",
          ].join(" ")}
        >
          {rotation}°
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove photo ${block.imageIndex + 1} from collage`}
          title="Remove photo"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(photo.id);
          }}
          className={[
            "absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-sm leading-none text-white transition hover:bg-red-500 focus-visible:opacity-100",
            selected
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
          ].join(" ")}
        >
          ×
        </button>
      )}
    </div>
  );
});

export const CollageCanvas = memo(function CollageCanvas({
  canvas,
  blocks = [],
  images = [],
  isPreviewLoading,
  isGenerating,
  progress,
  label = "Preview",
  selectedImageId = null,
  onSelectImage,
  onSwapImages,
  onRemoveImage,
}: CollageCanvasProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const prevCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 640, height: 480 });
  const [announcement, setAnnouncement] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
  );

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!canvas) {
      prevCanvasRef.current = null;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setDataUrl(null);
      return;
    }
    if (canvas === prevCanvasRef.current) return;
    prevCanvasRef.current = canvas;

    let cancelled = false;
    const applyBlob = (blob: Blob | null) => {
      if (cancelled || !blob) return;
      const nextUrl = URL.createObjectURL(blob);
      const previousUrl = objectUrlRef.current;
      objectUrlRef.current = nextUrl;
      setDataUrl(nextUrl);
      if (previousUrl) {
        // Let the new image commit before releasing the old URL.
        setTimeout(() => URL.revokeObjectURL(previousUrl), 1000);
      }
    };
    // WebP is far cheaper to encode than PNG for large previews while still
    // supporting transparency. Fall back to PNG if WebP encoding returns null.
    canvas.toBlob((blob) => {
      if (cancelled) return;
      if (blob) {
        applyBlob(blob);
      } else {
        canvas.toBlob((fallback) => applyBlob(fallback), "image/png");
      }
    }, "image/webp", 0.92);

    return () => {
      cancelled = true;
    };
  }, [canvas]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener("resize", updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === stageRef.current?.parentElement);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = stageRef.current?.parentElement;
        if (target) await target.requestFullscreen();
      }
    } catch {
      // Fullscreen API may be unavailable (e.g. embedded contexts).
    }
  }, []);

  const handleSelectBlock = useCallback(
    (id: string) => {
      onSelectImage?.(id);
    },
    [onSelectImage],
  );

  const swapPhotos = useCallback(
    (from: number, to: number) => {
      if (!onSwapImages || from === to) return;
      if (
        from < 0 ||
        to < 0 ||
        from >= images.length ||
        to >= images.length
      ) {
        return;
      }
      const a = images[from];
      const b = images[to];
      onSwapImages(from, to);
      if (a && b) {
        setAnnouncement(
          `Swapped photo ${from + 1} (${a.file.name}) with photo ${
            to + 1
          } (${b.file.name}).`,
        );
      }
    },
    [images, onSwapImages],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      swapPhotos(Number(active.id), Number(over.id));
    },
    [swapPhotos],
  );

  const hasCanvas = Boolean(canvas && dataUrl);
  const aspect = canvas ? canvas.width / Math.max(1, canvas.height) : 1;
  const padding = 32;
  const availableW = Math.max(1, stageSize.width - padding);
  const availableH = Math.max(1, stageSize.height - padding);
  let fitW = availableW;
  let fitH = availableW / aspect;
  if (fitH > availableH) {
    fitH = availableH;
    fitW = availableH * aspect;
  }
  const displayW = Math.max(1, fitW * zoom);
  const displayH = Math.max(1, fitH * zoom);

  const canvasWidth = canvas?.width ?? 1;
  const canvasHeight = canvas?.height ?? 1;
  const containerClass = isFullscreen
    ? "fixed inset-0 z-[100] flex flex-col gap-2 bg-[color:var(--theme-background)] p-3"
    : "flex flex-col gap-2";

  return (
    <div className={containerClass}>
      <div className="sr-only" aria-live="polite" role="status">
        {announcement}
      </div>
      {/* Preview toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs opacity-55">
          Drag photos to swap · Click a photo to select · Arrow keys swap the
          selected photo
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            disabled={zoom <= 0.5}
            onClick={() =>
              setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))
            }
            className="flex h-8 w-8 items-center justify-center rounded-full border border-current/15 text-base transition hover:bg-white/10 disabled:opacity-30"
          >
            −
          </button>
          <span
            className="min-w-12 text-center font-mono text-xs opacity-70"
            title="Zoom relative to fit-to-screen"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={zoom >= 4}
            onClick={() =>
              setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))
            }
            className="flex h-8 w-8 items-center justify-center rounded-full border border-current/15 text-base transition hover:bg-white/10 disabled:opacity-30"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-pressed={zoom === 1}
            title="Fit to screen"
            className={[
              "rounded-full border px-3 py-1.5 text-xs transition",
              zoom === 1
                ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                : "border-current/15 hover:bg-white/10",
            ].join(" ")}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            className="rounded-full border border-current/15 px-3 py-1.5 text-xs transition hover:bg-white/10"
          >
            {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          </button>
        </div>
      </div>

      {/* Workspace */}
      <div
        ref={stageRef}
        aria-busy={isPreviewLoading}
        className={[
          "preview-checkerboard relative overflow-auto rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)]",
          isFullscreen
            ? "min-h-0 flex-1 rounded-none border-0"
            : "h-[360px] sm:h-[480px] lg:h-[min(58vh,620px)]",
        ].join(" ")}
      >
        {hasCanvas ? (
          <div className="flex min-h-full w-max min-w-full items-center justify-center p-4">
            <div
              className="relative shrink-0 overflow-hidden rounded-sm shadow-xl"
              style={{ width: displayW, height: displayH }}
              onClick={() => onSelectImage?.(null)}
            >
              <Image
                src={dataUrl!}
                alt="Collage preview"
                fill
                unoptimized
                sizes="(min-width: 1280px) 700px, 100vw"
                className="pointer-events-none select-none object-contain"
                draggable={false}
              />
              {canvas && blocks.length > 0 && (
                <DndContext
                  sensors={sensors}
                  onDragEnd={handleDragEnd}
                >
                  <div className="absolute inset-0">
                    {blocks.map((block) => {
                      const photo = images[block.imageIndex];
                      if (!photo) return null;
                      return (
                        <PreviewBlock
                          key={photo.id}
                          block={block}
                          canvasWidth={canvasWidth}
                          canvasHeight={canvasHeight}
                          photo={photo}
                          selected={selectedImageId === photo.id}
                          imageCount={images.length}
                          onSelect={handleSelectBlock}
                          onRemove={onRemoveImage}
                          onSwap={swapPhotos}
                        />
                      );
                    })}
                  </div>
                </DndContext>
              )}
            </div>
          </div>
        ) : isPreviewLoading ? (
          <div className="flex h-full min-h-[200px] items-center justify-center">
            <svg
              className="h-8 w-8 animate-spin text-[color:var(--theme-accent)]"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-label="Loading preview"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          </div>
        ) : (
          <div className="flex h-full min-h-[200px] items-center justify-center p-6">
            <div className="text-center">
              <p className="font-display text-xl opacity-50">{label}</p>
              <p className="mt-1 text-xs opacity-40">
                Your collage preview will appear here.
              </p>
            </div>
          </div>
        )}

        {/* Progress overlay while exporting */}
        {isGenerating && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/50">
            <span className="mb-3 text-lg font-semibold text-white">
              Rendering…
            </span>
            <div
              className="h-2 w-48 rounded-full bg-white/30"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[color:var(--theme-accent)] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="mt-2 text-sm text-white/80">{progress}%</span>
          </div>
        )}
      </div>
    </div>
  );
});
