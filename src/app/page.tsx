import Link from "next/link";
import { ArrowRight, BarChart3, Camera, Nfc, Smartphone, Sparkles, UtensilsCrossed } from "lucide-react";
import { Logo } from "@/components/logo";
import { FOOD_COURT } from "@/config/koufu";

const STEPS = [
  { icon: UtensilsCrossed, title: "Order", text: "Pick a stall, dish and the portion size you'll actually finish." },
  { icon: Camera, title: "Snap your plate", text: "A live photo after eating — AI estimates what's left." },
  { icon: Nfc, title: "Tap the bin", text: "The smart bin at tray return weighs your leftovers and cross-checks the photo." },
  { icon: Sparkles, title: "Earn points", text: "Every verified scan earns points, with a bonus for a clean plate." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-gradient-to-br from-emerald-700 via-green-700 to-teal-800 text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-8 sm:py-10">
        <header className="flex items-center justify-between">
          <Logo light className="text-lg" />
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/20">
            {FOOD_COURT.fullName} · Prototype
          </span>
        </header>

        <section className="mt-10 grid gap-10 sm:mt-16 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <h1 className="font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Right-size every plate.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-emerald-50/90">
              PlateFit links what students order with what they leave behind, so stalls can serve
              portions that get finished, and students are rewarded for finishing them.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <Link
                href="/map"
                className="group flex items-center justify-between rounded-2xl bg-white p-4 text-emerald-900 shadow-lg transition hover:-translate-y-0.5"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Smartphone className="size-5" />
                  </span>
                  <span>
                    <span className="block font-bold">Student app</span>
                    <span className="block text-sm text-emerald-800/70">Map → order → scan → rewards</span>
                  </span>
                </span>
                <ArrowRight className="size-5 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/vendor"
                className="group flex items-center justify-between rounded-2xl bg-white/10 p-4 ring-1 ring-white/25 backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-white/15">
                    <BarChart3 className="size-5" />
                  </span>
                  <span>
                    <span className="block font-bold">Vendor dashboard</span>
                    <span className="block text-sm text-emerald-50/75">Waste insights per stall</span>
                  </span>
                </span>
                <ArrowRight className="size-5 transition group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <ol className="grid gap-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/15">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
                  <s.icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">
                    <span className="mr-1.5 text-emerald-200">{i + 1}.</span>
                    {s.title}
                  </span>
                  <span className="block text-sm text-emerald-50/80">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <footer className="mt-auto pt-12 text-xs text-emerald-100/70">
          Prototype for a sustainability module showcase. Bin hardware and proximity detection are simulated.
        </footer>
      </div>
    </div>
  );
}
