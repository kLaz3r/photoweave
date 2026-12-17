"use client";

import { useMemo, useState } from "react";
import type { CollageConfig } from "~/lib/collage/config";
import type { GridInfo } from "~/lib/collage/layouts/grid";
import {
  TEMPLATE_CATEGORIES,
  TEMPLATES,
  applyTemplatePatch,
  filterTemplates,
  getAlternativeTemplate,
  getTemplate,
  getTemplateSuggestions,
  type TemplateCategory,
  type TemplateDefinition,
} from "~/lib/collage/templates";
import { effectiveDimensions } from "~/lib/collage/dimensions";
import { useTemplatePrefs } from "~/hooks/useTemplatePrefs";
import { GridOptimization } from "./GridOptimization";
import { StepIntro } from "./StepIntro";
import { TemplateThumbnail } from "./TemplateThumbnail";
import { primaryButtonClass, secondaryButtonClass } from "./step-styles";

type LibraryCategory = "all" | "favorites" | "recent" | TemplateCategory;

interface LayoutStepProps {
  config: CollageConfig;
  updateConfig: (patch: Partial<CollageConfig>) => void;
  imageCount: number;
  gridInfo: GridInfo | null;
  onAddPhotos: () => void;
  onRemovePhotos: (count: number) => void;
  onShuffle: () => void;
  onBack: () => void;
  onNext: () => void;
}

function TemplateCard({
  template,
  imageCount,
  aspect,
  active,
  favorite,
  onToggleFavorite,
  onClick,
  compact = false,
}: {
  template: TemplateDefinition;
  imageCount: number;
  aspect: number;
  active: boolean;
  favorite: boolean;
  onToggleFavorite: () => void;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <div className="relative flex">
      <button
        type="button"
        aria-pressed={active}
        aria-label={`${template.name} — ${template.description} Recommended: ${template.recommendedPhotos} photos.`}
        onClick={onClick}
        className={[
          "flex w-full flex-col gap-2 rounded-2xl border p-2.5 text-left transition-all",
          active
            ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 shadow-sm"
            : "border-[color:color-mix(in_oklch,var(--theme-text)_15%,transparent)] hover:-translate-y-0.5 hover:border-[color:color-mix(in_oklch,var(--theme-accent)_50%,transparent)] hover:bg-white/5",
        ].join(" ")}
      >
        <div
          className={[
            "relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_80%,transparent)] p-1.5",
            compact ? "h-20" : "h-24",
          ].join(" ")}
        >
          <span className="flex h-full max-w-full items-center justify-center">
            <TemplateThumbnail
              template={template}
              imageCount={imageCount}
              aspect={aspect}
            />
          </span>
          <span
            className={[
              "absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full border text-[9px]",
              active
                ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)] text-white"
                : "border-current/20 bg-[color:var(--theme-background)]/70 opacity-40",
            ].join(" ")}
            aria-hidden
          >
            {active ? "✓" : ""}
          </span>
        </div>
        <span className="font-display text-sm leading-tight sm:text-base">
          {template.name}
        </span>
        {!compact && (
          <span className="text-[11px] leading-relaxed opacity-60">
            {template.description}
          </span>
        )}
        <span className="mt-auto text-[10px] font-medium tracking-wide uppercase opacity-45">
          {template.recommendedPhotos} photos recommended
        </span>
      </button>
      <button
        type="button"
        aria-pressed={favorite}
        aria-label={
          favorite
            ? "Remove this template from favorites"
            : "Add this template to favorites"
        }
        title={`${favorite ? "Unfavorite" : "Favorite"} ${template.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite();
        }}
        className={[
          "absolute top-3 left-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border text-xs backdrop-blur-sm transition",
          favorite
            ? "border-amber-400/60 bg-amber-400/20 text-amber-500"
            : "border-current/15 bg-[color:var(--theme-background)]/70 opacity-60 hover:opacity-100",
        ].join(" ")}
      >
        {favorite ? "★" : "☆"}
      </button>
    </div>
  );
}

export function LayoutStep({
  config,
  updateConfig,
  imageCount,
  gridInfo,
  onAddPhotos,
  onRemovePhotos,
  onShuffle,
  onBack,
  onNext,
}: LayoutStepProps) {
  const [category, setCategory] = useState<LibraryCategory>("all");
  const [search, setSearch] = useState("");
  const { prefs, loaded, toggleFavorite, recordRecent } = useTemplatePrefs();
  const favoriteIds = new Set(prefs.favorites);

  const activeTemplate = getTemplate(config.templateId);
  const dims = effectiveDimensions(config);
  const canvasAspect = dims.w / Math.max(1, dims.h);
  const displayCount =
    imageCount > 0 ? imageCount : activeTemplate.recommendedPhotos;
  const activeAspect = activeTemplate.fixedAspect
    ? activeTemplate.aspect
    : canvasAspect;

  const filtered = useMemo(() => {
    if (category !== "favorites" && category !== "recent") {
      return filterTemplates(category, search);
    }
    const ids = category === "favorites" ? prefs.favorites : prefs.recents;
    const order = new Map(ids.map((id, index) => [id, index]));
    const query = search.trim().toLowerCase();
    return TEMPLATES.filter((template) => {
      if (!order.has(template.id)) return false;
      if (!query) return true;
      return (
        template.name.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query) ||
        template.category.toLowerCase().includes(query)
      );
    }).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [category, search, prefs.favorites, prefs.recents]);
  const suggestions = useMemo(
    () =>
      imageCount >= 2
        ? getTemplateSuggestions(imageCount, canvasAspect)
        : [],
    [imageCount, canvasAspect],
  );
  const alternative = getAlternativeTemplate(activeTemplate, imageCount);
  const outOfRange =
    imageCount > 0 &&
    (imageCount < activeTemplate.minPhotos ||
      imageCount > activeTemplate.maxPhotos);

  const applyTemplate = (template: TemplateDefinition) => {
    recordRecent(template.id);
    updateConfig(applyTemplatePatch(template));
  };

  return (
    <div>
      <StepIntro
        number="02"
        title="Choose a template"
        description="Browse professionally designed layouts and occasion presets. Templates adapt automatically to your photo count."
      />

      {/* Selected template larger preview */}
      <section
        aria-labelledby="selected-template-heading"
        className="mb-5 rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-accent)_40%,transparent)] bg-[color:var(--theme-accent)]/5 p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="preview-checkerboard flex h-40 w-full shrink-0 items-center justify-center rounded-xl border border-current/10 p-2 sm:w-44">
            <TemplateThumbnail
              template={activeTemplate}
              imageCount={displayCount}
              aspect={activeAspect}
              config={config}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold tracking-wide uppercase opacity-45">
                  Selected template
                </p>
                <h3
                  id="selected-template-heading"
                  className="font-display text-xl"
                >
                  {activeTemplate.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={onShuffle}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5"
                title="Shuffle photo arrangement while keeping this template and your settings"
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
                  aria-hidden
                >
                  <polyline points="16 3 21 3 21 8" />
                  <line x1="4" y1="20" x2="21" y2="3" />
                  <polyline points="21 16 21 21 16 21" />
                  <line x1="15" y1="15" x2="21" y2="21" />
                  <line x1="4" y1="4" x2="9" y2="9" />
                </svg>
                Shuffle
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed opacity-65">
              {activeTemplate.description}
            </p>
            <p className="mt-2 text-[11px] opacity-55">
              Recommended: {activeTemplate.recommendedPhotos} photos · Supports{" "}
              {activeTemplate.minPhotos}–{activeTemplate.maxPhotos} photos
              {imageCount > 0 ? ` · You have ${imageCount}` : ""}
            </p>
            {outOfRange && (
              <div className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-400">
                <p>
                  Your {imageCount} photos are outside this template&apos;s
                  suggested range ({activeTemplate.minPhotos}–
                  {activeTemplate.maxPhotos}). Slots will adapt automatically
                  {alternative && alternative.id !== activeTemplate.id
                    ? ", or try a template designed for this count."
                    : "."}
                </p>
                {alternative && alternative.id !== activeTemplate.id && (
                  <button
                    type="button"
                    onClick={() => applyTemplate(alternative)}
                    className="mt-1.5 rounded-full border border-current/20 px-3 py-1 text-xs font-medium transition hover:bg-white/10"
                  >
                    Switch to {alternative.name}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Automatic suggestions */}
      {suggestions.length > 0 && (
        <section className="mb-5" aria-labelledby="suggestions-heading">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3
              id="suggestions-heading"
              className="text-xs font-semibold tracking-wide uppercase opacity-55"
            >
              Suggested for {imageCount} photos
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {suggestions.map(({ role, template }) => (
              <div key={role} className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold tracking-wide text-[color:var(--theme-accent)] uppercase">
                  {role}
                </span>
                <TemplateCard
                  template={template}
                  imageCount={imageCount}
                  aspect={
                    template.fixedAspect ? template.aspect : canvasAspect
                  }
                  active={config.templateId === template.id}
                  favorite={favoriteIds.has(template.id)}
                  onToggleFavorite={() => toggleFavorite(template.id)}
                  onClick={() => applyTemplate(template)}
                  compact
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Library filters */}
      <section aria-labelledby="template-library-heading">
        <h3
          id="template-library-heading"
          className="mb-2 text-xs font-semibold tracking-wide uppercase opacity-55"
        >
          Template library{" "}
          <span className="font-normal normal-case opacity-70">
            ({filtered.length} of {TEMPLATES.length})
          </span>
        </h3>

        <div className="mb-3 flex flex-col gap-2">
          <label className="relative block">
            <span className="sr-only">Search templates</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="w-full rounded-full border border-[color:color-mix(in_oklch,var(--theme-text)_20%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-4 py-2 text-sm backdrop-blur-sm"
            />
          </label>
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Template categories"
          >
            {TEMPLATE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat.id)}
                  className={[
                    "rounded-full border px-3 py-1.5 text-xs transition",
                    active
                      ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                      : "border-current/15 hover:bg-white/5",
                  ].join(" ")}
                >
                  {cat.label}
                </button>
              );
            })}
            {loaded && prefs.favorites.length > 0 && (
              <button
                type="button"
                aria-pressed={category === "favorites"}
                onClick={() => setCategory("favorites")}
                className={[
                  "rounded-full border px-3 py-1.5 text-xs transition",
                  category === "favorites"
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-current/15 hover:bg-white/5",
                ].join(" ")}
              >
                ★ Favorites ({prefs.favorites.length})
              </button>
            )}
            {loaded && prefs.recents.length > 0 && (
              <button
                type="button"
                aria-pressed={category === "recent"}
                onClick={() => setCategory("recent")}
                className={[
                  "rounded-full border px-3 py-1.5 text-xs transition",
                  category === "recent"
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]"
                    : "border-current/15 hover:bg-white/5",
                ].join(" ")}
              >
                Recent
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-xl border border-current/10 p-4 text-center text-sm opacity-60">
            {search
              ? `No templates match “${search}”.`
              : category === "favorites"
                ? "No favorite templates yet — tap the star on any template."
                : category === "recent"
                  ? "Recently used templates will appear here."
                  : "No templates in this category."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filtered.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                imageCount={
                  imageCount > 0 ? imageCount : template.recommendedPhotos
                }
                aspect={
                  template.fixedAspect ? template.aspect : canvasAspect
                }
                active={config.templateId === template.id}
                favorite={favoriteIds.has(template.id)}
                onToggleFavorite={() => toggleFavorite(template.id)}
                onClick={() => applyTemplate(template)}
              />
            ))}
          </div>
        )}
      </section>

      {["classic-2x2", "perfect-3x3", "photo-wall", "instagram-post"].includes(
        activeTemplate.id,
      ) &&
        imageCount >= 2 && (
          <div className="mt-4">
            <GridOptimization
              gridInfo={gridInfo}
              onAddPhotos={onAddPhotos}
              onRemovePhotos={onRemovePhotos}
            />
          </div>
        )}

      {imageCount < 2 && (
        <p className="mt-4 text-xs text-amber-500 sm:text-sm">
          Add at least 2 photos in step 01 to preview and export a collage.
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-current/10 pt-5">
        <button type="button" onClick={onBack} className={secondaryButtonClass}>
          ← Back
        </button>
        <button type="button" onClick={onNext} className={primaryButtonClass}>
          Continue to customize →
        </button>
      </div>
    </div>
  );
}
