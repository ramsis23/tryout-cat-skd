"use client";

// Pemeriksa pembaruan aplikasi.
// - Windows/macOS: tauri-plugin-updater membaca latest.json di rilis GitHub terbaru,
//   memverifikasi tanda tangan paket, mengunduh & memasang, lalu aplikasi dibuka ulang.
// - Android: plugin updater tidak tersedia, jadi aplikasi hanya membaca rilis terbaru
//   lewat API GitHub dan menawarkan tautan unduhan APK (dipasang di atas versi lama).
// - Browser biasa (mode pengembangan): tidak ada pemeriksaan.
// Tidak ada data pengguna yang dikirim: hanya permintaan GET ke GitHub.

import { isTauri } from "./local/db";

export const RELEASES_URL = "https://github.com/ramsis23/tryout-cat-skd/releases/latest";
const LATEST_API = "https://api.github.com/repos/ramsis23/tryout-cat-skd/releases/latest";
const AUTO_KEY = "catskd.update.auto";
const DISMISS_KEY = "catskd.update.dismissed";
const CHECKED_KEY = "catskd.update.checked";

export type Platform = "desktop" | "android" | "web";

export type UpdateInfo = {
  version: string;
  currentVersion: string;
  notes: string;
  /** Desktop: unduh + pasang, melaporkan progres 0–1 (null bila ukuran tidak diketahui). */
  install?: (onProgress: (fraction: number | null) => void) => Promise<void>;
  /** Android: tautan langsung ke berkas APK (atau halaman rilis). */
  downloadUrl?: string;
};

export function platform(): Platform {
  if (!isTauri()) return "web";
  return /android/i.test(navigator.userAgent) ? "android" : "desktop";
}

export async function currentVersion(): Promise<string> {
  if (!isTauri()) return "dev";
  const { getVersion } = await import("@tauri-apps/api/app");
  return getVersion();
}

export function autoCheckEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setAutoCheck(on: boolean) {
  try {
    localStorage.setItem(AUTO_KEY, on ? "1" : "0");
  } catch {
    /* penyimpanan tidak tersedia */
  }
}

/** Versi yang sudah ditutup pengguna lewat tombol "Nanti" (tidak ditawarkan otomatis lagi). */
export function dismissedVersion(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function dismissVersion(v: string) {
  try {
    localStorage.setItem(DISMISS_KEY, v);
  } catch {
    /* abaikan */
  }
}

/** Pemeriksaan otomatis hanya sekali per sesi aplikasi. */
export function claimAutoCheck(): boolean {
  try {
    if (sessionStorage.getItem(CHECKED_KEY)) return false;
    sessionStorage.setItem(CHECKED_KEY, "1");
  } catch {
    /* tetap periksa */
  }
  return true;
}

/** Bandingkan versi semver sederhana "1.2.3" (awalan "v" diabaikan). */
export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string) => v.replace(/^v/i, "").split("-")[0].split(".").map((n) => parseInt(n, 10) || 0);
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

/** Ringkas catatan rilis Markdown menjadi teks pendek. */
function plainNotes(md: string | undefined | null, max = 600): string {
  const text = (md ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => !/^\s*(\||<|!\[)/.test(l)) // buang tabel, HTML, gambar
    .map((l) => l.replace(/^#+\s*/, "").replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/**
 * Periksa rilis terbaru. Mengembalikan null bila sudah versi terbaru atau
 * platform tidak mendukung. Melempar galat bila jaringan/verifikasi gagal.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const kind = platform();
  if (kind === "web") return null;
  const current = await currentVersion();

  if (kind === "desktop") {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check({ timeout: 15000 });
    if (!update) return null;
    return {
      version: update.version,
      currentVersion: current,
      notes: plainNotes(update.body),
      install: async (onProgress) => {
        let total = 0;
        let done = 0;
        await update.downloadAndInstall((ev) => {
          if (ev.event === "Started") {
            total = ev.data.contentLength ?? 0;
            onProgress(total ? 0 : null);
          } else if (ev.event === "Progress") {
            done += ev.data.chunkLength;
            onProgress(total ? Math.min(1, done / total) : null);
          } else if (ev.event === "Finished") {
            onProgress(1);
          }
        });
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      },
    };
  }

  // Android: baca rilis terbaru lewat API GitHub (mengizinkan CORS).
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(LATEST_API, { headers: { Accept: "application/vnd.github+json" }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`GitHub menjawab ${res.status}`);
    const rel = (await res.json()) as {
      tag_name?: string;
      body?: string;
      html_url?: string;
      assets?: { name: string; browser_download_url: string }[];
    };
    const version = (rel.tag_name ?? "").replace(/^v/i, "");
    if (!version || !isNewer(version, current)) return null;
    const apk = rel.assets?.find((a) => a.name.toLowerCase().endsWith(".apk"));
    return {
      version,
      currentVersion: current,
      notes: plainNotes(rel.body),
      downloadUrl: apk?.browser_download_url ?? rel.html_url ?? RELEASES_URL,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Pesan galat ramah untuk pengguna. */
export function updateErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/abort|timed? ?out|network|fetch|dns|connect/i.test(raw)) {
    return "Tidak dapat terhubung ke GitHub. Periksa koneksi internet lalu coba lagi.";
  }
  if (/signature/i.test(raw)) return "Berkas pembaruan gagal diverifikasi, sehingga tidak dipasang.";
  return raw ? `Pemeriksaan pembaruan gagal: ${raw}` : "Pemeriksaan pembaruan gagal.";
}
