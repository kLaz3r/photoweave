"use client";

import { cubicBezier, motion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";

const easeOutExpo = cubicBezier(0.22, 1, 0.36, 1);

type RevealProps = {
  children: React.ReactNode;
  /** When false, animate immediately on mount instead of on scroll into view. */
  inView?: boolean;
  once?: boolean;
  delay?: number;
  y?: number;
  x?: number;
  amount?: number;
} & Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "whileInView" | "transition" | "viewport"
>;

/**
 * Small client-side animation wrapper so most page content can remain
 * server-rendered while still fading/sliding into view.
 */
export function Reveal({
  children,
  inView = true,
  once = true,
  delay = 0,
  y = 16,
  x = 0,
  amount = 0.2,
  ...rest
}: RevealProps) {
  const hidden = { opacity: 0, x, y };
  const shown = { opacity: 1, x: 0, y: 0 };
  const transition = { duration: 0.75, delay, ease: easeOutExpo };

  if (inView) {
    return (
      <motion.div
        initial={hidden}
        whileInView={shown}
        viewport={{ once, amount }}
        transition={transition}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={hidden}
      animate={shown}
      transition={transition}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
