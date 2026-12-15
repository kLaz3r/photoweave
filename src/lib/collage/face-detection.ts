/**
 * Face detection using MediaPipe Tasks Vision (dynamically loaded, browser-only).
 * Replaces the Python 4-detector ensemble with a single WASM-based detector.
 */
export interface FaceDetection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  score: number;
}

interface DetectorResult {
  detections: Array<{
    boundingBox?: {
      originX?: number;
      originY?: number;
      width?: number;
      height?: number;
    };
    keypoints?: Array<{ score?: number }>;
    confidence?: number[];
  }>;
}

interface DetectorLike {
  detect(img: HTMLCanvasElement): DetectorResult;
}

interface VisionModule {
  FilesetResolver: {
    forVisionTasks(wasmPath: string): Promise<unknown>;
  };
  FaceDetector: {
    createFromOptions(
      fileset: unknown,
      options: unknown,
    ): Promise<DetectorLike>;
  };
}

const MEDIAPIPE_VERSION = "0.10.35";
const MEDIAPIPE_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

// MediaPipe's WASM runtime routes benign info/warning logs through
// console.error. Next.js's dev overlay treats every console.error as an error,
// so filter these specific diagnostic lines while MediaPipe is running.
const MEDIAPIPE_LOG_RE =
  /^(?:(?:INFO|WARNING):\s*|[IW]\d{4}\s\d{2}:\d{2}:\d{2}|Graph successfully started running\.?$)/;

export function isMediaPipeInfoLog(args: unknown[]): boolean {
  const first = args[0];
  return typeof first === "string" && MEDIAPIPE_LOG_RE.test(first.trim());
}

type ConsoleMethod = "log" | "warn" | "error";

let suppressionDepth = 0;
let savedConsole: Partial<
  Record<ConsoleMethod, (...data: unknown[]) => void>
> = {};

function beginLogSuppression() {
  if (suppressionDepth === 0) {
    const methods: ConsoleMethod[] = ["log", "warn", "error"];
    for (const method of methods) {
      const original = console[method] as (...data: unknown[]) => void;
      savedConsole[method] = original;
      console[method] = (...args: unknown[]) => {
        if (isMediaPipeInfoLog(args)) return;
        original.apply(console, args);
      };
    }
  }
  suppressionDepth++;
}

function endLogSuppression() {
  suppressionDepth = Math.max(0, suppressionDepth - 1);
  if (suppressionDepth === 0) {
    (Object.keys(savedConsole) as ConsoleMethod[]).forEach((method) => {
      const original = savedConsole[method];
      if (original) console[method] = original;
    });
    savedConsole = {};
  }
}

async function withSuppressedMediaPipeLogs<T>(
  fn: () => T | Promise<T>,
): Promise<T> {
  beginLogSuppression();
  try {
    return await fn();
  } finally {
    endLogSuppression();
  }
}

async function createDetector(): Promise<DetectorLike> {
  return withSuppressedMediaPipeLogs(async () => {
    // Load the prebuilt browser bundle from the pinned CDN. Bundling
    // @mediapipe/tasks-vision directly fails under Turbopack because its bundle
    // contains dynamic imports that the bundler cannot statically resolve.
    const moduleUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
    const mpVision = (await import(
      /* webpackIgnore: true */ /* turbopackIgnore: true */ moduleUrl
    )) as VisionModule;
    const { FilesetResolver, FaceDetector: FDP } = mpVision;

    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

    const detector = await FDP.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: FACE_MODEL_URL,
        delegate: "CPU",
      },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.5,
    });

    return detector;
  });
}

/** Load MediaPipe FaceDetector lazily and cache the in-flight promise. */
async function getDetector(): Promise<DetectorLike> {
  const cacheKey = "__photoweave_face_detector_promise__";
  const win = window as unknown as Record<string, unknown>;

  if (!win[cacheKey]) {
    const promise = createDetector();
    win[cacheKey] = promise;
    // Allow retrying after a failed load (e.g. temporary network failure).
    promise.catch(() => {
      if (win[cacheKey] === promise) delete win[cacheKey];
    });
  }

  return win[cacheKey] as Promise<DetectorLike>;
}

/**
 * Detect faces in a canvas using MediaPipe WASM detector.
 * Works with both HTMLCanvasElement and OffscreenCanvas on the main thread.
 * Throws if the detector or model cannot be loaded so callers can report it.
 * Note: Face detection is disabled in Web Workers due to MediaPipe limitations.
 */
export async function detectFaces(
  canvas: HTMLCanvasElement | OffscreenCanvas,
): Promise<FaceDetection[]> {
  // Skip on server-side rendering (not in browser or worker)
  if (typeof window === "undefined" && typeof self === "undefined") return [];

  // Skip in Web Workers - MediaPipe doesn't support worker context
  if (typeof document === "undefined") return [];

  const detector = await getDetector();
  const result = await withSuppressedMediaPipeLogs(() =>
    detector.detect(canvas as HTMLCanvasElement),
  );

  return (result.detections ?? []).map((d) => ({
    x1: d.boundingBox?.originX ?? 0,
    y1: d.boundingBox?.originY ?? 0,
    x2: (d.boundingBox?.originX ?? 0) + (d.boundingBox?.width ?? 0),
    y2: (d.boundingBox?.originY ?? 0) + (d.boundingBox?.height ?? 0),
    score: d.keypoints?.[0]?.score ?? d.confidence?.[0] ?? 0.5,
  }));
}

/**
 * Merge overlapping face detections and remove duplicates.
 * Port of Python _merge_face_detections (lines 1412–1449).
 */
export function mergeFaceDetections(
  detections: FaceDetection[],
): FaceDetection[] {
  if (!detections.length) return [];

  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const merged: FaceDetection[] = [];

  for (const det of sorted) {
    const { x1, y1, x2, y2 } = det;
    let isDuplicate = false;

    for (const existing of merged) {
      const ex1 = existing.x1;
      const ey1 = existing.y1;
      const ex2 = existing.x2;
      const ey2 = existing.y2;

      const ix1 = Math.max(x1, ex1);
      const iy1 = Math.max(y1, ey1);
      const ix2 = Math.min(x2, ex2);
      const iy2 = Math.min(y2, ey2);

      if (ix1 < ix2 && iy1 < iy2) {
        const intersectionArea = (ix2 - ix1) * (iy2 - iy1);
        const currentArea = (x2 - x1) * (y2 - y1);
        const existingArea = (ex2 - ex1) * (ey2 - ey1);

        if (intersectionArea > 0.3 * Math.min(currentArea, existingArea)) {
          isDuplicate = true;
          break;
        }
      }
    }

    if (!isDuplicate) merged.push(det);
  }

  return merged;
}

/**
 * Expand detection box by margin proportion on each side, clamped to image bounds.
 * Port of Python _apply_face_margin (lines 98–109).
 */
export function applyFaceMargin(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  imgWidth: number,
  imgHeight: number,
  margin: number,
): { x1: number; y1: number; x2: number; y2: number } {
  const w = x2 - x1;
  const h = y2 - y1;
  const mx = w * margin;
  const my = h * margin;

  return {
    x1: Math.max(0, x1 - mx),
    y1: Math.max(0, y1 - my),
    x2: Math.min(imgWidth, x2 + mx),
    y2: Math.min(imgHeight, y2 + my),
  };
}
