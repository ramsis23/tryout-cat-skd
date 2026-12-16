"use client";

import { isTauri } from "./local/db";

/** Membuka tautan https di browser sistem (Tauri) atau tab baru (browser biasa). */
export async function openExternal(url: string) {
  if (!/^https:\/\//.test(url)) return;
  if (isTauri()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch (err) {
      console.error("Gagal membuka tautan", err);
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
