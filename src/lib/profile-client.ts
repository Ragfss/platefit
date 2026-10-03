import { MAX_NAME_LENGTH, PROFILE_COOKIES, PROFILE_STORAGE } from "./profile-keys";

export type LocationChoice = "granted" | "denied" | "skipped";

const YEAR = 60 * 60 * 24 * 365;

function setCookie(name: string, value: string | null) {
  document.cookie =
    value === null
      ? `${name}=; path=/; max-age=0; samesite=lax`
      : `${name}=${encodeURIComponent(value)}; path=/; max-age=${YEAR}; samesite=lax`;
}

// localStorage can throw (private mode, blocked storage); the cookie mirror still works then.
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}
function load(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveName(name: string) {
  const clean = name.trim().slice(0, MAX_NAME_LENGTH);
  store(PROFILE_STORAGE.name, clean || null);
  setCookie(PROFILE_COOKIES.name, clean || null);
}

export function markOnboarded() {
  store(PROFILE_STORAGE.onboarded, "1");
  setCookie(PROFILE_COOKIES.onboarded, "1");
}

/** Restores the cookie mirror if only localStorage survived (e.g. cookies were cleared). */
export function syncProfileCookies() {
  if (load(PROFILE_STORAGE.onboarded) !== "1") return false;
  setCookie(PROFILE_COOKIES.onboarded, "1");
  const name = load(PROFILE_STORAGE.name);
  if (name) setCookie(PROFILE_COOKIES.name, name);
  return true;
}

export function resetOnboarding() {
  store(PROFILE_STORAGE.onboarded, null);
  setCookie(PROFILE_COOKIES.onboarded, null);
}

export function getLocationChoice(): LocationChoice | null {
  return load(PROFILE_STORAGE.location) as LocationChoice | null;
}
export function setLocationChoice(choice: LocationChoice) {
  store(PROFILE_STORAGE.location, choice);
}

export type Coords = { lat: number; lng: number };

/** Promise wrapper around geolocation; rejects with "denied" | "unavailable" | "timeout". */
export function requestPosition(timeoutMs = 10_000): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject("unavailable");
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(e.code === e.PERMISSION_DENIED ? "denied" : e.code === e.TIMEOUT ? "timeout" : "unavailable"),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/** "granted" | "denied" | "prompt", or null where the Permissions API can't tell us. */
export async function queryPermission(name: "geolocation" | "camera"): Promise<PermissionState | null> {
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state;
  } catch {
    return null;
  }
}
