"use client";

/**
 * Live-capture-only camera.
 *
 * Two modes, picked automatically:
 *  1. Live viewfinder (getUserMedia) — laptops / desktops on a secure origin (localhost or https).
 *     There is no file picker at all, so gallery uploads are impossible in this mode.
 *  2. Native camera (<input type="file" accept="image/*" capture="environment">) — phones.
 *     iOS Safari and Android Chrome open the camera directly when `capture` is set, with no
 *     gallery option. LIMITATION: `capture` is only a hint. Some Android browsers/OEM camera
 *     apps still offer a gallery shortcut, and desktop browsers ignore it and show a file picker.
 *     As a second line of defence we reject files whose lastModified timestamp is more than a
 *     couple of minutes old, which catches most (not all) camera-roll picks. Browsers give a
 *     web page no reliable way to prove an image came from the camera.
 *  getUserMedia also needs a secure origin, so a phone opening the dev server over plain
 *  http://<laptop-ip>:3000 always falls back to mode 2.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

const MAX_PHOTO_AGE_MS = 2 * 60 * 1000;

export type CapturedPhoto = { base64: string; mediaType: "image/jpeg"; previewUrl: string };

type Mode = "detecting" | "live" | "native";

export function CameraCapture({ onCapture }: { onCapture: (photo: CapturedPhoto) => void }) {
  const [mode, setMode] = useState<Mode>("detecting");
  const [liveError, setLiveError] = useState<string | null>(null);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const canLive = !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
    // Defer the state update so it isn't a synchronous setState inside the effect body.
    const t = setTimeout(() => setMode(canLive && !coarse ? "live" : "native"), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        if (cancelled) return;
        setLiveError("Camera access was blocked, so the device camera app will be used instead.");
        setMode("native");
      });
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [mode, stopStream]);

  async function snapLive() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const photo = await drawToJpeg(video, video.videoWidth, video.videoHeight);
    stopStream();
    onCapture(photo);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNativeError("Please take a photo of your plate.");
      return;
    }
    // Heuristic gallery check (see note at top of file).
    if (Date.now() - file.lastModified > MAX_PHOTO_AGE_MS) {
      setNativeError("That looks like a saved photo. Please take a new photo of your plate right now.");
      return;
    }
    setNativeError(null);
    try {
      onCapture(await fileToJpeg(file));
    } catch {
      setNativeError("Couldn't read that photo. Please try again.");
    }
  }

  if (mode === "detecting") {
    return <div className="aspect-[4/3] w-full animate-pulse rounded-2xl bg-muted" />;
  }

  if (mode === "live") {
    return (
      <div className="flex flex-col gap-3">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
          <div className="pointer-events-none absolute inset-6 rounded-[40%] border-2 border-dashed border-white/50" />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
            <span className="size-2 animate-pulse rounded-full bg-red-500" /> LIVE
          </span>
        </div>
        <Button size="xl" className="w-full" onClick={snapLive}>
          <Camera /> Capture plate
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-primary" /> Live camera only — uploads are disabled
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        onClick={() => inputRef.current?.click()}
        className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 text-primary transition hover:bg-primary/10 active:scale-[0.99]"
      >
        <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
          <Camera className="size-7" />
        </span>
        <span className="font-bold">Tap to open camera</span>
        <span className="px-6 text-center text-xs text-muted-foreground">Fit your whole plate or bowl in the frame</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFile}
      />
      {(nativeError || liveError) && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          {nativeError ? <TriangleAlert className="mt-0.5 size-4 shrink-0" /> : <CameraOff className="mt-0.5 size-4 shrink-0" />}
          {nativeError ?? liveError}
        </p>
      )}
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-primary" /> Photos must be taken live — saved photos are rejected
      </p>
    </div>
  );
}

const MAX_DIM = 1280;

async function drawToJpeg(source: CanvasImageSource, w: number, h: number): Promise<CapturedPhoto> {
  const scale = Math.min(1, MAX_DIM / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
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
