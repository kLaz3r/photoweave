export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

/**
 * Create a 2D canvas in either a browser main thread or a Web Worker.
 * Prefers OffscreenCanvas when available, otherwise falls back to a DOM canvas.
 */
export function createCanvas(width: number, height: number): AnyCanvas {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));

  if (typeof OffscreenCanvas !== "undefined") {
    try {
      return new OffscreenCanvas(w, h);
    } catch {
      // Fall through to DOM canvas (some environments expose a stub).
    }
  }

  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  throw new Error("No 2D canvas implementation is available in this environment");
}

/**
 * Get a 2D context from either canvas type, typed as the DOM context because
 * every method used in this codebase is shared between the two interfaces.
 */
export function get2dContext(
  canvas: AnyCanvas,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", options);
  if (!ctx) {
    throw new Error("Could not acquire a 2D rendering context");
  }
  return ctx as CanvasRenderingContext2D;
}
