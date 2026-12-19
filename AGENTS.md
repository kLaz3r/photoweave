# PhotoWeave — Agent Instructions

## Setup & Commands

- **Package manager**: `pnpm` only (enforced: `pnpm@10.0.0`)
- **Install**: `pnpm install`
- **Dev server**: `pnpm dev` (Next.js + Turbopack on `localhost:3000`)
- **Full check**: `pnpm check` (`eslint .` then `tsc --noEmit`)
- **Lint only**: `pnpm lint`, fix: `pnpm lint:fix` (ESLint CLI with flat config)
- **Format**: `pnpm format:write` (Prettier + Tailwind plugin)
- **Typecheck**: `pnpm typecheck`
- **Unused-code check**: `pnpm knip` (entry points configured in `knip.json`)
- **Test**: `pnpm test` (Vitest unit tests for layouts, color/dimension helpers, face-crop math, stores)
- **E2E smoke test**: `pnpm test:e2e` (Playwright; projects: chromium, firefox, webkit; run `pnpm exec playwright install` first)
- **Build**: `pnpm build`
- **Env**: No environment variables are required — the app runs entirely client-side with no `.env` file. Optional canonical URL overrides are documented in `.env.example`.

## Architecture

- **T3 Stack**: Next.js 15.5 (App Router), React 19, Tailwind CSS 4, TypeScript
- **Path alias**: `~/` → `src/`
- **All image processing is client-side only** — images never leave the browser. Web Workers render collages off the main thread (`src/lib/collage/collage-worker.ts`), with main-thread fallback when `OffscreenCanvas` is unavailable.
- **Storage**: All logic is client-side canvas rendering. Optional project save uses browser IndexedDB (`src/lib/collage/project-store.ts`); template favorites/style presets use localStorage (`src/lib/collage/template-prefs.ts`). There is no server-side database.
- **Offline**: `public/sw.js` (registered by `src/components/ServiceWorkerRegistrar.tsx` in production only) caches the app shell and runtime assets. Bump `CACHE_NAME` when changing the precache list.
- **Entrypoints**:
  - Landing page: `src/app/page.tsx`
  - Collage editor: `src/app/collage/page.tsx` (steps after upload and crop dialog are `next/dynamic` loaded)
  - Privacy / terms: `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`
  - Error boundaries: `src/app/error.tsx`, `src/app/not-found.tsx`
  - Root layout: `src/app/layout.tsx`
- **Core runtime files** (modify with care):
  - `src/hooks/useCollage.ts` — orchestration hook; composes `useImageLoader`, `usePreviewRenderer`, `useCollageExport`
  - `src/lib/collage/collage-generator.ts` — main rendering pipeline
  - `src/lib/collage/worker-bridge.ts` — worker lifecycle + fallback
  - `src/lib/collage/layouts/masonry.ts` + `grid.ts` — layout algorithms
  - `src/lib/theme.ts` — Zustand theme store (`useThemeStore`)
- Theme uses `data-theme` attribute on `<html>` + CSS variables (see `src/styles/globals.css`).
- Face detection assets are self-hosted under `public/mediapipe/`; keep it free of third-party CDN requests.

## Conventions

- **`verbatimModuleSyntax`** is enabled → all type-only imports MUST use `import type`. ESLint enforces `consistent-type-imports` with `fixStyle: "inline-type-imports"`.
- **`noUncheckedIndexedAccess`** is enabled → array/record index access returns `T | undefined`.
- Prettier config uses the Tailwind CSS plugin only (default Prettier style).
- `.npmrc` hoists `*eslint*` and `*prettier*` patterns for `pnpm`.
- All client components are `"use client"` at the top of the file.
- Kebab-case for non-component files, PascalCase for component files. (Some files in `lib/` diverge — check neighbors before adding new ones.)
- `package.json` `pnpm.overrides` pins patched transitive `postcss`, `nanoid` and `source-map-js` so `pnpm audit --prod --audit-level=high` stays clean — check before removing.

## Gotchas

- `.next` is gitignored and in the ESLint ignores list. Clear it (`rm -rf .next`) if you get stale build errors.
- `next-env.d.ts` is gitignored and auto-generated — don't create it manually.
- Husky is installed but **no `.husky/` hooks are configured** — pre-commit hooks won't run.
- `docs/` was removed in favour of this file and `README.md`; avoid re-adding drifting design notes.
- JSON-LD is emitted as plain `<script type="application/ld+json">` tags in `layout.tsx` (no `next/script` needed).
