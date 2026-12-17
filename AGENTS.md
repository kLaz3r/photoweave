# PhotoWeave — Agent Instructions

## Setup & Commands

- **Package manager**: `pnpm` only (enforced: `pnpm@10.0.0`)
- **Install**: `pnpm install`
- **Dev server**: `pnpm dev` (Next.js + Turbopack on `localhost:3000`)
- **Full check**: `pnpm check` (runs `next lint` then `tsc --noEmit`)
- **Lint only**: `pnpm lint`, fix: `pnpm lint:fix`
- **Format**: `pnpm format:write` (Prettier + Tailwind plugin)
- **Typecheck**: `pnpm typecheck`
- **Test**: `pnpm test` (Vitest unit tests for layouts, color/dimension helpers, face-crop math)
- **E2E smoke test**: `pnpm test:e2e` (Playwright; run `pnpm exec playwright install chromium` first)
- **Build**: `pnpm build`
- **Env**: No environment variables are required — the app runs entirely client-side with no `.env` file.

## Architecture

- **T3 Stack**: Next.js 15 (App Router), React 19, Tailwind CSS 4, TypeScript
- **Path alias**: `~/` → `src/`
- **All image processing is client-side only** — images never leave the browser. Web Workers render collages off the main thread (`src/lib/collage/collage-worker.ts`), with main-thread fallback when `OffscreenCanvas` is unavailable.
- **Storage**: All logic is client-side canvas rendering. Optional project save uses browser IndexedDB (`src/lib/collage/project-store.ts`); template favorites/style presets use localStorage (`src/lib/collage/template-prefs.ts`). There is no server-side database.
- **Entrypoints**:
  - Landing page: `src/app/page.tsx`
  - Collage editor: `src/app/collage/page.tsx`
  - Root layout: `src/app/layout.tsx`
- **Core runtime files** (modify with care):
  - `src/hooks/useCollage.ts` — central orchestration hook
  - `src/lib/collage/collage-generator.ts` — main rendering pipeline
  - `src/lib/collage/worker-bridge.ts` — worker lifecycle + fallback
  - `src/lib/collage/layouts/masonry.ts` + `grid.ts` — layout algorithms
  - `src/lib/theme.ts` — Zustand theme store (`useThemeStore`)
- Theme uses `data-theme` attribute on `<html>` + CSS variables (see `src/styles/globals.css`).

## Conventions

- **`verbatimModuleSyntax`** is enabled → all type-only imports MUST use `import type`. ESLint enforces `consistent-type-imports` with `fixStyle: "inline-type-imports"`.
- **`noUncheckedIndexedAccess`** is enabled → array/record index access returns `T | undefined`.
- Prettier config uses the Tailwind CSS plugin only (default Prettier style).
- `.npmrc` hoists `*eslint*` and `*prettier*` patterns for `pnpm`.
- All client components are `"use client"` at the top of the file.
- Kebab-case for non-component files, PascalCase for component files. (Some files in `lib/` diverge — check neighbors before adding new ones.)

## Gotchas

- `.next` is gitignored and in the ESLint ignores list. Clear it (`rm -rf .next`) if you get stale build errors.
- `next-env.d.ts` is gitignored and auto-generated — don't create it manually.
- Husky is installed but **no `.husky/` hooks are configured** — pre-commit hooks won't run.
