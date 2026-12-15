import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn about PhotoWeave, a private, browser-based photo collage generator with layouts, face-aware cropping and high-resolution exports.",
  alternates: { canonical: "/about" },
};

export default function AboutLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
