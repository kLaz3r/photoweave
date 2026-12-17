# PhotoWeave

PhotoWeave turns a set of photos into a finished collage right in the browser. Choose a layout, print or digital dimensions, spacing, background, shadows, face-aware cropping, and text overlays, then export a full-resolution PNG, JPEG or WebP. **All image processing is client-side — photos never leave the device.**

## Quick start

Requires Node.js 20+ and pnpm 10 (`packageManager` is pinned in `package.json`).

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

No `.env` file is required — the app runs entirely in the browser with no server-side configuration.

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

## How it works

- **Editor** — `/collage` (`src/app/collage/page.tsx`) orchestrates upload, layout configuration, preview and export through `src/hooks/useCollage.ts`.
- **Rendering** — `src/lib/collage/collage-generator.ts` packs image blocks using a layout algorithm and renders them onto a canvas. Layouts live in `src/lib/collage/layouts/` (`masonry`, `grid`, `scattered`, `centered`, `spiral`).
- **Preview vs export** — both use the same rendering pipeline in a Web Worker (`collage-worker.ts` + `worker-bridge.ts`) when `OffscreenCanvas` is available, with a main-thread fallback. Previews render at a max edge of 500 px and are encoded as WebP; exports render at full resolution with progress reporting and cancellation.
- **Face-aware cropping** — MediaPipe runs on the main thread to detect faces once per image. Face boxes are cached (and evicted when photos are removed) and passed to the worker for cropping. The runtime, WASM loaders and model are self-hosted under `public/mediapipe/`, so no third-party CDN requests are made; the feature requires WebGL.
- **Image operations** — `image-processing.ts` (resize, border trimming), `face-crop.ts` (face-centred crop), `text-overlay.ts`, `shadow.ts`, `color-utils.ts`.
- **State** — Zustand for theme (`src/lib/theme.ts`); undo/redo history is handled by `src/hooks/useUndoRedo.ts`. Decoded `ImageBitmap`s are tracked and closed as soon as they are dropped from current state and history. Projects can be saved locally in IndexedDB or exported/imported as JSON files (`src/lib/collage/project-store.ts`). Template favorites, recents and style presets live in localStorage (`src/lib/collage/template-prefs.ts`).

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand, Motion, react-dropzone, dnd-kit, MediaPipe Tasks Vision. There is no server-side database — all processing and storage are local to the browser.

## Project structure

```
src/
  app/              routes: landing page, /collage, /about
  components/       layout, landing sections, collage controls/canvas
  hooks/            useCollage, useUndoRedo, useFaceDetector, useTemplatePrefs
  lib/collage/      rendering pipeline, layouts, image processing, worker,
                    project store, template preferences
  lib/seo.ts        site metadata constants
  styles/           Tailwind entry + theme CSS variables
public/mediapipe/   self-hosted MediaPipe runtime, WASM loaders and face model
```

## Deployment

`pnpm build && pnpm start`, or deploy to any platform supporting Next.js. No environment variables are required.

## Notes

- `docs/` contains older design notes; ignore references to the removed database scaffolding.
- `pnpm check` runs `next lint`, which is deprecated in newer Next.js versions; scripts can be migrated to the ESLint CLI when upgrading.
