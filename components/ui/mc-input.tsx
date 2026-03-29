import { forwardRef, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export const MCInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function MCInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "h-12 w-full border-[3px] border-[#20150d] bg-black/45 px-4 font-body text-lg text-[#f7f5db] outline-none transition",
          "shadow-[inset_2px_2px_0_rgba(255,255,255,0.08),inset_-2px_-2px_0_rgba(0,0,0,0.38)] placeholder:text-[#c4b58b]",
          "focus:border-gold-500 focus:bg-black/55",
          className
        )}
        {...props}
      />
    );
  }
);

