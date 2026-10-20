import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { BottomNav } from "@/components/student/bottom-nav";
import { DEMO_STUDENT } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { getProfile } from "@/lib/profile";

export default async function StudentLayout({ children }: LayoutProps<"/">) {
  await connection();
  const profile = await getProfile();
  if (!profile.onboarded) redirect("/welcome");
  const { _sum } = await prisma.pointsEntry.aggregate({ where: { studentId: DEMO_STUDENT.id }, _sum: { points: true } });

  return (
    <div className="flex flex-1 justify-center bg-background sm:bg-[oklch(0.92_0.01_165)] sm:py-6">
      <div className="relative flex min-h-dvh w-full max-w-md flex-col bg-background sm:min-h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[2.75rem] sm:shadow-2xl sm:ring-1 sm:ring-black/5">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-background/75 py-1.5 pr-2 pl-4 pt-[max(env(safe-area-inset-top),0.375rem)] backdrop-blur-xl backdrop-saturate-150">
          <Link href="/" aria-label="PlateFit home" className="tap flex items-center transition active:scale-95">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/points"
              aria-label={`${_sum.points ?? 0} points`}
              className="tap inline-flex items-center justify-center transition active:scale-95"
            >
              <span className="inline-flex items-center gap-1 rounded-full bg-pop px-3 py-1.5 font-numeric text-body font-bold text-pop-foreground">
                <Sparkles className="size-4 fill-current" aria-hidden />
                {_sum.points ?? 0}
              </span>
            </Link>
            <Link href="/profile" aria-label="Profile and settings" className="tap grid place-items-center transition active:scale-95">
              <span className="grid size-9 place-items-center rounded-full bg-foreground font-heading text-body font-bold text-background">
                {profile.name.charAt(0).toUpperCase()}
              </span>
            </Link>
          </div>
        </header>
        {/* Bottom padding keeps the last content clear of the floating tab bar. */}
        <main className="flex flex-1 flex-col pb-24">{children}</main>
        <BottomNav />
      </div>
    </div>
  );
}
