import { cn } from "@/lib/utils";

type XPProgressProps = {
  label: string;
  value: number;
  status?: string;
  className?: string;
};

export function XPProgress({
  label,
  value,
  status,
  className
}: XPProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-3 font-pixel text-[10px] uppercase tracking-[0.15em] text-[#f5efbb]">
        <span className="truncate">{label}</span>
        <span>{status ? `${status} ${Math.round(clamped)}%` : `${Math.round(clamped)}%`}</span>
      </div>
      <div className="relative h-5 border-[3px] border-[#1f1f16] bg-[#1f3a0d] shadow-[inset_0_3px_0_rgba(0,0,0,0.25)]">
        <div
          className="absolute inset-y-0 left-0 animate-xp-glow bg-[repeating-linear-gradient(90deg,#d8ff72,#d8ff72_8px,#89c531_8px,#89c531_12px)] transition-[width] duration-150"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

