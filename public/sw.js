// PhotoWeave offline service worker.
// The app is fully client-side, so after the first visit the shell and all
// fetched assets can be served offline. Bump CACHE_NAME when changing the
// precache list (hashed Next.js chunks are cached at runtime).
const CACHE_NAME = "photoweave-v1";
const APP_SHELL = [
  "/",
  "/collage",
  "/about",
  "/privacy",
  "/terms",
  "/site.webmanifest",
  "/photoweave-logo.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const CACHEABLE_ASSET_RE =
  /\.(?:js|mjs|css|woff2?|png|jpe?g|webp|avif|svg|ico|wasm|tflite)$/i;

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: network first with cache fallback so fresh deploys are picked
  // up, but offline visitors can still open any cached route.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const fallback =
            (await caches.match("/collage")) ?? (await caches.match("/"));
          return fallback ?? Response.error();
        }),
    );
    return;
  }

  // Static assets (including hashed Next.js chunks and self-hosted MediaPipe
  // runtime/model): serve from cache and refresh in the background.
  if (
    url.pathname.startsWith("/_next/static/") ||
    CACHEABLE_ASSET_RE.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy))
                .catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached ?? network;
      }),
    );
  }
});
