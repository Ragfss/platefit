"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CloudOff, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function StudentError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center" role="alert">
      <span className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <CloudOff className="size-8" aria-hidden />
      </span>
      <h1 className="text-title">Something went wrong</h1>
      <p className="text-body text-muted-foreground">
        This screen couldn&apos;t load. Your points and orders are safe — try again in a moment.
      </p>
      <div className="mt-2 grid w-full max-w-xs gap-2">
        <Button size="xl" onClick={() => retry()}>
          <RefreshCw /> Try again
        </Button>
        <Link href="/map" className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}>
          Back to map
        </Link>
      </div>
    </div>
  );
}
