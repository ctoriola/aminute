import { APP_NAME } from "@aminute/shared";
import { ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Lime tile with a bolt, plus the name. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-8 place-items-center rounded-[10px] bg-lime text-ink shadow-[0_0_24px_-4px_rgb(217_255_71/60%)]", className)}>
      <ZapIcon className="size-[55%] fill-current" strokeWidth={2.2} aria-hidden />
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold tracking-[-0.03em]", className)}>
      <LogoMark />
      <span className="text-lg">{APP_NAME}</span>
    </span>
  );
}
