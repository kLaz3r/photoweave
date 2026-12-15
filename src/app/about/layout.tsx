import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn about PhotoWeave, a private, browser-based automatic photo collage generator built by Stefan Nasturas.",
  alternates: { canonical: "/about" },
};

export default function AboutLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
