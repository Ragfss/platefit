"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** Confirm step before anything hard to undo. The safe choice sits on the left, the action on the right. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent showCloseButton={false} className="gap-4 rounded-[var(--radius-card)] p-5">
        <DialogTitle className="text-subtitle">{title}</DialogTitle>
        <DialogDescription className="text-body">{description}</DialogDescription>
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            size="lg"
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={busy}
            autoFocus
          >
            {busy && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
