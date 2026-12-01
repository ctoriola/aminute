"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A lime glow that follows the cursor across a card (just for delight). */
export function Spotlight({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn("spotlight", className)}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
        e.currentTarget.style.setProperty("--spot", "1");
      }}
      onPointerLeave={(e) => e.currentTarget.style.setProperty("--spot", "0")}
    >
      {children}
    </div>
  );
}
