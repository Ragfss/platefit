import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock, Flame, MapPin } from "lucide-react";
import { ActiveOrderBanner } from "@/components/student/active-order-banner";
import { getFoodCourt } from "@/config/food-courts";
import { formatPrice, stallsAt } from "@/config/koufu";

export async function generateMetadata({ params }: PageProps<"/order/[court]">): Promise<Metadata> {
  const { court } = await params;
  return { title: `${getFoodCourt(court)?.name ?? "Canteen"} · PlateFit` };
}

export default async function CanteenPage({ params }: PageProps<"/order/[court]">) {
  const { court: courtId } = await params;
  const court = getFoodCourt(courtId);
  const stalls = stallsAt(courtId);
  if (!court || stalls.length === 0) notFound();

  return (
    <div className="flex flex-col">
      <div className={`relative isolate bg-gradient-to-br px-4 pt-4 pb-8 text-white ${court.gradient}`}>
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/50 via-black/25 to-black/10" aria-hidden />
        <Link
          href="/order"
          className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-full bg-black/20 px-3 text-body font-semibold backdrop-blur hover:bg-black/30"
        >
          <ChevronLeft className="size-4" aria-hidden /> Canteens
        </Link>
        <h1 className="mt-4 text-title drop-shadow-sm">{court.name}</h1>
        <p className="mt-1 flex flex-wrap gap-x-3 text-body">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden /> {court.area}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" aria-hidden /> {court.hours}
          </span>
        </p>
      </div>

      <div className="-mt-4 flex flex-col gap-4 rounded-t-3xl bg-background px-4 pt-6 pb-6">
        <ActiveOrderBanner />
        <h2 className="text-subtitle">
          {stalls.length} stalls · pick one to see the menu
        </h2>
        <ul className="flex flex-col gap-3">
          {stalls.map((stall) => {
            const from = Math.min(...stall.dishes.map((d) => d.priceCents));
            const popular = stall.dishes.find((d) => d.popular);
            return (
              <li key={stall.slug}>
                <Link
                  href={`/order/${courtId}/${stall.slug}`}
                  className="surface group flex items-center gap-3 p-3 transition hover:shadow-md active:scale-[0.99]"
                >
                  <span
                    className={`grid size-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-3xl shadow-inner ${stall.gradient}`}
                    aria-hidden
                  >
                    {stall.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-subtitle">{stall.name}</span>
                    <span className="block truncate text-body text-muted-foreground">{stall.tagline}</span>
                    <span className="mt-1 block text-caption text-muted-foreground">
                      {stall.unit} · from {formatPrice(from)}
                    </span>
                    {popular && (
                      <span className="mt-0.5 flex items-center gap-1 text-caption font-semibold text-orange-800">
                        <Flame className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">Popular: {popular.name}</span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
