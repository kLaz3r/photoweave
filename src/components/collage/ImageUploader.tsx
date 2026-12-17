"use client";

import Image from "next/image";
import { memo, useCallback, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import {
  DndContext,
  type DragEndEvent,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface ImageUploaderProps {
  images: Array<{ previewUrl: string; id: string; size?: number }>;
  uploadProgress?: { completed: number; total: number } | null;
  onFiles: (files: File[]) => void;
  onReplace: (files: File[]) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onShuffle: () => void;
  onSortChronologically: () => void;
  onReorder: (from: number, to: number) => void;
}

function SortableThumbnail({
  id,
  index,
  previewUrl,
  onRemove,
}: {
  id: string;
  index: number;
  previewUrl: string;
  onRemove: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative aspect-square overflow-hidden rounded-md bg-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)]"
    >
      <button
        type="button"
        className="absolute top-0 left-0 z-10 flex h-5 w-5 items-center justify-center rounded-br-md bg-black/50 text-white/60 transition hover:text-white/90"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <circle cx="8" cy="4" r="2" />
          <circle cx="16" cy="4" r="2" />
          <circle cx="8" cy="12" r="2" />
          <circle cx="16" cy="12" r="2" />
          <circle cx="8" cy="20" r="2" />
          <circle cx="16" cy="20" r="2" />
        </svg>
      </button>
      <Image
        src={previewUrl}
        alt={`Photo ${index + 1} thumbnail`}
        fill
        sizes="80px"
        className="object-cover"
        unoptimized
      />
      <button
        type="button"
        aria-label={`Remove image ${index + 1}`}
        className="absolute top-1 right-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-xs text-white hover:bg-black/90"
        onClick={(e) => {
          e.stopPropagation();
          onRemove(id);
        }}
      >
        &times;
      </button>
    </div>
  );
}

export const ImageUploader = memo(function ImageUploader({
  images,
  uploadProgress,
  onFiles,
  onReplace,
  onRemove,
  onClear,
  onShuffle,
  onSortChronologically,
  onReorder,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const appendModeRef = useRef(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
  );

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      onFiles(acceptedFiles);
    },
    [onFiles],
  );

  const isProcessing = Boolean(uploadProgress);
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: isProcessing,
    accept: {
      "image/*": [
        ".jpg",
        ".jpeg",
        ".png",
        ".gif",
        ".bmp",
        ".webp",
        ".tiff",
        ".tif",
        ".heic",
        ".heif",
      ],
    },
    minSize: 0,
  });

  const handlePickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const append = appendModeRef.current;
    appendModeRef.current = false;
    if (files.length) {
      if (append) onFiles(files);
      else onReplace(files);
    }
    e.target.value = "";
  };

  const handlePickAndReplace = () => {
    if (
      images.length > 0 &&
      !window.confirm(
        `Replace your current ${images.length} ${
          images.length === 1 ? "photo" : "photos"
        }? You can undo this change afterwards.`,
      )
    ) {
      return;
    }
    appendModeRef.current = false;
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.click();
  };

  const handlePickAndAppend = () => {
    appendModeRef.current = true;
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.click();
  };

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIndex = images.findIndex((img) => img.id === active.id);
      const newIndex = images.findIndex((img) => img.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      onReorder(oldIndex, newIndex);
    },
    [images, onReorder],
  );

  const totalBytes = images.reduce((sum, img) => sum + (img.size ?? 0), 0);
  const totalMB = totalBytes / (1024 * 1024);
  const sortableIds = images.map((img) => img.id);

  return (
    <div className="flex flex-col gap-4">
      {/* Drop zone */}
      <div
        {...getRootProps({
          role: "button",
          "aria-label": "Upload photos by dropping files here",
        })}
        aria-busy={isProcessing}
        className={[
          "flex min-h-40 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed p-6 transition-colors",
          isProcessing ? "cursor-wait opacity-60" : "",
          isDragActive
            ? "border-[color:var(--theme-primary)] bg-[color:var(--theme-primary)]/10"
            : "border-[color:color-mix(in_oklch,var(--theme-text)_25%,transparent)]",
        ].join(" ")}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={handlePickFiles}
        />
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="text-lg opacity-85">
            {isDragActive ? "Drop photos here" : "Drag your photos here"}
          </span>
          {!isDragActive && (
            <span className="text-xs opacity-55">
              JPG, PNG, WebP, GIF and BMP · HEIC/HEIF depends on browser support
            </span>
          )}
        </div>
      </div>

      {/* Buttons */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={isProcessing}
          className="w-full rounded-full bg-[color:var(--theme-primary)]/80 px-6 py-3 text-lg font-semibold text-white transition hover:bg-[color:var(--theme-primary)] disabled:cursor-wait disabled:opacity-60"
          onClick={handlePickAndReplace}
        >
          Choose photos
        </button>
        <button
          type="button"
          disabled={isProcessing}
          className="w-full rounded-full border border-current/20 px-6 py-2 text-base transition hover:bg-white/5 disabled:cursor-wait disabled:opacity-60"
          onClick={handlePickAndAppend}
        >
          + Add More Photos
        </button>
      </div>

      {uploadProgress && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Processing photos"
          className="rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-accent)_35%,transparent)] bg-[color:var(--theme-accent)]/5 p-3"
        >
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="opacity-75">Processing photos…</span>
            <span className="font-mono opacity-60">
              {uploadProgress.completed} / {uploadProgress.total}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-current/10">
            <div
              className="h-full rounded-full bg-[color:var(--theme-accent)] transition-all"
              style={{
                width: `${
                  uploadProgress.total > 0
                    ? Math.round(
                        (uploadProgress.completed / uploadProgress.total) * 100,
                      )
                    : 0
                }%`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] opacity-50">
            Large batches are automatically resized to keep memory usage
            manageable.
          </p>
        </div>
      )}

      {/* Stats */}
      <div className="flex items-center gap-2 text-sm opacity-70">
        <span>
          {images.length} {images.length === 1 ? "photo" : "photos"}
        </span>
        {totalBytes > 0 && <span>· {totalMB.toFixed(1)} MB</span>}
      </div>

      {/* Thumbnails */}
      {images.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs opacity-60">Image Order</span>
            <div className="flex flex-1 gap-2">
              <button
                type="button"
                aria-label="Random order"
                title="Shuffle images in random order"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-current/15 px-3 py-2 text-xs font-medium transition hover:bg-white/5 focus:ring-1 focus:ring-[color:var(--theme-accent)]"
                onClick={onShuffle}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="16 3 21 3 21 8" />
                  <line x1="4" y1="20" x2="21" y2="3" />
                  <polyline points="21 16 21 21 16 21" />
                  <line x1="15" y1="15" x2="21" y2="21" />
                  <line x1="4" y1="4" x2="9" y2="9" />
                </svg>
                Random
              </button>
              <button
                type="button"
                aria-label="Chronological order"
                title="Sort images by date taken"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-current/15 px-3 py-2 text-xs font-medium transition hover:bg-white/5 focus:ring-1 focus:ring-[color:var(--theme-accent)]"
                onClick={onSortChronologically}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="15" y2="18" />
                </svg>
                By Date
              </button>
            </div>
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2">
                {images.map((img, index) => (
                  <SortableThumbnail
                    key={img.id}
                    id={img.id}
                    index={index}
                    previewUrl={img.previewUrl}
                    onRemove={onRemove}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {images.length > 0 && (
        <div className="flex flex-col gap-2">
          {confirmClear ? (
            <div className="flex flex-col gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3">
              <p className="text-sm text-red-400">
                Remove all {images.length} photos?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-full bg-red-500/20 px-4 py-1.5 text-sm font-medium text-red-400 transition hover:bg-red-500/30"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                >
                  Yes, Clear All
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-full border border-current/20 px-4 py-1.5 text-sm transition hover:bg-white/5"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="w-full rounded-full border border-current/20 px-6 py-2 text-base"
              onClick={() => setConfirmClear(true)}
            >
              &times; Clear All
            </button>
          )}
        </div>
      )}
    </div>
  );
});
