import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Order", "Photo", "Bin", "Points"];

export function OrderSteps({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <ol className="flex items-center gap-1.5 px-4 pt-4" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 flex-col gap-1.5" aria-current={active ? "step" : undefined}>
            <span className={cn("h-1.5 rounded-full", done || active ? "bg-primary" : "bg-muted")} />
            <span
              className={cn(
                "flex items-center gap-1 text-[11px] font-semibold",
                active ? "text-primary" : done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {done && <Check className="size-3" strokeWidth={3} />}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
