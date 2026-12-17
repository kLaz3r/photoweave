"use client";

import { MotionConfig } from "motion/react";

/**
 * Respect the OS "reduce motion" preference for all Motion animations
 * (JS-driven transforms are not covered by CSS media queries alone).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
