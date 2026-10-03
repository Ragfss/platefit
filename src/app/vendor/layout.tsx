import Link from "next/link";
import { Smartphone } from "lucide-react";
import { Logo } from "@/components/logo";
import { StallTabs } from "@/components/vendor/stall-tabs";
import { FOOD_COURT } from "@/config/koufu";

export default function VendorLayout({ children }: LayoutProps<"/vendor">) {
  return (
    <div className="flex flex-1 flex-col bg-[#f7f7f5]">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/">
                <Logo />
              </Link>
              <span className="hidden h-5 w-px bg-border sm:block" />
              <span className="hidden text-sm font-semibold text-muted-foreground sm:block">
                Vendor portal · {FOOD_COURT.fullName}
              </span>
            </div>
            <Link
              href="/order"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Smartphone className="size-4" /> Student app
            </Link>
          </div>
          <StallTabs />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
