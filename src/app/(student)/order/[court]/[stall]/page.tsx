import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { DishMenu } from "@/components/student/dish-menu";
import { getFoodCourt } from "@/config/food-courts";
import { getStall } from "@/config/koufu";
import { getTypicalLeftover } from "@/lib/student-stats";

export default async function StallPage({ params }: PageProps<"/order/[court]/[stall]">) {
  const { court, stall: slug } = await params;
  const stall = getStall(slug);
  if (!stall || stall.foodCourtId !== court) notFound();
  const courtName = getFoodCourt(court)?.name ?? "";
  await connection();

  const typicalLeftover = await getTypicalLeftover(slug);

  return (
    <div className="flex flex-col">
      <div className={`relative isolate bg-gradient-to-br px-4 pt-4 pb-6 text-white ${stall.gradient}`}>
        {/* Scrim: white text on the lighter stall colours (yellow, amber) would fail WCAG AA without it. */}
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/55 via-black/30 to-black/15" aria-hidden />
        <Link
          href={`/order/${court}`}
          className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-full bg-black/20 px-3 text-body font-semibold backdrop-blur hover:bg-black/30"
        >
          <ChevronLeft className="size-4" /> {courtName}
        </Link>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-body font-medium">
              {courtName} · {stall.unit}
            </p>
            <h1 className="text-title drop-shadow-sm">{stall.name}</h1>
            <p className="text-body">{stall.tagline}</p>
          </div>
          <span className="text-6xl drop-shadow-md" aria-hidden>{stall.emoji}</span>
        </div>
      </div>
      <DishMenu stall={stall} typicalLeftover={typicalLeftover} />
    </div>
  );
}
