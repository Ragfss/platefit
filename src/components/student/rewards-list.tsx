"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Gift, Lock, Sparkles, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Reward } from "@/config/koufu";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";

export type Voucher = { id: string; code: string; title: string; emoji: string; detail: string; at: string };
type RewardView = Reward & { stallName: string };

export function RewardsList({
  balance,
  rewards,
  vouchers,
}: {
  balance: number;
  rewards: RewardView[];
  vouchers: Voucher[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Points drop the moment the student confirms; if the server says no, the balance snaps back.
  const [optimisticBalance, spend] = useOptimistic(balance, (b: number, cost: number) => b - cost);
  const [confirming, setConfirming] = useState<RewardView | null>(null);
  const [justRedeemed, setJustRedeemed] = useState<{ rewardId: string; code: string } | null>(null);

  function redeem(r: RewardView) {
    setConfirming(null);
    startTransition(async () => {
      spend(r.cost);
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId: r.id }),
      }).catch(() => null);
      const data = await res?.json().catch(() => ({}));
      if (!res?.ok) {
        toast.error(data?.error ?? "Couldn't redeem right now. Your points weren't used.");
        return;
      }
      setJustRedeemed({ rewardId: r.id, code: data.code });
      toast.success(`${r.title} redeemed`, { description: `Show code ${data.code} at ${r.stallName}.` });
      router.refresh();
    });
  }

  const sorted = [...rewards].sort((a, b) => a.cost - b.cost);

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-title">Rewards</h1>
          <p className="mt-1 text-body text-muted-foreground">Spend points at Koufu stalls.</p>
        </div>
        <div className="text-right" aria-live="polite">
          <p className="text-caption text-muted-foreground">You have</p>
          <p className="flex items-center justify-end gap-1 font-numeric text-stat text-primary">
            <Sparkles className="size-5 fill-amber-300 text-amber-600" aria-hidden />
            {optimisticBalance}
          </p>
        </div>
      </section>

      <ul className="flex flex-col gap-4">
        {sorted.map((r) => {
          const short = r.cost - optimisticBalance;
          const affordable = short <= 0;
          const done = justRedeemed?.rewardId === r.id;
          return (
            <li key={r.id} className="surface flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-muted text-3xl" aria-hidden>
                  {r.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-subtitle">{r.title}</p>
                  <p className="text-caption text-muted-foreground">{r.detail}</p>
                </div>
                <p className="shrink-0 rounded-full bg-secondary px-2.5 py-1 font-numeric text-body font-bold text-secondary-foreground">
                  {r.cost} pts
                </p>
              </div>

              {done ? (
                <p
                  className="flex items-center gap-3 rounded-xl bg-secondary p-3 text-body animate-in fade-in zoom-in-95"
                  role="status"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground pf-pop">
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                  <span>
                    <span className="block font-semibold">Redeemed! Show this at the stall</span>
                    <span className="font-numeric text-subtitle tracking-wider">{justRedeemed.code}</span>
                  </span>
                </p>
              ) : affordable ? (
                <Button size="lg" className="w-full" disabled={pending} onClick={() => setConfirming(r)}>
                  <Gift /> Redeem
                </Button>
              ) : (
                <div className="flex flex-col gap-2">
                  <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label={`Progress towards ${r.title}`}
                    aria-valuemin={0}
                    aria-valuemax={r.cost}
                    aria-valuenow={Math.max(0, optimisticBalance)}
                  >
                    <div
                      className="h-full rounded-full bg-primary/60"
                      style={{ width: `${Math.max(4, (Math.max(0, optimisticBalance) / r.cost) * 100)}%` }}
                    />
                  </div>
                  <Button size="lg" variant="outline" className="w-full border-dashed" disabled>
                    <Lock /> Need {short} more points
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle">My vouchers</h2>
        {vouchers.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed p-6 text-center">
            <Ticket className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-body font-semibold">No vouchers yet</p>
            <p className="text-caption text-muted-foreground">Rewards you redeem show up here with their code.</p>
            <Link href="/order" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "mt-1 text-primary")}>
              Earn points with your next meal
            </Link>
          </div>
        ) : (
          <ul className="surface divide-y">
            {vouchers.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-2xl" aria-hidden>
                  {v.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{v.title}</span>
                  <span className="block truncate text-caption text-muted-foreground">
                    {new Date(v.at).toLocaleDateString("en-SG", { day: "numeric", month: "short" })} · {v.detail}
                  </span>
                </span>
                <span className="font-numeric text-body font-bold tracking-wider">{v.code}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-caption text-muted-foreground">
          Demo: vouchers aren&apos;t sent to stalls — redemption only deducts points.
        </p>
      </section>

      <ConfirmDialog
        open={!!confirming}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={confirming ? `Redeem ${confirming.title.toLowerCase()}?` : ""}
        description={
          confirming && (
            <>
              This uses <strong>{confirming.cost} points</strong>. You&apos;ll have{" "}
              <strong>{optimisticBalance - confirming.cost}</strong> left.
            </>
          )
        }
        confirmLabel={confirming ? `Use ${confirming.cost} pts` : "Redeem"}
        cancelLabel="Not now"
        onConfirm={() => confirming && redeem(confirming)}
      />
    </div>
  );
}
