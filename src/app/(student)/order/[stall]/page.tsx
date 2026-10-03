import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { DishMenu } from "@/components/student/dish-menu";
import { getStall } from "@/config/koufu";
import { getTypicalLeftover } from "@/lib/student-stats";

export default async function StallPage({ params }: PageProps<"/order/[stall]">) {
  const { stall: slug } = await params;
  const stall = getStall(slug);
  if (!stall) notFound();
  await connection();

  const typicalLeftover = await getTypicalLeftover(slug);

  return (
    <div className="flex flex-col">
      <div className={`relative bg-gradient-to-br px-4 pt-4 pb-6 text-white ${stall.gradient}`}>
        <Link
          href="/order"
          className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2.5 py-1 text-sm font-medium backdrop-blur hover:bg-black/25"
        >
          <ChevronLeft className="size-4" /> Stalls
        </Link>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium opacity-90">{stall.unit}</p>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight drop-shadow-sm">{stall.name}</h1>
            <p className="text-sm opacity-90">{stall.tagline}</p>
          </div>
          <span className="text-6xl drop-shadow-md">{stall.emoji}</span>
        </div>
      </div>
      <DishMenu stall={stall} typicalLeftover={typicalLeftover} />
    </div>
  );
}
