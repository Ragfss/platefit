"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "./confirm-dialog";

export function ResetDemoButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    const res = await fetch("/api/demo/reset", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    setOpen(false);
    if (!res?.ok) return toast.error("Couldn't reset the demo. Try again.");
    toast.success(`Demo reset — removed ${data.removed ?? 0} order(s) and ${data.vouchers ?? 0} voucher(s)`);
    router.refresh();
  }

  return (
    <>
      <Button variant="ghost" size="lg" className="text-muted-foreground" onClick={() => setOpen(true)}>
        <RotateCcw /> Reset demo orders
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Reset the demo?"
        description="Removes orders and vouchers made during the demo. Seeded history and your name stay."
        confirmLabel="Reset"
        destructive
        busy={busy}
        onConfirm={reset}
      />
    </>
  );
}
