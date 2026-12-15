# PhotoWeave

PhotoWeave turns a set of photos into a finished collage right in the browser. Choose a layout, print or digital dimensions, spacing, background, shadows, face-aware cropping, and text overlays, then export a full-resolution PNG or JPEG. **All image processing is client-side — photos never leave the device.**

## Quick start

Requires Node.js 20+ and pnpm 10 (`packageManager` is pinned in `package.json`).

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

No `.env` file is required for the collage app. Optional environment variables are documented in `.env.example`; the Drizzle database layer is currently unused by the app.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Next.js dev server with Turbopack |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm check` | `next lint` + `tsc --noEmit` |
| `pnpm lint` / `pnpm lint:fix` | ESLint via Next.js |
| `pnpm typecheck` | TypeScript check |
| `pnpm format:check` / `pnpm format:write` | Prettier |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright browser tests (`pnpm exec playwright install chromium` first) |
| `pnpm db:*` | Drizzle database scripts (not used by the app yet) |

## How it works

- **Editor** — `/collage` (`src/app/collage/page.tsx`) orchestrates upload, layout configuration, preview and export through `src/hooks/useCollage.ts`.
- **Rendering** — `src/lib/collage/collage-generator.ts` packs image blocks using a layout algorithm and renders them onto a canvas. Layouts live in `src/lib/collage/layouts/` (`masonry`, `grid`, `scattered`, `centered`, `spiral`).
- **Preview vs export** — both use the same rendering pipeline. Preview renders at a max edge of 500 px on the main thread; export renders at full resolution in a Web Worker (`collage-worker.ts` + `worker-bridge.ts`) when `OffscreenCanvas` is available, with a main-thread fallback.
- **Face-aware cropping** — MediaPipe (`@mediapipe/tasks-vision`) runs on the main thread to detect faces once per image. Face boxes are cached and passed to the worker for cropping. The WASM runtime and model are loaded from a pinned CDN on first use; this feature requires a network connection.
- **Image operations** — `image-processing.ts` (resize, border trimming), `face-crop.ts` (face-centred crop), `text-overlay.ts`, `shadow.ts`, `color-utils.ts`.
- **State** — Zustand for theme (`src/lib/theme.ts`); undo/redo history is handled by `src/hooks/useUndoRedo.ts`. Decoded `ImageBitmap`s are tracked and closed on unmount.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand, Motion, react-dropzone, dnd-kit, MediaPipe Tasks Vision. Drizzle ORM + PostgreSQL scaffolding exists under `src/server/db/` but is not wired into the app.

## Project structure

```
src/
  app/              routes: landing page, /collage, /about
  components/       layout, landing sections, collage controls/canvas
  hooks/            useCollage, useUndoRedo, useFaceDetector
  lib/collage/      rendering pipeline, layouts, image processing, worker
  lib/seo.ts        site metadata constants
  server/db/        unused Drizzle schema/connection
  styles/           Tailwind entry + theme CSS variables
```

## Deployment

`pnpm build && pnpm start`, or deploy to any platform supporting Next.js. Set `SKIP_ENV_VALIDATION=1` during Docker/CI builds only if you do not want runtime env validation.

## Notes

- `docs/` contains older design notes; `api-reference.md` describes a separate Python/FastAPI backend that is **not** part of this repository.
- `pnpm check` runs `next lint`, which is deprecated in newer Next.js versions; scripts can be migrated to the ESLint CLI when upgrading.
