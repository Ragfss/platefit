"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LocateFixed, MapPin, MapPinOff, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_NAME_LENGTH } from "@/lib/profile-keys";
import {
  queryPermission,
  requestPosition,
  resetOnboarding,
  saveName,
  setLocationChoice,
} from "@/lib/profile-client";
import { ConfirmDialog } from "./confirm-dialog";

type Loc = "checking" | "on" | "off" | "blocked" | "asking";

export function ProfileSettings({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(initialName);
  const [loc, setLoc] = useState<Loc>("checking");
  const [replayOpen, setReplayOpen] = useState(false);

  useEffect(() => {
    queryPermission("geolocation").then((p) => setLoc(p === "granted" ? "on" : p === "denied" ? "blocked" : "off"));
  }, []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    saveName(name);
    setSaved(name.trim());
    (document.activeElement as HTMLElement | null)?.blur();
    toast.success(name.trim() ? `Saved — hi ${name.trim()}!` : "Saved — you'll show as Guest");
    router.refresh();
  }

  async function enableLocation() {
    setLoc("asking");
    try {
      await requestPosition();
      setLocationChoice("granted");
      setLoc("on");
      toast.success("Location on — the map will sort food courts by distance");
    } catch (reason) {
      if (reason === "denied") setLocationChoice("denied");
      setLoc(reason === "denied" ? "blocked" : "off");
      if (reason !== "denied") toast.error("Couldn't get your location. Try again outside or near a window.");
    }
  }

  const dirty = name.trim() !== saved;

  return (
    <>
      <form onSubmit={save} className="surface flex flex-col gap-3 p-4">
        <label className="flex flex-col gap-2">
          <span className="text-subtitle">Your name</span>
          <span className="text-caption text-muted-foreground">Shown on your points card. Leave blank to be Guest.</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="done"
            placeholder="Guest"
            className="h-12 rounded-xl border-2 border-input bg-card px-3 text-base font-semibold outline-none transition focus:border-primary focus:ring-4 focus:ring-ring/20"
          />
        </label>
        <Button type="submit" size="lg" disabled={!dirty}>
          {dirty ? "Save name" : <><Check /> Saved</>}
        </Button>
      </form>

      <section className="surface flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
            {loc === "blocked" ? <MapPinOff className="size-5" /> : <MapPin className="size-5" />}
          </span>
          <div className="flex-1" role="status" aria-live="polite">
            <p className="text-subtitle">Location</p>
            <p className="text-caption text-muted-foreground">
              {loc === "checking" && "Checking…"}
              {loc === "on" && "On — food courts are sorted by distance."}
              {loc === "off" && "Off — the map shows every food court."}
              {loc === "asking" && "Waiting for your browser…"}
              {loc === "blocked" &&
                "Blocked in your browser. Allow location for this site in your browser's site settings, then reload."}
            </p>
          </div>
        </div>
        {(loc === "off" || loc === "asking") && (
          <Button size="lg" variant="outline" onClick={enableLocation} disabled={loc === "asking"}>
            {loc === "asking" ? <Loader2 className="animate-spin" /> : <LocateFixed />} Turn on location
          </Button>
        )}
      </section>

      <Button variant="outline" size="lg" onClick={() => setReplayOpen(true)}>
        <RotateCcw /> Replay welcome screens
      </Button>

      <ConfirmDialog
        open={replayOpen}
        onOpenChange={setReplayOpen}
        title="Replay the welcome screens?"
        description="Your name, points and orders stay as they are."
        confirmLabel="Replay"
        onConfirm={() => {
          resetOnboarding();
          router.push("/welcome?replay");
        }}
      />
    </>
  );
}
