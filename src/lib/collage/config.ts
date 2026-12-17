export type LayoutStyle =
  | "masonry"
  | "grid"
  | "scattered"
  | "centered"
  | "spiral"
  | "scrapbook"
  | "editorial"
  | "heart";
export type OutputFormat = "jpeg" | "png" | "webp";
export type DimensionMode = "px" | "mm";
export type BackgroundTexture = "none" | "paper" | "dots" | "grid";
export type SlotStyle = "photo" | "polaroid" | "film";

export interface TextOverlay {
  id: string;
  text: string;
  fontFamily: string;
  fontSize: number; // px at full-scale canvas
  color: string;    // hex
  opacity: number;   // 0–1
  rotation: number;  // degrees, -90 to 90
}

export interface CollageConfig {
  widthPx: number; // default 1920, range 320–20000
  heightPx: number; // default 1080, range 320–20000
  widthMm: number; // default 304.8, range 50–1219.2
  heightMm: number; // default 457.2, range 50–1219.2
  dpi: number; // default 96, range 72–300
  dimensionMode: DimensionMode;
  layoutStyle: LayoutStyle;
  /** Selected collage template id from the template library. */
  templateId: string;
  spacing: number; // 0–100, default 40
  backgroundColor: string; // #RRGGBB or #RRGGBBAA, default '#FFFFFF'
  backgroundTexture: BackgroundTexture;
  maintainAspectRatio: boolean;
  applyShadow: boolean;
  shadowIntensity: number; // 0–100
  borderWidth: number; // 0–100 relative frame thickness
  borderColor: string;
  cornerRadius: number; // 0–100 relative corner rounding
  outputFormat: OutputFormat;
  /** JPEG/WebP quality 50–100 (PNG is always lossless). */
  exportQuality: number;
  /** Export PNG/WebP with a transparent canvas background. */
  transparentBackground: boolean;
  /** Base filename (without extension) used for downloads and shares. */
  exportFilename: string;
  faceAwareCropping: boolean;
  faceMargin: number; // 0–0.3, default 0.08
  pretrimBorders: boolean;
  debugFaces: boolean;
  textOverlays: TextOverlay[];
  /** Stable shuffle seed for rearranging photo-to-slot assignment. */
  shuffleSeed: number;
  headline: string;
  subheadline: string;
  heroImageId: string | null;
  captionsEnabled: boolean;
  showNumbers: boolean;
  decorations: boolean;
  centerPhoto: boolean;
  mosaicText: string;
}

export interface ExportResult {
  filename: string;
  width: number;
  height: number;
  bytes: number;
  format: OutputFormat;
  /** Encoded image blob, kept for sharing/copying without re-rendering. */
  blob: Blob;
}

export interface ImageBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  imageIndex: number;
  /** Clockwise rotation in degrees around the block center. */
  rotation?: number;
  zIndex?: number;
  style?: SlotStyle;
  /** Whether this slot is styled with a larger caption band. */
  captionSlot?: boolean;
  slotNumber?: number;
}

export type ImageRotation = 0 | 90 | 180 | 270;

/** Non-destructive crop: zoom >= 1 and normalized center in rotated coords. */
export interface ImageCrop {
  zoom: number;
  centerX: number;
  centerY: number;
}

export interface LoadedImage {
  /** Stable identifier used for React keys and face-detection caches. */
  id: string;
  bitmap: ImageBitmap;
  width: number;
  height: number;
  aspect: number;
  file: File;
  rotation?: ImageRotation;
  crop?: ImageCrop;
  caption?: string;
  /** Small optimized thumbnail used in the uploader UI. */
  thumbnailBlob?: Blob | null;
}

export const DEFAULT_COLLAGE_CONFIG: CollageConfig = {
  widthPx: 1920,
  heightPx: 1080,
  widthMm: 400,
  heightMm: 300,
  dpi: 300,
  dimensionMode: "mm",
  layoutStyle: "masonry",
  templateId: "masonry",
  spacing: 40,
  backgroundColor: "#FFFFFF",
  backgroundTexture: "none",
  maintainAspectRatio: true,
  applyShadow: false,
  shadowIntensity: 50,
  borderWidth: 0,
  borderColor: "#FFFFFF",
  cornerRadius: 0,
  outputFormat: "jpeg",
  exportQuality: 90,
  transparentBackground: false,
  exportFilename: "photoweave-collage",
  faceAwareCropping: false,
  faceMargin: 0.08,
  pretrimBorders: false,
  debugFaces: false,
  textOverlays: [],
  shuffleSeed: 0,
  headline: "",
  subheadline: "",
  heroImageId: null,
  captionsEnabled: true,
  showNumbers: false,
  decorations: false,
  centerPhoto: true,
  mosaicText: "A",
};
