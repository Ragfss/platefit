import type { Metadata } from "next";
import { ProfileSettings } from "@/components/student/profile-settings";
import { ResetDemoButton } from "@/components/student/reset-demo";
import { getProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Profile · PlateFit" };

export default async function ProfilePage() {
  const profile = await getProfile();
  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <h1 className="text-title">Profile</h1>
      <ProfileSettings initialName={profile.hasName ? profile.name : ""} />
      <div className="flex justify-center">
        <ResetDemoButton />
      </div>
    </div>
  );
}
