"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ResetDemoButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-muted-foreground"
      disabled={busy}
      onClick={async () => {
        if (!confirm("Remove all orders made during the demo? Seeded history is kept.")) return;
        setBusy(true);
        const res = await fetch("/api/demo/reset", { method: "POST" });
        const data = await res.json().catch(() => ({}));
        toast.success(`Demo reset — removed ${data.removed ?? 0} order(s)`);
        setBusy(false);
        router.refresh();
      }}
    >
      <RotateCcw /> Reset demo orders
    </Button>
  );
}
