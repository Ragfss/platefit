"use client";

import { useEffect, useState } from "react";

/**
 * Height of the on-screen keyboard in px (0 when closed).
 * Android Chrome resizes the layout itself (viewport `interactive-widget=resizes-content`), so this stays 0
 * there; iOS Safari overlays the keyboard instead, and this lets us lift the bottom actions above it.
 */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return inset;
}
