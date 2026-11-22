"use client";

import { cn } from "@/lib/utils";

export function HikaruLogoMinimal({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative flex h-9 w-9 items-center justify-center bg-black">
        <span className="text-lg font-bold text-white font-heading">光</span>
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E10600]" />
      </div>
      <div className="hidden sm:flex flex-col">
        <span className="font-heading text-sm font-bold tracking-tight text-black leading-none">
          HIKARU BOUKEN
        </span>
        <span className="text-[9px] text-muted-foreground tracking-widest">
          光る冒険
        </span>
      </div>
    </div>
  );
}