"use client";

/**
 * Full-screen, live-capture-only camera.
 *
 * - Live viewfinder via getUserMedia on any secure origin (localhost or https). There is no file picker in
 *   this mode, so gallery uploads are impossible.
 * - Camera permission is asked only when the student taps "Open camera", after a one-line explanation.
 * - Flash uses the camera "torch" where the browser exposes it (Android Chrome, rear camera). iOS Safari
 *   doesn't expose the torch to web pages, so the toggle shows as unavailable there. "Auto" samples frame
 *   brightness at capture time and fires the torch only in dim light.
 * - Fallback when getUserMedia isn't available (plain http on a phone, very old browsers): the phone's own
 *   camera app via <input capture="environment">. `capture` is only a hint — some Android browsers still offer
 *   a gallery shortcut — so we also reject files whose lastModified is more than 2 minutes old. Browsers give
 *   web pages no reliable way to prove a photo came from the camera.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  CameraOff,
  Check,
  Loader2,
  RotateCcw,
  ScanLine,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { queryPermission } from "@/lib/profile-client";
import { cn } from "@/lib/utils";

const MAX_PHOTO_AGE_MS = 2 * 60 * 1000;
const MAX_DIM = 1280;
/** Average frame luminance (0–1) below which "auto" flash fires. */
const DIM_LIGHT = 0.3;

export type CapturedPhoto = { base64: string; mediaType: "image/jpeg"; previewUrl: string };

type Flash = "auto" | "on" | "off";
type Facing = "environment" | "user";
type Phase =
  | { name: "closed" }
  | { name: "explain" }
  | { name: "starting" }
  | { name: "live" }
  | { name: "preview"; photo: CapturedPhoto }
  | { name: "blocked" }
  | { name: "error"; message: string };

const FLASH_NEXT: Record<Flash, Flash> = { auto: "on", on: "off", off: "auto" };
const FLASH_UI: Record<Flash, { icon: LucideIcon; label: string }> = {
  auto: { icon: Zap, label: "Auto" },
  on: { icon: Zap, label: "On" },
  off: { icon: ZapOff, label: "Off" },
};

export function CameraCapture({ onCapture }: { onCapture: (photo: CapturedPhoto) => void }) {
  const [phase, setPhase] = useState<Phase>({ name: "closed" });
  const [liveSupported, setLiveSupported] = useState<boolean | null>(null);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>("environment");
  const [canFlip, setCanFlip] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [flash, setFlash] = useState<Flash>("auto");
  const [shutter, setShutter] = useState(false);
  // Shutter stays disabled until the first frame arrives; a tap before that would capture nothing.
  const [videoReady, setVideoReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setLiveSupported(!!navigator.mediaDevices?.getUserMedia && window.isSecureContext), 0);
    return () => clearTimeout(t);
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stopStream, [stopStream]);

  // Lock page scroll while the full-screen camera is open; Escape closes it.
  const open = phase.name !== "closed";
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close is stable enough for a keydown listener
  }, [open]);

  async function startStream(face: Facing = facing) {
    stopStream();
    setVideoReady(false);
    setPhase({ name: "starting" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: face }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      setTorchSupported(!!caps.torch);
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      setCanFlip(cams.length > 1);
      setPhase({ name: "live" });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      console.warn(`[camera] getUserMedia failed: ${name || e}`);
      if (name === "NotAllowedError" || name === "SecurityError") setPhase({ name: "blocked" });
      else if (name === "NotFoundError" || name === "OverconstrainedError")
        setPhase({ name: "error", message: "No camera was found on this device." });
      else
        setPhase({
          name: "error",
          message:
            "The camera couldn't start. Close other apps using it (FaceTime, Zoom), and on a Mac check System Settings → Privacy & Security → Camera, then try again.",
        });
    }
  }

  // The <video> only mounts in the "live" phase, so attach the stream once it exists.
  useEffect(() => {
    if (phase.name === "live" && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [phase.name]);

  // Keep the torch in sync with "on" while the viewfinder is live.
  useEffect(() => {
    if (phase.name !== "live" || !torchSupported) return;
    setTorch(flash === "on");
  }, [flash, phase.name, torchSupported]);

  async function setTorch(on: boolean) {
    const track = streamRef.current?.getVideoTracks()[0];
    try {
      await track?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    } catch {}
  }

  async function openCamera() {
    setNativeError(null);
    console.info(`[camera] open: live=${liveSupported} secure=${window.isSecureContext} gum=${!!navigator.mediaDevices?.getUserMedia}`);
    if (!liveSupported) {
      inputRef.current?.click();
      return;
    }
    // Open the full-screen camera straight away so a tap always shows something, then decide what to ask.
    setPhase({ name: "starting" });
    try {
      // Some Safari versions never settle permissions.query for the camera; don't wait on it forever.
      const perm = await Promise.race([
        queryPermission("camera"),
        new Promise<null>((r) => setTimeout(() => r(null), 1500)),
      ]);
      console.info(`[camera] permission: ${perm}`);
      if (perm === "granted") startStream();
      else if (perm === "denied") setPhase({ name: "blocked" });
      else setPhase({ name: "explain" });
    } catch (e) {
      console.error("[camera] open failed", e);
      setPhase({ name: "error", message: "The camera couldn't start. Please try again." });
    }
  }

  function close() {
    stopStream();
    setPhase({ name: "closed" });
  }

  async function snap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    let flashed = false;
    if (torchSupported && flash === "auto" && frameBrightness(video) < DIM_LIGHT) {
      await setTorch(true);
      await new Promise((r) => setTimeout(r, 350)); // let exposure settle
      flashed = true;
    }
    setShutter(true);
    navigator.vibrate?.(12);
    setTimeout(() => setShutter(false), 180);
    const photo = await drawToJpeg(video, video.videoWidth, video.videoHeight, facing === "user");
    if (flashed) await setTorch(false);
    stopStream();
    setPhase({ name: "preview", photo });
  }

  function flip() {
    const next: Facing = facing === "environment" ? "user" : "environment";
    setFacing(next);
    startStream(next);
  }

  function retake() {
    if (liveSupported) startStream();
    else {
      setPhase({ name: "closed" });
      inputRef.current?.click();
    }
  }

  function confirm(photo: CapturedPhoto) {
    setPhase({ name: "closed" });
    onCapture(photo);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNativeError("Please take a photo of your plate.");
    if (Date.now() - file.lastModified > MAX_PHOTO_AGE_MS) {
      return setNativeError("That looks like a saved photo. Please take a new photo of your plate right now.");
    }
    try {
      setPhase({ name: "preview", photo: await fileToJpeg(file) });
    } catch {
      setNativeError("Couldn't read that photo. Please try again.");
    }
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-4">
        {/* Scanner window: tapping anywhere on it opens the camera. */}
        <button
          onClick={openCamera}
          disabled={liveSupported === null}
          aria-label="Start scanning your plate"
          className="group relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-[1.75rem] bg-[radial-gradient(120%_90%_at_50%_0%,oklch(0.42_0.12_152),oklch(0.16_0.03_165)_70%)] text-white shadow-[var(--shadow-raised)] transition duration-300 ease-[var(--ease-spring)] active:scale-[0.97]"
        >
          {(["top-4 left-4 border-t-4 border-l-4 rounded-tl-2xl", "top-4 right-4 border-t-4 border-r-4 rounded-tr-2xl", "bottom-4 left-4 border-b-4 border-l-4 rounded-bl-2xl", "bottom-4 right-4 border-b-4 border-r-4 rounded-br-2xl"] as const).map((c) => (
            <span key={c} className={cn("absolute size-10 border-emerald-400", c)} aria-hidden />
          ))}
          <span
            className="pf-scanline absolute inset-x-6 h-0.5 bg-emerald-400 shadow-[0_0_16px_4px_rgb(52_211_153/0.6)]"
            aria-hidden
          />
          <span className="relative flex flex-col items-center gap-3">
            <span className="grid size-20 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 transition group-hover:bg-white/15">
              <ScanLine className="size-10 text-emerald-300" aria-hidden />
            </span>
            <span className="text-subtitle">Tap to scan your plate</span>
            <span className="text-caption text-white/70">AI checks how much food is left</span>
          </span>
        </button>
        <ul className="grid grid-cols-3 gap-2 text-center text-caption text-muted-foreground">
          <Tip n={1}>Whole plate in frame</Tip>
          <Tip n={2}>Shoot from above</Tip>
          <Tip n={3}>Leftovers stay on plate</Tip>
        </ul>
        {liveSupported === false && (
          <p className="rounded-xl bg-muted p-3 text-caption text-muted-foreground">
            The in-app camera needs a secure (https) connection, so your phone&apos;s camera app will open instead.
          </p>
        )}
        {nativeError && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-body text-amber-900 ring-1 ring-amber-200" role="alert">
            <CameraOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            {nativeError}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-2">
          <Button size="xl" className="w-full" onClick={openCamera} disabled={liveSupported === null}>
            <Camera /> Start scan
          </Button>
          <p className="text-center text-caption text-muted-foreground">Live photos only — saved photos can&apos;t be used</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={onFile}
          tabIndex={-1}
          aria-hidden
        />
      </div>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Camera"
            className="fixed inset-0 z-[60] flex flex-col bg-black text-white animate-in fade-in-0 zoom-in-[0.98] duration-300"
          >
            {/* Top bar: close (top-left), flash + flip (top-right) — all far from the shutter. */}
            <div className="flex items-center justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
              <OverlayButton onClick={close} label="Close camera" icon={X} />
              {phase.name === "live" && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => torchSupported && setFlash(FLASH_NEXT[flash])}
                    disabled={!torchSupported}
                    aria-label={torchSupported ? `Flash: ${FLASH_UI[flash].label}. Tap to change.` : "Flash not available"}
                    className={cn(
                      "flex h-11 items-center gap-1.5 rounded-full px-3.5 text-caption font-bold ring-1 ring-white/15 backdrop-blur-xl transition active:scale-95",
                      !torchSupported
                        ? "bg-black/30 text-white/50"
                        : flash === "on"
                          ? "bg-amber-300 text-black"
                          : "bg-black/30 text-white hover:bg-white/20",
                    )}
                  >
                    {(() => {
                      const Icon = torchSupported ? FLASH_UI[flash].icon : ZapOff;
                      return <Icon className={cn("size-4", flash === "auto" && torchSupported && "fill-current")} aria-hidden />;
                    })()}
                    Flash: {torchSupported ? FLASH_UI[flash].label : "n/a"}
                  </button>
                  {canFlip && <OverlayButton onClick={flip} label="Switch camera" icon={SwitchCamera} />}
                </div>
              )}
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
              {phase.name === "explain" && (
                <OverlayMessage icon={Camera} title="PlateFit needs camera access to scan your plate.">
                  It&apos;s only used while this screen is open. Photos aren&apos;t saved to your gallery.
                </OverlayMessage>
              )}
              {phase.name === "starting" && (
                <p className="flex items-center gap-2 text-body font-semibold" role="status">
                  <Loader2 className="size-5 animate-spin" aria-hidden /> Starting camera…
                </p>
              )}
              {phase.name === "blocked" && (
                <OverlayMessage icon={CameraOff} title="Camera access is blocked">
                  Allow camera for this site in your browser&apos;s settings (tap the icon next to the address bar), then
                  try again. On a Mac, also turn on your browser under System Settings → Privacy &amp; Security → Camera.
                </OverlayMessage>
              )}
              {phase.name === "error" && (
                <OverlayMessage icon={CameraOff} title="Camera unavailable">
                  {phase.message}
                </OverlayMessage>
              )}
              {phase.name === "live" && (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onPlaying={() => setVideoReady(true)}
                    className={cn("size-full object-cover", facing === "user" && "-scale-x-100")}
                  />
                  <div
                    // Centred on both axes; sized by the smaller of width/height so it stays a circle in any orientation.
                    className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[min(80%,60dvh)] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-white/60"
                    aria-hidden
                  />
                  <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/35 px-3.5 py-1.5 text-caption font-semibold ring-1 ring-white/15 backdrop-blur-xl">
                    Fit your plate in the circle
                  </p>
                  <span className={cn("pointer-events-none absolute inset-0 bg-white transition-opacity", shutter ? "opacity-80" : "opacity-0")} />
                </>
              )}
              {phase.name === "preview" && (
                // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
                <img src={phase.photo.previewUrl} alt="Photo of your plate" className="size-full object-contain" />
              )}
            </div>

            {/* Thumb zone */}
            <div className="px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
              {phase.name === "explain" && (
                <Button size="xl" className="w-full" onClick={() => startStream()}>
                  <Camera /> Allow camera
                </Button>
              )}
              {(phase.name === "blocked" || phase.name === "error") && (
                <div className="grid gap-3">
                  <Button size="xl" className="w-full" onClick={() => startStream()}>
                    Try again
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    className="w-full text-white hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      close();
                      inputRef.current?.click();
                    }}
                  >
                    Use my phone&apos;s camera app instead
                  </Button>
                </div>
              )}
              {phase.name === "live" && (
                <div className="flex justify-center">
                  <button
                    onClick={snap}
                    disabled={!videoReady}
                    aria-label={videoReady ? "Take photo" : "Camera starting"}
                    className="group grid size-20 place-items-center rounded-full border-4 border-white transition disabled:opacity-40"
                  >
                    <span className="size-16 rounded-full bg-white transition-transform duration-200 ease-[var(--ease-spring)] group-active:scale-[0.85]" />
                  </button>
                </div>
              )}
              {phase.name === "preview" && (
                <div className="grid grid-cols-[1fr_1.4fr] gap-4">
                  <Button
                    size="xl"
                    variant="outline"
                    className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    onClick={retake}
                  >
                    <RotateCcw /> Retake
                  </Button>
                  <Button size="xl" onClick={() => confirm(phase.photo)}>
                    <Check /> Use photo
                  </Button>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function Tip({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex flex-col items-center gap-1">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-numeric text-caption font-bold text-primary">
        {n}
      </span>
      {children}
    </li>
  );
}

function OverlayButton({ onClick, label, icon: Icon }: { onClick: () => void; label: string; icon: LucideIcon }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-black/30 ring-1 ring-white/15 backdrop-blur-xl transition hover:bg-white/20 active:scale-90"
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

function OverlayMessage({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <div className="flex max-w-xs flex-col items-center gap-3 px-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-white/10">
        <Icon className="size-8" aria-hidden />
      </span>
      <p className="text-subtitle">{title}</p>
      <p className="text-body text-white/75">{children}</p>
    </div>
  );
}

/** Average luminance (0–1) of a tiny downscaled frame. */
function frameBrightness(video: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 24;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  return sum / (data.length / 4) / 255;
}

async function drawToJpeg(source: CanvasImageSource, w: number, h: number, mirror = false): Promise<CapturedPhoto> {
  const scale = Math.min(1, MAX_DIM / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  return { base64: dataUrl.split(",")[1], mediaType: "image/jpeg", previewUrl: dataUrl };
}

function fileToJpeg(file: File): Promise<CapturedPhoto> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      drawToJpeg(img, img.naturalWidth, img.naturalHeight)
        .then(resolve, reject)
        .finally(() => URL.revokeObjectURL(url));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode failed"));
    };
    img.src = url;
  });
}
