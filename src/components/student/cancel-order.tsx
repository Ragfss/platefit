"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "./confirm-dialog";

export function CancelOrderButton({ orderId, code }: { orderId: string; code: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function cancel() {
    setBusy(true);
    const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) {
      setBusy(false);
      setOpen(false);
      return toast.error(data?.error ?? "Couldn't cancel the order. Try again.");
    }
    toast.success(`Order #${code} cancelled`, { description: "Demo wallet refunded." });
    router.replace("/order");
    router.refresh();
  }

  return (
    <>
      <Button variant="ghost" size="lg" className="w-full text-muted-foreground" onClick={() => setOpen(true)}>
        <X /> Cancel order
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Cancel order #${code}?`}
        description="Only cancel if you haven't collected your food yet. You can order again straight away."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        destructive
        busy={busy}
        onConfirm={cancel}
      />
    </>
  );
}
