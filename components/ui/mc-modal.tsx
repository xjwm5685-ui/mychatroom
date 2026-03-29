"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type MCModalProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
};

export function MCModal({
  open,
  title,
  children,
  footer,
  onClose
}: MCModalProps) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 18 }}
            transition={{ duration: 0.18 }}
            onClick={(event) => event.stopPropagation()}
            className={cn(
              "w-full max-w-xl border-[4px] border-[#1f1208] bg-[linear-gradient(180deg,rgba(88,67,42,0.98),rgba(48,31,18,0.98))] p-6 shadow-[0_0_0_4px_rgba(0,0,0,0.35),12px_12px_0_rgba(0,0,0,0.22)]"
            )}
          >
            <div className="mb-4 font-pixel text-xs uppercase tracking-[0.18em] text-[#ffe78d]">
              {title}
            </div>
            <div className="font-body text-lg text-[#f8f0d2]">{children}</div>
            {footer ? <div className="mt-6 flex gap-3">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

