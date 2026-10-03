import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Welcome · PlateFit" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const { replay } = await searchParams;
  const profile = await getProfile();
  if (profile.onboarded && replay === undefined) redirect("/map");

  return (
    <div className="flex flex-1 justify-center bg-gradient-to-b from-emerald-50 via-background to-background sm:py-6">
      <div className="relative flex h-dvh w-full max-w-md flex-col bg-background sm:h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[2rem] sm:shadow-2xl sm:ring-1 sm:ring-black/5">
        <OnboardingFlow initialName={profile.hasName ? profile.name : ""} />
      </div>
    </div>
  );
}
