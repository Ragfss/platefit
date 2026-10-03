"use client";

import { useEffect, useState } from "react";
import { BellRing, ChefHat } from "lucide-react";
import { Progress } from "@/components/ui/progress";

/** Simulated kitchen status: "Preparing" for a few seconds, then "Ready for collection". */
export function PrepStatus({ placedAt }: { placedAt: string }) {
  const PREP_MS = 6000;
  const [elapsed, setElapsed] = useState(() => Date.now() - new Date(placedAt).getTime());

  useEffect(() => {
    if (elapsed >= PREP_MS) return;
    const t = setInterval(() => setElapsed(Date.now() - new Date(placedAt).getTime()), 200);
    return () => clearInterval(t);
  }, [elapsed, placedAt]);

  const ready = elapsed >= PREP_MS;
  return (
    <div className={ready ? "rounded-xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200" : "rounded-xl bg-amber-50 p-3.5 ring-1 ring-amber-200"}>
      <div className="flex items-center gap-2.5">
        {ready ? <BellRing className="size-5 text-emerald-600" /> : <ChefHat className="size-5 text-amber-600" />}
        <div className="flex-1">
          <p className="text-sm font-bold">{ready ? "Ready for collection" : "Preparing your food…"}</p>
          <p className="text-xs text-muted-foreground">
            {ready ? "Collect at the stall counter. Enjoy your meal!" : "We'll let you know when it's ready."}
          </p>
        </div>
      </div>
      {!ready && <Progress value={Math.min(100, (elapsed / PREP_MS) * 100)} className="mt-3" />}
    </div>
  );
}
