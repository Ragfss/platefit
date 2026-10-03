import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-heading font-extrabold tracking-tight", className)}>
      <span
        className={cn(
          "grid size-8 place-items-center rounded-xl shadow-sm",
          light ? "bg-white/20 text-white ring-1 ring-white/30" : "bg-gradient-to-br from-emerald-500 to-green-700 text-white",
        )}
      >
        <Leaf className="size-4.5" strokeWidth={2.5} />
      </span>
      <span className={light ? "text-white" : "text-foreground"}>
        Plate<span className={light ? "text-emerald-100" : "text-primary"}>Fit</span>
      </span>
    </span>
  );
}
