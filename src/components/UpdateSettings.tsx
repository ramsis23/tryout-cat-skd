"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { UpdateCard } from "@/components/UpdateNotice";
import { Alert, Button } from "@/components/ui";
import { openExternal } from "@/lib/open-external";
import {
  RELEASES_URL,
  autoCheckEnabled,
  checkForUpdate,
  currentVersion,
  platform,
  setAutoCheck,
  updateErrorMessage,
  type Platform,
  type UpdateInfo,
} from "@/lib/updater";

type Status = { kind: "idle" } | { kind: "checking" } | { kind: "latest" } | { kind: "error"; text: string } | { kind: "found"; info: UpdateInfo };

/** Bagian "Pembaruan Aplikasi" di halaman Profil. */
export function UpdateSettings() {
  const [plat, setPlat] = useState<Platform | null>(null);
  const [version, setVersion] = useState<string>("");
  const [auto, setAuto] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  // Platform & pengaturan baru terbaca di klien (halaman di-prerender saat build).
  useEffect(() => {
    currentVersion()
      .catch(() => "-")
      .then((v) => {
        setVersion(v);
        setPlat(platform());
        setAuto(autoCheckEnabled());
      });
  }, []);

  async function check() {
    setStatus({ kind: "checking" });
    try {
      const info = await checkForUpdate();
      setStatus(info ? { kind: "found", info } : { kind: "latest" });
    } catch (err) {
      setStatus({ kind: "error", text: updateErrorMessage(err) });
    }
  }

  return (
    <section className="rounded-lg bg-white p-5 shadow ring-1 ring-slate-200" aria-labelledby="update-title">
      <h2 id="update-title" className="mb-2 flex items-center gap-2 text-lg font-bold text-slate-900">
        <RefreshCw className="size-5" aria-hidden /> Pembaruan Aplikasi
      </h2>
      <p className="mb-4 text-sm text-slate-600">
        Versi terpasang: <span className="font-semibold text-slate-900">{version || "…"}</span>.{" "}
        {plat === "android"
          ? "Versi baru ditawarkan sebagai berkas APK yang dipasang di atas aplikasi ini."
          : plat === "desktop"
            ? "Versi baru diunduh dan dipasang langsung dari dalam aplikasi."
            : "Pemeriksaan pembaruan hanya tersedia di aplikasi terpasang."}{" "}
        Pemeriksaan hanya membaca daftar rilis di GitHub; tidak ada data akun atau nilai yang dikirim.
      </p>

      {plat !== "web" && (
        <>
          <label className="mb-4 flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-blue-700"
              checked={auto}
              onChange={(e) => {
                setAuto(e.target.checked);
                setAutoCheck(e.target.checked);
              }}
            />
            <span>
              Periksa pembaruan otomatis saat aplikasi dibuka
              <span className="block text-xs text-slate-500">Butuh koneksi internet; bila offline, pemeriksaan dilewati.</span>
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={check} loading={status.kind === "checking"}>
              <RefreshCw className="size-4" aria-hidden /> Periksa sekarang
            </Button>
            <Button size="sm" variant="ghost" onClick={() => openExternal(RELEASES_URL)}>
              Lihat halaman rilis
            </Button>
          </div>
        </>
      )}

      {status.kind === "latest" && (
        <Alert tone="success" className="mt-4">
          Anda sudah memakai versi terbaru.
        </Alert>
      )}
      {status.kind === "error" && (
        <Alert tone="error" className="mt-4">
          {status.text}
        </Alert>
      )}
      {status.kind === "found" && (
        <div className="mt-4">
          <UpdateCard info={status.info} />
        </div>
      )}
    </section>
  );
}
