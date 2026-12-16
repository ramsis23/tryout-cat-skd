"use client";

// Fullscreen API lintas browser (Safari lama memakai prefix webkit). iPhone tidak
// mendukung fullscreen untuk halaman web: fullscreenSupported() = false.
import { useSyncExternalStore } from "react";

type WebkitDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type KeyboardLock = { lock?: (keys?: string[]) => Promise<void> };

const doc = () => document as WebkitDocument;
/** Batas tunggu permintaan layar penuh; browser normal menjawab seketika. */
const FULLSCREEN_TIMEOUT_MS = 2000;

export function fullscreenSupported(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(doc().fullscreenEnabled || doc().webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(doc().fullscreenElement ?? doc().webkitFullscreenElement);
}

/** Masuk layar penuh. Harus dipanggil langsung dari klik/tap pengguna. */
export async function enterFullscreen(): Promise<boolean> {
  if (!fullscreenSupported() || isFullscreen()) return isFullscreen();
  const el = document.documentElement as WebkitElement;
  try {
    const req = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : Promise.resolve(el.webkitRequestFullscreen?.());
    // Beberapa webview tidak pernah menjawab permintaan ini: batasi waktu tunggu.
    await Promise.race([req, new Promise((resolve) => setTimeout(resolve, FULLSCREEN_TIMEOUT_MS))]);
    if (isFullscreen()) {
      // Chrome/Edge: Esc harus ditekan lama untuk keluar (Keyboard Lock API).
      await (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard?.lock?.(["Escape"]);
    }
  } catch {
    // Ditolak browser (mis. bukan dari gesture pengguna).
  }
  return isFullscreen();
}

function subscribe(cb: () => void) {
  document.addEventListener("fullscreenchange", cb);
  document.addEventListener("webkitfullscreenchange", cb);
  return () => {
    document.removeEventListener("fullscreenchange", cb);
    document.removeEventListener("webkitfullscreenchange", cb);
  };
}

/** Status layar penuh terkini (false saat prerender). */
export function useIsFullscreen(): boolean {
  return useSyncExternalStore(subscribe, isFullscreen, () => false);
}
