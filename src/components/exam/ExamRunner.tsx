"use client";

import { ArrowLeft, ChevronLeft, CloudOff, CloudUpload, Flag, HardDrive, Loader2, SkipForward, Save, Check, AlertTriangle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type SyntheticEvent } from "react";
import { ContentGuard } from "@/components/guard/ContentGuard";
import { Button, Modal } from "@/components/ui";
import { RichText } from "@/components/ui/RichText";
import { createExamController, type ExamSnapshot, type SyncStatus } from "@/lib/exam-controller";
import type { LocalExamState } from "@/lib/exam-storage";
import { CATEGORY_LABEL } from "@/lib/format";
import { hardNavigate, resultHref } from "@/lib/nav";
import type { PublicQuestion, User } from "@/lib/types";
import { Countdown } from "./Countdown";
import { QuestionGrid } from "./QuestionGrid";
import { Watermark } from "./Watermark";

export interface RunnerInit {
  packageId: string;
  title: string;
  questions: PublicQuestion[];
  local: LocalExamState;
  offline: boolean;
}

const OPTION_KEYS = ["A", "B", "C", "D", "E"];
const block = (e: SyntheticEvent) => e.preventDefault();

export function ExamRunner({ init, user, token }: { init: RunnerInit; user: User; token: string }) {
  const { packageId, questions } = init;
  const total = questions.length;

  const [ctl] = useState(() =>
    createExamController({ userId: user.id, packageId, token, total, local: init.local, offline: init.offline }),
  );
  const snap = useSyncExternalStore(ctl.subscribe, ctl.getSnapshot, ctl.getSnapshot);
  const [confirmEnd, setConfirmEnd] = useState(false);

  useEffect(() => ctl.start(), [ctl]);

  useEffect(() => {
    if (snap.done) hardNavigate(resultHref(packageId, snap.done === "submitted" ? "&submitted=1" : ""), true);
  }, [snap.done, packageId]);

  const byNumber = useMemo(() => new Map(questions.map((q) => [q.number, q])), [questions]);
  const q = byNumber.get(snap.current) ?? questions[0];
  const answeredCount = useMemo(() => Object.values(snap.answers).filter(Boolean).length, [snap.answers]);
  const selected = snap.answers[q.number] ?? "";
  const locked = snap.finishing !== null || snap.done !== null;

  const next = useCallback(() => {
    if (q.number < total) return ctl.goTo(q.number + 1);
    // Di soal terakhir: lompat ke soal pertama yang belum dijawab.
    const firstEmpty = questions.find((x) => !snap.answers[x.number]);
    if (firstEmpty) ctl.goTo(firstEmpty.number);
  }, [ctl, q.number, total, questions, snap.answers]);

  const onExpire = useCallback(() => void ctl.finish("timeout"), [ctl]);

  // Pintasan keyboard: A–E memilih jawaban, ←/→ berpindah soal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (locked || confirmEnd || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const k = e.key.toUpperCase();
      if (OPTION_KEYS.includes(k) && q.options.some((o) => o.key === k)) {
        ctl.answer(q.number, k);
      } else if (e.key === "ArrowRight") {
        next();
      } else if (e.key === "ArrowLeft") {
        ctl.goTo(q.number - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctl, q, next, locked, confirmEnd]);

  const onSelectNumber = useCallback((n: number) => ctl.goTo(n), [ctl]);

  return (
    // Ruang ujian: wajib layar penuh selama ujian berjalan; keluar layar penuh, pindah
    // jendela, atau kombinasi tangkapan layar menyembunyikan soal dan dihitung.
    <ContentGuard requireFullscreen={!locked} violationKey={`skd:guard:v1:${user.id}:${packageId}`}>
      <div className="flex min-h-dvh flex-col bg-slate-200">
        {/* Header: subtes aktif, nama peserta, timer */}
        <header className="sticky top-0 z-30 bg-blue-900 text-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-blue-200">Subtes aktif</div>
              <div className="truncate text-base font-bold sm:text-lg">
                {q.category} — {CATEGORY_LABEL[q.category]}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wider text-blue-200">Peserta</div>
                <div className="max-w-[40vw] truncate text-sm font-semibold sm:max-w-xs">{user.full_name}</div>
              </div>
              <Countdown getRemainingMs={ctl.remainingMs} onExpire={onExpire} />
            </div>
          </div>
          <div className="truncate bg-blue-950/60 px-4 py-1 text-xs text-blue-100">{init.title}</div>
        </header>

        <div className="flex flex-1 flex-col gap-4 p-3 sm:p-4 lg:flex-row">
          {/* Panel kiri (70%): soal */}
          <main className="relative flex min-h-[60vh] flex-col overflow-hidden rounded-lg bg-white shadow lg:w-[70%]">
            <Watermark owner={user.email} />
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div>
                <h1 className="text-lg font-bold">Soal Nomor {q.number}</h1>
                {q.label && <p className="text-xs font-medium text-slate-500">{q.label}</p>}
              </div>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-900">{q.category}</span>
            </div>

            <div
              className="exam-content flex-1 select-none px-5 py-5"
              onContextMenu={block}
              onCopy={block}
              onCut={block}
              onPaste={block}
              onDragStart={block}
            >
              <RichText text={q.question} className="block whitespace-pre-line text-[15px] leading-relaxed text-slate-900" />
              {q.image_url && (
                // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                <img src={q.image_url} alt={`Gambar soal nomor ${q.number}`} draggable={false} className="mt-4 max-h-80 max-w-full rounded border border-slate-200" />
              )}

              <fieldset className="mt-6 space-y-2.5" disabled={locked}>
                <legend className="sr-only">Pilihan jawaban soal nomor {q.number}</legend>
                {q.options.map((o) => {
                  const active = selected === o.key;
                  return (
                    <label
                      key={o.key}
                      className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition ${
                        active ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`soal-${q.number}`}
                        value={o.key}
                        checked={active}
                        onChange={() => ctl.answer(q.number, o.key)}
                        className="sr-only"
                      />
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                          active ? "border-blue-700 bg-blue-700 text-white" : "border-slate-400 text-slate-700"
                        }`}
                        aria-hidden
                      >
                        {o.key}
                      </span>
                      <span className="pt-0.5 text-[15px] leading-snug text-slate-900">
                        {o.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                          <img src={o.image_url} alt={`Gambar pilihan ${o.key}`} draggable={false} className="mb-1 block max-h-24 max-w-full rounded border border-slate-200 bg-white" />
                        )}
                        {o.text && <RichText text={o.text} />}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            </div>

            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <Button variant="ghost" onClick={() => ctl.goTo(q.number - 1)} disabled={q.number <= 1 || locked}>
                <ChevronLeft className="size-4" aria-hidden /> Sebelumnya
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button variant="warning" onClick={next} disabled={locked}>
                  <SkipForward className="size-4" aria-hidden /> Lewatkan Soal Ini
                </Button>
                <Button
                  variant="success"
                  disabled={locked}
                  onClick={() => {
                    void ctl.sync(); // jawaban sudah di LocalStorage; simpan ke database sekarang juga
                    next();
                  }}
                >
                  <Save className="size-4" aria-hidden /> Simpan dan Lanjutkan
                </Button>
              </div>
            </div>
          </main>

          {/* Panel kanan (30%): navigasi nomor soal */}
          <aside className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:w-[30%] lg:self-start lg:overflow-y-auto">
            <div className="flex items-baseline justify-between">
              <h2 className="font-bold">Navigasi Soal</h2>
              <span className="text-sm text-slate-600">
                <b className="text-slate-900">{answeredCount}</b>/{total} terjawab
              </span>
            </div>
            <Legend />
            <QuestionGrid questions={questions} answers={snap.answers} current={q.number} onSelect={onSelectNumber} />
            <SyncIndicator snap={snap} onRetry={() => void ctl.sync()} />
            <Button variant="danger" className="w-full" onClick={() => setConfirmEnd(true)} disabled={locked}>
              <Flag className="size-4" aria-hidden /> Akhiri Ujian
            </Button>
          </aside>
        </div>

        <Modal
          open={confirmEnd && !locked}
          title="Akhiri ujian sekarang?"
          onClose={() => setConfirmEnd(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmEnd(false)}>
                <ArrowLeft className="size-4" aria-hidden /> Kembali ke Soal
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmEnd(false);
                  void ctl.finish("manual");
                }}
              >
                <Flag className="size-4" aria-hidden /> Ya, Akhiri Ujian
              </Button>
            </>
          }
        >
          <p>
            Anda telah menjawab <b>{answeredCount}</b> dari {total} soal.
            {total - answeredCount > 0 && (
              <>
                {" "}
                Masih ada <b className="text-red-700">{total - answeredCount} soal</b> yang belum dijawab (bernilai 0).
              </>
            )}
          </p>
          <p className="mt-2">Setelah diakhiri, jawaban tidak dapat diubah lagi.</p>
        </Modal>

        <Modal
          open={snap.finishing !== null && snap.done === null}
          title={snap.finishing?.reason === "timeout" ? "Waktu ujian habis" : "Mengakhiri ujian"}
          dismissible={false}
        >
          {snap.finishing?.status === "failed" ? (
            <div className="space-y-3">
              <p className="text-red-700">{snap.finishing.message}</p>
              <p>Jawaban Anda tetap tersimpan aman di perangkat ini.</p>
              <div className="flex justify-end">
                <Button onClick={ctl.retryFinish}>
                  <RefreshCw className="size-4" aria-hidden /> Coba Kirim Lagi
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-blue-700" aria-hidden />
              <div className="space-y-1">
                <p>Mengirim jawaban dan menghitung nilai...</p>
                {snap.finishing?.status === "retrying" && (
                  <>
                    <p className="text-amber-700">{snap.finishing.message}</p>
                    <button className="text-sm font-semibold text-blue-700 underline" onClick={ctl.retryFinish}>
                      Coba sekarang
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </ContentGuard>
  );
}

function Legend() {
  const item = (cls: string, label: string) => (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block size-3.5 rounded-sm ${cls}`} aria-hidden />
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {item("bg-red-600", "Belum dijawab")}
      {item("bg-emerald-600", "Sudah dijawab")}
      {item("bg-blue-600 ring-2 ring-blue-950", "Sedang dibuka")}
    </div>
  );
}

const syncView: Record<SyncStatus, { Icon: typeof Check; text: string; cls: string }> = {
  synced: { Icon: Check, text: "Semua jawaban tersimpan di database", cls: "text-emerald-700 bg-emerald-50" },
  pending: { Icon: HardDrive, text: "Menyimpan jawaban...", cls: "text-slate-700 bg-slate-100" },
  syncing: { Icon: CloudUpload, text: "Menyimpan jawaban...", cls: "text-blue-800 bg-blue-50" },
  offline: { Icon: CloudOff, text: "Offline — jawaban aman tersimpan di perangkat", cls: "text-amber-800 bg-amber-50" },
  error: { Icon: AlertTriangle, text: "Gagal menyimpan ke database, akan dicoba lagi otomatis", cls: "text-red-700 bg-red-50" },
};

function SyncIndicator({ snap, onRetry }: { snap: ExamSnapshot; onRetry: () => void }) {
  const v = syncView[snap.syncStatus];
  return (
    <div className={`space-y-1 rounded-md px-3 py-2 text-xs ${v.cls}`} role="status" aria-live="polite">
      <div className="flex items-center gap-2 font-semibold">
        <v.Icon className={`size-4 ${snap.syncStatus === "syncing" ? "animate-pulse" : ""}`} aria-hidden />
        {v.text}
      </div>
      {snap.lastSyncedAt && (
        <div className="opacity-80">
          Disimpan {new Date(snap.lastSyncedAt).toLocaleTimeString("id-ID")}
        </div>
      )}
      {(snap.syncStatus === "error" || snap.syncStatus === "offline" || snap.syncStatus === "pending") && (
        <button className="font-semibold underline" onClick={onRetry}>
          Simpan sekarang
        </button>
      )}
      {!snap.storageOk && (
        <div className="font-semibold text-red-700">Penyimpanan sementara penuh/diblokir: jawaban tetap disimpan ke database.</div>
      )}
    </div>
  );
}
