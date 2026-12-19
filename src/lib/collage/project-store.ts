/**
 * Local-only project persistence: explicit save/load via IndexedDB plus
 * JSON project files with embedded base64 photos. Nothing leaves the device.
 */
import type {
  CollageConfig,
  ImageCrop,
  ImageRotation,
} from "./config";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import { sanitizeExportFilename } from "./export-options";

interface ProjectImage {
  id: string;
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
  rotation?: ImageRotation;
  crop?: ImageCrop;
  caption?: string;
}

export interface CollageProject {
  version: 1;
  savedAt: number;
  config: CollageConfig;
  images: ProjectImage[];
}

const DB_NAME = "photoweave-local";
const DB_VERSION = 1;
const STORE_NAME = "projects";
const SAVED_PROJECT_KEY = "current";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Merge arbitrary stored data with defaults, keeping only valid field types. */
export function normalizeConfig(raw: unknown): CollageConfig {
  const source = isRecord(raw) ? raw : {};
  const config = { ...DEFAULT_COLLAGE_CONFIG };

  for (const key of Object.keys(DEFAULT_COLLAGE_CONFIG) as Array<
    keyof CollageConfig
  >) {
    if (!(key in source)) continue;
    const candidate = source[key];
    if (key === "heroImageId") {
      if (typeof candidate === "string" || candidate === null) {
        config.heroImageId = candidate;
      }
      continue;
    }
    if (key === "textOverlays") {
      if (Array.isArray(candidate)) {
        config.textOverlays = candidate as CollageConfig["textOverlays"];
      }
      continue;
    }
    if (key === "outputFormat") {
      if (
        candidate === "jpeg" ||
        candidate === "png" ||
        candidate === "webp"
      ) {
        config.outputFormat = candidate;
      }
      continue;
    }
    if (key === "dimensionMode") {
      if (candidate === "px" || candidate === "mm") {
        config.dimensionMode = candidate;
      }
      continue;
    }
    const fallback = DEFAULT_COLLAGE_CONFIG[key];
    if (typeof candidate === typeof fallback) {
      (config as unknown as Record<string, unknown>)[key] = candidate;
    }
  }

  config.exportFilename = sanitizeExportFilename(config.exportFilename);
  return config;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Local project storage is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ??
          new Error("Could not open local project storage."),
      );
  });
}

/**
 * Convert blobs to plain ArrayBuffers before handing a project to IndexedDB.
 * Some browsers (notably Safari/WebKit builds) fail to store Blob/File values
 * in IndexedDB, while ArrayBuffers are reliably structured-cloneable.
 */
export async function projectToStored(project: CollageProject): Promise<unknown> {
  const images = await Promise.all(
    project.images.map(async (image) => ({
      id: image.id,
      name: image.name,
      type: image.type || image.blob.type || "application/octet-stream",
      lastModified: image.lastModified,
      rotation: image.rotation,
      crop: image.crop,
      caption: image.caption,
      data: await image.blob.arrayBuffer(),
    })),
  );
  return {
    version: 1,
    savedAt: project.savedAt,
    config: project.config,
    images,
  };
}

export async function saveProjectToDb(project: CollageProject): Promise<void> {
  const stored = await projectToStored(project);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(stored, SAVED_PROJECT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Could not save project locally."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Saving project was cancelled."));
    });
  } finally {
    db.close();
  }
}

export async function loadProjectFromDb(): Promise<CollageProject | null> {
  const db = await openDb();
  try {
    const result = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(SAVED_PROJECT_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not read saved project."));
    });
    return projectFromStored(result);
  } finally {
    db.close();
  }
}

export function projectFromStored(value: unknown): CollageProject | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.images)) return null;
  const images: ProjectImage[] = [];
  for (const item of value.images) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== "string") continue;
    if (typeof item.name !== "string") continue;
    const legacyBlob = item.blob instanceof Blob ? item.blob : null;
    const type =
      typeof item.type === "string"
        ? item.type
        : (legacyBlob?.type ?? "application/octet-stream");
    // New format stores an ArrayBuffer; older saved projects used a Blob.
    const blob =
      legacyBlob ??
      (item.data instanceof ArrayBuffer ? new Blob([item.data], { type }) : null);
    if (!blob) continue;
    images.push({
      id: item.id,
      name: item.name,
      type,
      lastModified:
        typeof item.lastModified === "number" ? item.lastModified : Date.now(),
      blob,
      rotation: item.rotation as ImageRotation | undefined,
      crop: isRecord(item.crop) ? (item.crop as unknown as ImageCrop) : undefined,
      caption: typeof item.caption === "string" ? item.caption : undefined,
    });
  }
  return {
    version: 1,
    savedAt: typeof value.savedAt === "number" ? value.savedAt : Date.now(),
    config: normalizeConfig(value.config),
    images,
  };
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type });
}

/** Serialize a project to a portable JSON string (photos embedded as base64). */
export async function projectToJson(project: CollageProject): Promise<string> {
  const images = await Promise.all(
    project.images.map(async (image) => ({
      id: image.id,
      name: image.name,
      type: image.type,
      lastModified: image.lastModified,
      rotation: image.rotation,
      crop: image.crop,
      caption: image.caption,
      data: await blobToBase64(image.blob),
    })),
  );
  return JSON.stringify({
    version: 1,
    savedAt: project.savedAt,
    config: project.config,
    images,
  });
}

export async function projectFromJson(text: string): Promise<CollageProject> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not a valid PhotoWeave project.");
  }
  if (!isRecord(parsed) || parsed.version !== 1) {
    throw new Error("Unsupported PhotoWeave project file version.");
  }
  if (!Array.isArray(parsed.images)) {
    throw new Error("Project file is missing photos.");
  }
  const images: ProjectImage[] = [];
  for (const item of parsed.images) {
    if (!isRecord(item) || typeof item.data !== "string") {
      throw new Error("Project file contains an invalid photo entry.");
    }
    const type = typeof item.type === "string" ? item.type : "image/*";
    images.push({
      id:
        typeof item.id === "string"
          ? item.id
          : `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
      name: typeof item.name === "string" ? item.name : "photo",
      type,
      lastModified:
        typeof item.lastModified === "number" ? item.lastModified : Date.now(),
      blob: base64ToBlob(item.data, type),
      rotation: item.rotation as ImageRotation | undefined,
      crop: isRecord(item.crop) ? (item.crop as unknown as ImageCrop) : undefined,
      caption: typeof item.caption === "string" ? item.caption : undefined,
    });
  }
  return {
    version: 1,
    savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
    config: normalizeConfig(parsed.config),
    images,
  };
}

/** Trigger a browser download of the project JSON file. */
export function downloadProjectJson(filename: string, json: string): void {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
