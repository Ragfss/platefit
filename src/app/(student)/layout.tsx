import Link from "next/link";
import { connection } from "next/server";
import { Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { BottomNav } from "@/components/student/bottom-nav";
import { DEMO_STUDENT, FOOD_COURT } from "@/config/koufu";
import { prisma } from "@/lib/db";

export default async function StudentLayout({ children }: LayoutProps<"/">) {
  await connection();
  const { _sum } = await prisma.pointsEntry.aggregate({ where: { studentId: DEMO_STUDENT.id }, _sum: { points: true } });

  return (
    <div className="flex flex-1 justify-center bg-gradient-to-b from-emerald-50 via-background to-background sm:py-6">
      <div className="relative flex min-h-dvh w-full max-w-md flex-col bg-background sm:min-h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[2rem] sm:shadow-2xl sm:ring-1 sm:ring-black/5">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur">
          <Link href="/" aria-label="PlateFit home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground min-[380px]:inline">{FOOD_COURT.fullName}</span>
            <Link
              href="/points"
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-sm font-bold text-secondary-foreground tabular"
            >
              <Sparkles className="size-3.5 fill-amber-300 text-amber-500" />
              {_sum.points ?? 0}
            </Link>
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <BottomNav />
      </div>
    </div>
  );
}
