export const PRINT_PRESETS = [
  { label: "9x13cm", widthMm: 90, heightMm: 130 },
  { label: "13x9cm", widthMm: 130, heightMm: 90 },
  { label: "10x15cm", widthMm: 100, heightMm: 150 },
  { label: "15x10cm", widthMm: 150, heightMm: 100 },
  { label: "13x18cm", widthMm: 130, heightMm: 180 },
  { label: "18x13cm", widthMm: 180, heightMm: 130 },
  { label: "15x20cm", widthMm: 150, heightMm: 200 },
  { label: "20x15cm", widthMm: 200, heightMm: 150 },
  { label: "21x29.7cm A4", widthMm: 210, heightMm: 297 },
  { label: "29.7x21cm A4", widthMm: 297, heightMm: 210 },
  { label: "30x40cm", widthMm: 300, heightMm: 400 },
  { label: "40x30cm", widthMm: 400, heightMm: 300 },
  { label: "29.7x42cm A3", widthMm: 297, heightMm: 420 },
  { label: "42x29.7cm A3", widthMm: 420, heightMm: 297 },
  { label: "40x50cm", widthMm: 400, heightMm: 500 },
  { label: "50x40cm", widthMm: 500, heightMm: 400 },
  { label: "50x70cm", widthMm: 500, heightMm: 700 },
  { label: "70x50cm", widthMm: 700, heightMm: 500 },
  { label: "100x70cm", widthMm: 1000, heightMm: 700 },
  { label: "70x100cm", widthMm: 700, heightMm: 1000 },
];

export const DIGITAL_PRESETS = [
  "1080x1920",
  "1920x1080",
  "2560x1440",
  "3840x2160",
  "1080x1080",
  "1200x630",
  "1500x500",
  "1280x720",
  "1000x1500",
];

export const DPI_OPTIONS = [
  { label: "300 DPI (High)", value: 300 },
  { label: "150 DPI (Standard)", value: 150 },
  { label: "96 DPI (Screen)", value: 96 },
];

export const FORMAT_OPTIONS = [
  {
    label: "JPEG",
    value: "jpeg",
    description: "Smaller files, ideal for sharing and printing.",
  },
  {
    label: "PNG",
    value: "png",
    description: "Lossless quality with transparency support.",
  },
  {
    label: "WebP",
    value: "webp",
    description: "Modern format — smaller than JPEG, supports transparency.",
  },
] as const;
