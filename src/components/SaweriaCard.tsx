"use client";

import { Coffee, ExternalLink, Heart, QrCode } from "lucide-react";
import { openExternal } from "@/lib/open-external";

export const SAWERIA_URL = "https://saweria.co/ramsis";

/**
 * Ajakan dukungan sukarela lewat Saweria (QR + tautan).
 *  - "card": mengisi slot kosong di grid paket (setinggi kartu paket)
 *  - "wide": banner mendatar di halaman hasil ujian
 */
export function SaweriaCard({ variant = "card" }: { variant?: "card" | "wide" }) {
  const wide = variant === "wide";
  return (
    <aside
      aria-label="Dukung pengembang lewat Saweria"
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 p-5 shadow-sm ring-1 ring-amber-200 ${
        wide ? "flex flex-col items-center gap-5 sm:flex-row sm:items-center" : "flex flex-col items-center text-center"
      }`}
    >
      {/* Ornamen uap kopi */}
      <Coffee className="pointer-events-none absolute -right-6 -top-6 size-32 rotate-12 text-amber-200/60" aria-hidden />

      <div className={`relative ${wide ? "order-2 shrink-0 sm:order-1" : "mb-3"}`}>
        <div className="rounded-2xl bg-white p-2.5 shadow-md ring-4 ring-amber-300/70">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer */}
          <img
            src="/saweria-qr.png"
            alt="QR code Saweria untuk traktir kopi"
            width={300}
            height={300}
            className={wide ? "size-36 sm:size-40" : "size-40"}
            draggable={false}
          />
        </div>
        <span className="absolute -bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
          <QrCode className="size-3" aria-hidden /> Scan saya
        </span>
      </div>

      <div className={`relative ${wide ? "order-1 flex-1 text-center sm:order-2 sm:text-left" : "flex flex-1 flex-col items-center"}`}>
        <p className={`mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 ${wide ? "" : "mt-2"}`}>
          <Heart className="size-3.5 fill-rose-500 text-rose-500" aria-hidden /> Dukung aplikasi ini
        </p>
        <h2 className="text-lg font-extrabold leading-snug text-slate-900">
          {wide ? "Semoga latihannya bermanfaat! Traktir kopi, yuk? ☕" : "Traktir Kopi untuk Pengembang ☕"}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Aplikasi ini gratis dan bebas iklan. Kalau membantu persiapan SKD-mu, sisihkan <b>seikhlasnya</b> untuk secangkir
          kopi agar paket soal & fiturnya terus diperbarui. Berapa pun nominalnya sangat berarti. 🙏
        </p>
        <div className={`mt-3 flex flex-wrap items-center gap-2 ${wide ? "justify-center sm:justify-start" : "justify-center"}`}>
          <button
            type="button"
            onClick={() => void openExternal(SAWERIA_URL)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            <Coffee className="size-4" aria-hidden /> Traktir via Saweria
            <ExternalLink className="size-3.5 opacity-80" aria-hidden />
          </button>
          <span className="text-xs text-slate-500">Scan QR dengan e-wallet / m-banking (QRIS), atau buka saweria.co/ramsis</span>
        </div>
      </div>
    </aside>
  );
}
