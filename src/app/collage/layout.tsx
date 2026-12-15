import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Collage Maker",
  description:
    "Create print-ready or digital photo collages entirely in your browser. Choose layouts, spacing, face-aware cropping and text overlays, then export as PNG or JPEG.",
  alternates: { canonical: "/collage" },
};

export default function CollageLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
