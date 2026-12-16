"use client";

// Pelindung konten soal (ujian, pembahasan, latihan). Ini PENGHALANG, bukan
// jaminan: halaman web tidak bisa sepenuhnya mencegah tangkapan layar tingkat OS,
// kamera ponsel, atau pembacaan lalu lintas jaringan. Yang dilakukan:
//   - blokir salin/potong/tempel, klik kanan, seret, seleksi teks, cetak;
//   - blokir pintasan Ctrl/Cmd+C/X/A/S/P/U, F12, Ctrl+Shift+I/J/C/K, Cmd+Opt+I/J/C/U;
//   - sembunyikan soal saat kombinasi tangkapan layar ditekan (PrintScreen,
//     Win/Cmd+Shift), saat jendela tidak aktif (pindah aplikasi/tab, Snipping Tool),
//     saat mencetak, dan (build production) saat Developer Tools terbuka;
//   - opsional: wajib layar penuh + hitung pelanggaran (ruang ujian).
// Watermark nama aplikasi + email peserta tetap menjadi pelacak bila soal bocor.
import { Code2, EyeOff, Maximize, Printer, ScanEye } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { enterFullscreen, fullscreenSupported, isFullscreen, useIsFullscreen } from "@/lib/fullscreen";

type Reason = "blur" | "capture" | "print" | "devtools";

/** Prioritas alasan bila beberapa terjadi bersamaan. */
const RANK: Record<Reason, number> = { blur: 1, capture: 2, print: 3, devtools: 4 };
/** Deteksi Developer Tools (jebakan `debugger`) hanya di build production. */
const DEVTOOLS_CHECK = process.env.NODE_ENV === "production";
/** Layar tetap tertutup minimal selama ini setelah kombinasi tangkapan layar. */
const CAPTURE_HOLD_MS = 1500;

const BLOCKED_EVENTS = ["copy", "cut", "paste", "contextmenu", "dragstart", "selectstart"] as const;
const COPY_KEYS = new Set(["C", "X", "A", "S", "P", "U"]);
const DEVTOOLS_SHIFT_KEYS = new Set(["I", "J", "C", "K"]);
const DEVTOOLS_ALT_KEYS = new Set(["I", "J", "C", "U"]);

const noopSubscribe = () => () => {};

function readCount(key?: string): number {
  if (!key || typeof sessionStorage === "undefined") return 0;
  try {
    return Number(sessionStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

export function ContentGuard({
  children,
  requireFullscreen = false,
  violationKey,
}: {
  children: ReactNode;
  /** Ruang ujian: konten hanya tampil dalam layar penuh (bila browser mendukung). */
  requireFullscreen?: boolean;
  /** Kunci sessionStorage penghitung pelanggaran; kosong = tidak dihitung. */
  violationKey?: string;
}) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [violations, setViolations] = useState(() => readCount(violationKey));
  const fs = useIsFullscreen();
  const fsSupported = useSyncExternalStore(noopSubscribe, fullscreenSupported, () => false);
  // Browser yang menolak layar penuh walau diminta lewat klik (mis. webview dalam aplikasi):
  // syarat dilepas agar peserta tidak terkunci; perlindungan lain tetap aktif.
  const [fsDenied, setFsDenied] = useState(false);
  const needFullscreen = requireFullscreen && fsSupported && !fs && !fsDenied;

  async function requestFullscreen() {
    if (!(await enterFullscreen())) setFsDenied(true);
  }

  useEffect(() => {
    if (!violationKey) return;
    try {
      sessionStorage.setItem(violationKey, String(violations));
    } catch {
      // penyimpanan diblokir: hitungan hanya di memori
    }
  }, [violationKey, violations]);

  useEffect(() => {
    let captureAt = 0;
    let devOpen = false;
    const count = () => {
      if (violationKey) setViolations((v) => v + 1);
    };
    const raise = (r: Reason) => setReason((cur) => (cur && RANK[cur] > RANK[r] ? cur : r));
    const clear = (r: Reason) => setReason((cur) => (cur === r ? null : cur));

    const block = (e: Event) => e.preventDefault();
    const capture = () => {
      if (captureAt === 0) count();
      captureAt = Date.now();
      raise("capture");
    };
    const releaseCapture = () => {
      if (captureAt && Date.now() - captureAt > CAPTURE_HOLD_MS) {
        captureAt = 0;
        clear("capture");
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const letter = e.code.startsWith("Key") ? e.code.slice(3) : "";
      const devtools =
        e.key === "F12" ||
        (mod && e.shiftKey && DEVTOOLS_SHIFT_KEYS.has(letter)) ||
        (e.metaKey && e.altKey && DEVTOOLS_ALT_KEYS.has(letter));
      const copyish = mod && !e.shiftKey && !e.altKey && COPY_KEYS.has(letter);
      if (devtools || copyish || e.key === "PrintScreen") {
        e.preventDefault();
        e.stopPropagation();
      }
      // Cmd+Shift (macOS 3/4/5) dan Win+Shift (Snipping Tool) terdeteksi sebelum tombol terakhir.
      if (e.key === "PrintScreen" || (e.metaKey && e.shiftKey)) {
        capture();
        return;
      }
      if (!["Shift", "Meta", "Control", "Alt", "OS"].includes(e.key)) releaseCapture();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") {
        capture();
        // Timpa papan klip (gambar PrintScreen di Windows), sebisanya.
        navigator.clipboard?.writeText("").catch(() => undefined);
      }
    };
    const onBlur = () => {
      count();
      raise("blur");
    };
    const onFocus = () => clear("blur");
    const onVisibility = () => {
      if (document.visibilityState === "hidden") raise("blur");
    };
    const onBeforePrint = () => raise("print");
    const onAfterPrint = () => clear("print");
    const onFullscreenChange = () => {
      if (requireFullscreen && !isFullscreen()) count();
    };

    for (const ev of BLOCKED_EVENTS) document.addEventListener(ev, block, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("pointermove", releaseCapture, { passive: true });
    window.addEventListener("pointerdown", releaseCapture, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);

    // Developer Tools terbuka → pernyataan `debugger` menghentikan eksekusi, sehingga
    // selisih waktu melonjak. Dibuat lewat Function agar tidak dibuang minifier; bila
    // CSP melarang eval, deteksi ini dilewati.
    let trap: (() => void) | null = null;
    if (DEVTOOLS_CHECK) {
      try {
        trap = new Function("debugger") as () => void;
      } catch {
        trap = null;
      }
    }
    const timer = trap
      ? window.setInterval(() => {
          const t0 = performance.now();
          trap?.();
          const open = performance.now() - t0 > 100;
          if (open === devOpen) return;
          devOpen = open;
          if (open) {
            count();
            raise("devtools");
          } else {
            clear("devtools");
          }
        }, 1000)
      : 0;


    return () => {
      for (const ev of BLOCKED_EVENTS) document.removeEventListener(ev, block, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("pointermove", releaseCapture);
      window.removeEventListener("pointerdown", releaseCapture);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
      if (timer) window.clearInterval(timer);
    };
  }, [requireFullscreen, violationKey]);

  const hidden = reason !== null || needFullscreen;
  return (
    <>
      <div className={`guarded ${hidden ? "invisible" : ""}`} aria-hidden={hidden || undefined}>
        {children}
      </div>
      {hidden && (
        <Shield
          reason={reason}
          needFullscreen={needFullscreen}
          onFullscreen={() => void requestFullscreen()}
          violations={violationKey ? violations : null}
        />
      )}
    </>
  );
}

function Shield({
  reason,
  needFullscreen,
  onFullscreen,
  violations,
}: {
  reason: Reason | null;
  needFullscreen: boolean;
  onFullscreen: () => void;
  violations: number | null;
}) {
  let icon = <EyeOff className="size-10" aria-hidden />;
  let title = "Konten disembunyikan";
  let text: ReactNode = "Soal disembunyikan saat jendela tidak aktif. Klik di mana saja pada halaman ini untuk melanjutkan.";
  let action: ReactNode = null;

  if (reason === "devtools") {
    icon = <Code2 className="size-10" aria-hidden />;
    title = "Developer Tools terdeteksi";
    text = "Tutup Developer Tools (Inspect Element) untuk melanjutkan.";
  } else if (needFullscreen) {
    icon = <Maximize className="size-10" aria-hidden />;
    title = "Ujian berlangsung dalam layar penuh";
    text = "Soal hanya ditampilkan dalam mode layar penuh. Waktu ujian tetap berjalan.";
    action = (
      <button
        type="button"
        onClick={onFullscreen}
        className="mt-5 inline-flex items-center gap-2 rounded-md bg-amber-400 px-5 py-2.5 font-bold text-slate-900 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      >
        <Maximize className="size-5" aria-hidden /> Masuk layar penuh
      </button>
    );
  } else if (reason === "print") {
    icon = <Printer className="size-10" aria-hidden />;
    title = "Halaman ini tidak dapat dicetak";
    text = "Soal dan pembahasan dilindungi dari pencetakan.";
  } else if (reason === "capture") {
    icon = <ScanEye className="size-10" aria-hidden />;
    title = "Tangkapan layar tidak diizinkan";
    text = "Gerakkan kursor atau tekan tombol lain untuk menampilkan soal kembali.";
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 p-6 text-center text-white">
      <div className="max-w-md">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-white/10 text-amber-300">{icon}</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-slate-300">{text}</p>
        {action}
        {violations !== null && violations > 0 && (
          <p className="mt-5 text-sm text-amber-200">Tercatat {violations} kali meninggalkan layar ujian atau mencoba menangkap layar.</p>
        )}
      </div>
    </div>
  );
}
