import "server-only";
import { cookies } from "next/headers";
import { PROFILE_COOKIES } from "./profile-keys";

/**
 * The student's display name and onboarding state. The source of truth is localStorage on the device
 * (see profile-client.ts); the same values are mirrored into cookies so server-rendered pages can show
 * the name and skip onboarding without a flash of the wrong content.
 */
export async function getProfile() {
  const jar = await cookies();
  const raw = jar.get(PROFILE_COOKIES.name)?.value;
  let name = "";
  try {
    name = raw ? decodeURIComponent(raw).trim() : "";
  } catch {}
  return {
    name: name || "Guest",
    hasName: !!name,
    onboarded: jar.get(PROFILE_COOKIES.onboarded)?.value === "1",
  };
}
