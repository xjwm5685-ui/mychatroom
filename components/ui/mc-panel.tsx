import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type MCPanelProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

export function MCPanel({ children, className, ...props }: MCPanelProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden border-[4px] border-[#24180f] bg-[rgba(39,26,14,0.82)] p-5 shadow-pixel backdrop-blur-sm",
        "before:absolute before:inset-0 before:bg-[linear-gradient(135deg,rgba(255,255,255,0.06),transparent_45%),repeating-linear-gradient(0deg,rgba(255,255,255,0.03),rgba(255,255,255,0.03)_2px,transparent_2px,transparent_4px)] before:content-['']",
        className
      )}
      {...props}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
}

