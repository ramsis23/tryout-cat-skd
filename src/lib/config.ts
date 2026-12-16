// Konfigurasi aplikasi standalone (tanpa server).
/** Nama aplikasi untuk tampilan & watermark (bisa diganti lewat NEXT_PUBLIC_APP_NAME saat build). */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Simulasi CAT SKD CPNS";

/** Interval penyimpanan jawaban ke database lokal (SQLite). */
export const SYNC_INTERVAL_MS = 5_000;
