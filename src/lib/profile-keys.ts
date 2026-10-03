export const PROFILE_COOKIES = { name: "pf_name", onboarded: "pf_onboarded" } as const;

export const PROFILE_STORAGE = {
  name: "platefit.name",
  onboarded: "platefit.onboarded",
  /** Last known geolocation choice: "granted" | "denied" | "skipped". */
  location: "platefit.location",
} as const;

export const MAX_NAME_LENGTH = 30;
