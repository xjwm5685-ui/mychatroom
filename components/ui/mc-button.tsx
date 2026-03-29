"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type MCButtonProps = HTMLMotionProps<"button"> & {
  children: ReactNode;
  variant?: "stone" | "grass" | "danger";
};

const variants = {
  stone:
    "bg-stone-300 text-stone-900 before:border-t-stone-100 before:border-l-stone-100 before:border-r-stone-500 before:border-b-stone-500 after:border-t-stone-700 after:border-l-stone-700 after:border-r-stone-900 after:border-b-stone-900",
  grass:
    "bg-grass-400 text-stone-900 before:border-t-[#96f380] before:border-l-[#96f380] before:border-r-grass-500 before:border-b-grass-500 after:border-t-[#356f2f] after:border-l-[#356f2f] after:border-r-[#1f471a] after:border-b-[#1f471a]",
  danger:
    "bg-[#bf5347] text-[#2b120e] before:border-t-[#f59685] before:border-l-[#f59685] before:border-r-[#8b2d24] before:border-b-[#8b2d24] after:border-t-[#61211b] after:border-l-[#61211b] after:border-r-[#2e0f0c] after:border-b-[#2e0f0c]"
};

export function MCButton({
  children,
  className,
  variant = "stone",
  ...props
}: MCButtonProps) {
  return (
    <motion.button
      whileTap={{ y: 3 }}
      className={cn(
        "relative inline-flex min-h-12 items-center justify-center px-5 py-3 font-pixel text-[11px] uppercase tracking-[0.18em]",
        "transition duration-100 before:absolute before:inset-0 before:border-[3px] before:content-[''] after:absolute after:inset-[3px] after:border-[3px] after:content-['']",
        "disabled:cursor-not-allowed disabled:opacity-55",
        variants[variant],
        className
      )}
      {...props}
    >
      <span className="relative z-10">{children}</span>
    </motion.button>
  );
}
