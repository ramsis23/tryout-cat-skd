"use client";

import { Download, RefreshCw, Sparkles, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { openExternal } from "@/lib/open-external";
import {
  autoCheckEnabled,
  checkForUpdate,
  claimAutoCheck,
  dismissVersion,
  dismissedVersion,
  updateErrorMessage,
  type UpdateInfo,
} from "@/lib/updater";

/** Halaman tempat pemberitahuan tidak boleh mengganggu (sedang ujian). */
const QUIET = /^\/(exam|latihan\/kerjakan)(\/|$)/;

/**
 * Pemberitahuan versi baru yang muncul sekali per sesi aplikasi (bila diaktifkan di
 * Profil). Tidak tampil di ruang ujian agar tidak mengganggu.
 */
export function UpdateNotice() {
  const pathname = usePathname() ?? "/";
  const quiet = QUIET.test(pathname);
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    if (quiet || !autoCheckEnabled() || !claimAutoCheck()) return;
    let alive = true;
    // Tunda sedikit agar tidak bersaing dengan pemuatan bank soal saat aplikasi dibuka.
    const t = setTimeout(() => {
      checkForUpdate()
        .then((u) => {
          if (alive && u && u.version !== dismissedVersion()) setInfo(u);
        })
        .catch(() => {
          /* pemeriksaan otomatis gagal diam-diam (mis. sedang offline) */
        });
    }, 4000);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [quiet]);

  if (!info || quiet) return null;
  return (
    <div className="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96">
      <UpdateCard
        info={info}
        onClose={() => {
          dismissVersion(info.version);
          setInfo(null);
        }}
      />
    </div>
  );
}

/** Kartu pembaruan: dipakai oleh pemberitahuan otomatis dan halaman Profil. */
export function UpdateCard({ info, onClose }: { info: UpdateInfo; onClose?: () => void }) {
  const [progress, setProgress] = useState<number | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const installing = progress !== undefined;

  async function install() {
    if (!info.install) return;
    setError(null);
    setProgress(null);
    try {
      await info.install(setProgress);
    } catch (err) {
      setProgress(undefined);
      setError(updateErrorMessage(err));
    }
  }

  return (
    <div className="rounded-xl bg-white p-4 shadow-xl ring-1 ring-blue-200" role="status" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">Versi {info.version} tersedia</p>
          <p className="text-xs text-slate-500">Versi terpasang: {info.currentVersion}</p>
        </div>
        {onClose && !installing && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup pemberitahuan pembaruan"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {info.notes && (
        <p className="mt-3 max-h-32 overflow-y-auto whitespace-pre-line text-sm text-slate-600">{info.notes}</p>
      )}

      {installing && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full bg-blue-700 transition-[width] ${progress === null ? "w-1/3 animate-pulse" : ""}`}
              style={progress === null ? undefined : { width: `${Math.round((progress ?? 0) * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {progress === 1 ? "Memasang… aplikasi akan dibuka ulang." : "Mengunduh pembaruan…"}
            {typeof progress === "number" && progress < 1 ? ` ${Math.round(progress * 100)}%` : ""}
          </p>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {info.install ? (
          <Button size="sm" onClick={install} loading={installing} disabled={installing}>
            <RefreshCw className="size-4" aria-hidden /> Perbarui sekarang
          </Button>
        ) : info.downloadUrl ? (
          <Button size="sm" onClick={() => openExternal(info.downloadUrl!)}>
            <Download className="size-4" aria-hidden /> Unduh APK terbaru
          </Button>
        ) : null}
        {onClose && !installing && (
          <Button size="sm" variant="secondary" onClick={onClose}>
            Nanti
          </Button>
        )}
      </div>
      {info.downloadUrl && (
        <p className="mt-2 text-xs text-slate-500">
          Buka berkas APK yang diunduh lalu pilih Perbarui. Akun dan riwayat nilai tetap tersimpan.
        </p>
      )}
      {info.install && !installing && (
        <p className="mt-2 text-xs text-slate-500">Akun dan riwayat nilai tetap tersimpan setelah pembaruan.</p>
      )}
    </div>
  );
}
