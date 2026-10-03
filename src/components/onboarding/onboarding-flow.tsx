"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  Loader2,
  MapPin,
  MapPinOff,
  Pencil,
  Sparkles,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { MAX_NAME_LENGTH } from "@/lib/profile-keys";
import {
  getLocationChoice,
  markOnboarded,
  requestPosition,
  saveName,
  setLocationChoice,
  syncProfileCookies,
  type LocationChoice,
} from "@/lib/profile-client";
import { cn } from "@/lib/utils";

const STEPS = ["Welcome", "Your name", "Location", "Done"] as const;
type Step = 0 | 1 | 2 | 3;
type LocState = LocationChoice | "asking" | null;

export function OnboardingFlow({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState(initialName);
  const [loc, setLoc] = useState<LocState>(null);
  const [finishing, setFinishing] = useState(false);
  const keyboard = useKeyboardInset();

  // Already onboarded on this device but the cookie mirror was lost: restore it and skip ahead.
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("replay") && syncProfileCookies()) router.replace("/map");
    const t = setTimeout(() => setLoc(getLocationChoice()), 0);
    return () => clearTimeout(t);
  }, [router]);

  const go = (s: Step) => setStep(s);

  function next() {
    if (step === 1) saveName(name);
    if (step < 3) go((step + 1) as Step);
  }

  function skip() {
    if (step === 0) {
      // Skip the whole setup; Done still lets them go back and fill things in.
      if (!loc) setLoc("skipped");
      go(3);
    } else if (step === 1) {
      setName("");
      saveName("");
      go(2);
    } else if (step === 2) {
      if (loc !== "granted") {
        setLoc("skipped");
        setLocationChoice("skipped");
      }
      go(3);
    }
  }

  async function askLocation() {
    setLoc("asking");
    try {
      await requestPosition();
      setLoc("granted");
      setLocationChoice("granted");
    } catch (reason) {
      const choice = reason === "denied" ? "denied" : "skipped";
      setLoc(choice);
      setLocationChoice(choice);
    }
  }

  function finish() {
    setFinishing(true);
    saveName(name);
    markOnboarded();
    router.replace("/map");
  }

  const primary =
    step === 0
      ? { label: "Get started", onClick: next }
      : step === 1
        ? { label: name.trim() ? "Next" : "Continue as Guest", onClick: next }
        : step === 2
          ? loc === "granted" || loc === "denied"
            ? { label: "Next", onClick: () => go(3) }
            : { label: loc === "asking" ? "Finding you…" : "Allow location", onClick: askLocation, busy: loc === "asking" }
          : { label: finishing ? "Opening map…" : "Find a food court", onClick: finish, busy: finishing };

  return (
    <div className="flex h-full flex-col" style={{ paddingBottom: keyboard }}>
      {/* Top bar: back (top-left, away from the thumb), progress, skip. */}
      <header className="flex items-center gap-2 px-2 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <div className="w-20">
          {step > 0 && (
            <Button variant="ghost" size="lg" className="px-2" onClick={() => go((step - 1) as Step)}>
              <ChevronLeft /> Back
            </Button>
          )}
        </div>
        <p className="flex-1 text-center text-caption font-semibold text-muted-foreground" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
        <div className="flex w-20 justify-end">
          {step < 3 && (
            <Button variant="ghost" size="lg" className="px-3 text-muted-foreground" onClick={skip}>
              Skip
            </Button>
          )}
        </div>
      </header>
      <div className="flex gap-1.5 px-4 pt-1" aria-hidden>
        {STEPS.map((s, i) => (
          <span key={s} className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
        ))}
      </div>

      <main
        key={step}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-8 pb-4 animate-in fade-in slide-in-from-right-4 duration-300 motion-reduce:animate-none"
      >
        {step === 0 && <WelcomeStep />}
        {step === 1 && <NameStep name={name} setName={setName} onSubmit={next} />}
        {step === 2 && <LocationStep loc={loc} />}
        {step === 3 && <DoneStep name={name} loc={loc} onEdit={go} />}
      </main>

      {/* Thumb zone */}
      <footer className="px-4 pt-2 pb-safe">
        <Button
          // New element per step: otherwise the tap on "Get started" turns the same <button> into the name
          // form's submit button before the click finishes, and that one tap also submits step 2.
          key={step}
          size="xl"
          className="mb-2 w-full"
          // Step 1 submits the name form instead, so the keyboard's "Next" key and this button behave the same.
          onClick={step === 1 ? undefined : primary.onClick}
          disabled={"busy" in primary && primary.busy}
          type={step === 1 ? "submit" : "button"}
          form={step === 1 ? "name-form" : undefined}
        >
          {"busy" in primary && primary.busy ? <Loader2 className="animate-spin" /> : null}
          {primary.label}
          {!("busy" in primary && primary.busy) && step !== 2 && <ArrowRight />}
        </Button>
      </footer>
    </div>
  );
}

function StepIcon({ icon: Icon, tone = "primary" }: { icon: React.ElementType; tone?: "primary" | "muted" }) {
  return (
    <span
      className={cn(
        "grid size-16 place-items-center rounded-2xl pf-pop",
        tone === "primary" ? "bg-secondary text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="size-8" />
    </span>
  );
}

function WelcomeStep() {
  const points = [
    { icon: UtensilsCrossed, text: "Order the portion you'll actually finish" },
    { icon: Camera, text: "Snap your plate after eating" },
    { icon: Sparkles, text: "Earn points and redeem rewards" },
  ];
  return (
    <div className="flex flex-col gap-6">
      <Logo className="text-xl" />
      <div>
        <h1 className="text-title">Eat well, waste less, get rewarded.</h1>
        <p className="mt-2 text-body text-muted-foreground">
          PlateFit helps NTU food courts serve portions that get finished — and rewards you for finishing them.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {points.map((p) => (
          <li key={p.text} className="surface flex items-center gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <p.icon className="size-5" />
            </span>
            <span className="text-body font-medium">{p.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NameStep({ name, setName, onSubmit }: { name: string; setName: (n: string) => void; onSubmit: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <form
      id="name-form"
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <StepIcon icon={UserRound} />
      <div>
        <h1 className="text-title">What should we call you?</h1>
        <p className="mt-2 text-body text-muted-foreground">
          Shown on your points card. Leave it blank to stay a Guest — you can add it later in Profile.
        </p>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-caption font-semibold text-muted-foreground">First name</span>
        <input
          ref={inputRef}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={() => setTimeout(() => inputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 300)}
          maxLength={MAX_NAME_LENGTH}
          type="text"
          inputMode="text"
          autoComplete="given-name"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="e.g. Wei Ling"
          className="h-14 rounded-xl border-2 border-input bg-card px-4 text-lg font-semibold outline-none transition focus:border-primary focus:ring-4 focus:ring-ring/20"
        />
      </label>
    </form>
  );
}

function LocationStep({ loc }: { loc: LocState }) {
  return (
    <div className="flex flex-col gap-6">
      <StepIcon icon={loc === "denied" ? MapPinOff : MapPin} tone={loc === "denied" ? "muted" : "primary"} />
      <div>
        <h1 className="text-title">Find the closest food court</h1>
        <p className="mt-2 text-body text-muted-foreground">
          PlateFit uses your location to sort food courts by walking distance. It stays on your phone and is never
          stored.
        </p>
      </div>
      <div role="status" aria-live="polite">
        {loc === "granted" && (
          <p className="surface flex items-center gap-3 p-4 text-body font-semibold">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground pf-pop">
              <Check className="size-4" strokeWidth={3} />
            </span>
            Location is on
          </p>
        )}
        {loc === "denied" && (
          <p className="surface p-4 text-body">
            <span className="block font-semibold">Location is blocked — no problem.</span>
            <span className="text-muted-foreground">
              You&apos;ll see every food court instead. To turn it on later, allow location for this site in your
              browser settings.
            </span>
          </p>
        )}
        {(loc === null || loc === "skipped" || loc === "asking") && (
          <p className="text-caption text-muted-foreground">
            Your browser will ask for permission next. You can skip this and still see every food court.
          </p>
        )}
      </div>
    </div>
  );
}

function DoneStep({ name, loc, onEdit }: { name: string; loc: LocState; onEdit: (s: Step) => void }) {
  const display = name.trim() || "Guest";
  return (
    <div className="flex flex-col gap-6">
      <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-raised)] pf-pop">
        <Check className="size-8" strokeWidth={3} />
      </span>
      <div>
        <h1 className="text-title">You&apos;re all set, {display}!</h1>
        <p className="mt-2 text-body text-muted-foreground">Pick a food court, order, and scan your plate to earn points.</p>
      </div>
      <ul className="surface divide-y">
        <SummaryRow label="Name" value={display} onEdit={() => onEdit(1)} />
        <SummaryRow
          label="Location"
          value={loc === "granted" ? "On — sorted by distance" : "Off — showing all food courts"}
          onEdit={() => onEdit(2)}
        />
      </ul>
      <p className="text-caption text-muted-foreground">You can change these any time from your profile.</p>
    </div>
  );
}

function SummaryRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <li className="flex items-center gap-3 py-1 pr-1 pl-4">
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-muted-foreground">{label}</span>
        <span className="block truncate text-body font-semibold">{value}</span>
      </span>
      <Button variant="ghost" size="lg" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>
        <Pencil /> Edit
      </Button>
    </li>
  );
}
