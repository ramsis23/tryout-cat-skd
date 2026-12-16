"use client";

import { ArrowLeft, Clock, FileText, PlayCircle, RefreshCw, ShieldAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppLink } from "@/components/AppLink";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Alert, Button, FullPageSpinner, buttonClass } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import {
  clearExamStorage,
  loadLocalExam,
  saveCachedQuestions,
  saveLocalExam,
  type LocalExamState,
} from "@/lib/exam-storage";
import { resultHref } from "@/lib/nav";
import { useRouteId } from "@/lib/route-id";
import type { ExamSession, PackageItem, User } from "@/lib/types";
import { enterFullscreen } from "@/lib/fullscreen";
import { ExamRunner, type RunnerInit } from "./ExamRunner";

type Phase =
  | { kind: "checking" }
  | { kind: "intro"; pkg: PackageItem; notice?: { tone: "info" | "warning"; text: string; resultLink?: boolean } }
  | { kind: "starting"; pkg?: PackageItem }
  | { kind: "running"; init: RunnerInit }
  | { kind: "blocked"; title: string; message: string };

export function ExamPage() {
  const route = useRouteId();
  if (route.state === "pending") return <FullPageSpinner />;
  if (route.state === "invalid") {
    return <Blocked title="Alamat tidak valid" message="ID paket pada alamat halaman tidak dikenali." />;
  }
  return (
    <RequireAuth>{({ user, token }) => <ExamGate key={route.id} packageId={route.id} user={user} token={token} />}</RequireAuth>
  );
}

/** Menggabungkan sesi dari server dengan jawaban lokal yang mungkin lebih baru. */
function mergeSession(res: ExamSession, local: LocalExamState | null, offsetMs: number): LocalExamState {
  const sameAttempt = local !== null && local.startedAt === res.started_at;
  const localNewer = sameAttempt && local.seq > res.seq;
  return {
    startedAt: res.started_at,
    deadline: res.deadline,
    answers: localNewer ? local.answers : res.answers,
    seq: localNewer ? local.seq : res.seq,
    syncedSeq: res.seq,
    offsetMs,
    current: sameAttempt ? local.current : 1,
    savedAt: Date.now(),
  };
}

function ExamGate({ packageId, user, token }: { packageId: string; user: User; token: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });

  const startExam = useCallback(
    async (pkg?: PackageItem) => {
      setPhase({ kind: "starting", pkg });
      const t0 = Date.now();
      try {
        const res = await api.startExam(token, packageId);
        const t1 = Date.now();
        const offsetMs = Date.parse(res.server_time) - (t0 + t1) / 2;
        const local = mergeSession(res, loadLocalExam(user.id, packageId), offsetMs);
        saveLocalExam(user.id, packageId, local);
        saveCachedQuestions(user.id, packageId, {
          startedAt: res.started_at,
          deadline: res.deadline,
          title: res.package.title,
          questions: res.questions,
        });
        setPhase({
          kind: "running",
          init: { packageId, title: res.package.title, questions: res.questions, local, offline: false },
        });
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === "EXAM_AUTO_SUBMITTED") {
            clearExamStorage(user.id, packageId);
            const fallback: PackageItem | undefined = pkg;
            if (fallback) {
              setPhase({
                kind: "intro",
                pkg: { ...fallback, exam_in_progress: false },
                notice: { tone: "warning", text: err.message, resultLink: true },
              });
              return;
            }
          }
          if (err.code === "PACKAGE_NOT_FOUND") {
            setPhase({ kind: "blocked", title: "Paket tidak ditemukan", message: err.message });
            return;
          }
        }
        setPhase({ kind: "blocked", title: "Gagal memulai ujian", message: errorMessage(err) });
      }
    },
    [packageId, token, user.id],
  );

  const check = useCallback(async () => {
    setPhase({ kind: "checking" });
    let pkg: PackageItem | undefined;
    try {
      const res = await api.packages(token);
      pkg = res.packages.find((p) => p.id === packageId);
    } catch (err) {
      setPhase({ kind: "blocked", title: "Tidak dapat memuat ujian", message: errorMessage(err) });
      return;
    }
    if (!pkg) {
      setPhase({ kind: "blocked", title: "Paket tidak ditemukan", message: "Paket soal tidak ditemukan atau sudah tidak aktif." });
      return;
    }
    if (pkg.exam_in_progress) {
      await startExam(pkg); // melanjutkan sesi (deadline tidak di-reset)
      return;
    }
    // Ada sisa data lokal padahal database tidak punya sesi aktif: sesi sudah dinilai.
    const stale = loadLocalExam(user.id, packageId);
    clearExamStorage(user.id, packageId);
    setPhase({
      kind: "intro",
      pkg,
      notice: stale
        ? { tone: "info", text: "Sesi ujian Anda sebelumnya pada paket ini sudah berakhir dan dinilai.", resultLink: true }
        : undefined,
    });
  }, [packageId, startExam, token, user.id]);

  useEffect(() => {
    // Effect hanya memicu fetch; state diperbarui setelah respons datang.
    const t = setTimeout(() => void check(), 0);
    return () => clearTimeout(t);
  }, [check]);

  switch (phase.kind) {
    case "checking":
      return <FullPageSpinner label="Memeriksa sesi ujian..." />;
    case "starting":
      return <FullPageSpinner label={phase.pkg?.exam_in_progress ? "Melanjutkan ujian..." : "Menyiapkan soal..."} />;
    case "running":
      return <ExamRunner init={phase.init} user={user} token={token} />;
    case "blocked":
      return <Blocked title={phase.title} message={phase.message} onRetry={() => void check()} />;
    case "intro":
      return (
        <ExamIntro
          pkg={phase.pkg}
          user={user}
          notice={phase.notice}
          onStart={() => {
            // Layar penuh harus diminta langsung dari klik "Mulai Ujian" (gesture pengguna).
            void enterFullscreen();
            void startExam(phase.pkg);
          }}
        />
      );
  }
}

function ExamIntro({
  pkg,
  user,
  notice,
  onStart,
}: {
  pkg: PackageItem;
  user: User;
  notice?: { tone: "info" | "warning"; text: string; resultLink?: boolean };
  onStart: () => void;
}) {
  const [agree, setAgree] = useState(false);
  const minutes = Math.round(pkg.duration_seconds / 60);
  return (
    <div className="min-h-dvh bg-slate-200">
      <header className="bg-blue-900 px-4 py-3 text-white shadow">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <span className="font-bold tracking-wide">KONFIRMASI DATA PESERTA</span>
          <Link href="/dashboard/" className="inline-flex items-center gap-1 text-sm text-blue-100 hover:text-white">
            <ArrowLeft className="size-4" aria-hidden /> Dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {notice && (
          <Alert tone={notice.tone}>
            {notice.text}{" "}
            {notice.resultLink && (
              <AppLink href={resultHref(pkg.id)} className="font-semibold underline">
                Lihat hasil
              </AppLink>
            )}
          </Alert>
        )}
        <section className="rounded-lg bg-white p-6 shadow">
          <h1 className="mb-4 text-xl font-bold">{pkg.title}</h1>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info icon={<UserRound className="size-4" />} label="Nama peserta" value={user.full_name} />
            <Info icon={<UserRound className="size-4" />} label="Akun" value={user.email} />
            <Info icon={<FileText className="size-4" />} label="Jumlah soal" value={`${pkg.question_count} soal (TWK 30, TIU 35, TKP 45)`} />
            <Info icon={<Clock className="size-4" />} label="Alokasi waktu" value={`${minutes} menit`} />
            <Info icon={<ShieldAlert className="size-4" />} label="Instansi tujuan" value={user.target_institution || "-"} />
          </dl>
        </section>
        <section className="rounded-lg bg-white p-6 text-sm shadow">
          <h2 className="mb-3 font-bold">Petunjuk pengerjaan</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-slate-700">
            <li>Waktu {minutes} menit dihitung sejak Anda menekan &ldquo;Mulai Ujian&rdquo; dan tetap berjalan walau aplikasi ditutup.</li>
            <li>Klik pilihan A–E untuk menjawab. Jawaban langsung tersimpan di perangkat ini (database lokal), tanpa perlu internet.</li>
            <li>Gunakan grid nomor di panel kanan untuk berpindah soal: <b className="text-red-700">merah</b> belum dijawab, <b className="text-emerald-700">hijau</b> sudah dijawab, <b className="text-blue-700">biru</b> sedang dibuka.</li>
            <li>TWK & TIU: benar bernilai 5, salah/kosong 0. TKP: nilai 1–5 setiap pilihan, kosong 0.</li>
            <li>
              Nilai ambang batas umum: TWK ≥ 65, TIU ≥ 80, TKP ≥ 166 (ketiganya wajib terpenuhi). Jalur khusus KepmenPANRB
              674/2026: cum laude/diaspora total ≥ 311 & TIU ≥ 85; disabilitas/putra-putri Papua total ≥ 286 & TIU ≥ 60.
            </li>
            <li>Pada CAT BKN, peserta tunanetra mendapat alokasi 130 menit; simulasi ini memakai waktu standar {minutes} menit.</li>
            <li>
              Ujian berlangsung dalam <b>layar penuh</b>. Soal disembunyikan bila Anda keluar layar penuh, berpindah jendela/tab,
              atau mencoba menangkap layar, dan setiap kejadian dicatat. Menyalin, mencetak, dan membuka Inspect Element dinonaktifkan.
            </li>
            <li>Saat waktu habis, jawaban dinilai otomatis. Pembahasan terbuka setelah ujian selesai, dan paket boleh dikerjakan ulang tanpa batas.</li>
          </ol>
          <label className="mt-5 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 size-4" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>Saya sudah membaca petunjuk dan siap memulai ujian.</span>
          </label>
          <div className="mt-5 flex justify-end">
            <Button onClick={onStart} disabled={!agree} size="lg">
              <PlayCircle className="size-5" aria-hidden /> Mulai Ujian
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex gap-2 rounded-md bg-slate-50 p-3">
      <span className="mt-0.5 text-slate-400" aria-hidden>
        {icon}
      </span>
      <div>
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="font-semibold text-slate-900">{value}</dd>
      </div>
    </div>
  );
}

function Blocked({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 text-center shadow">
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="text-sm text-slate-600">{message}</p>
        <div className="flex justify-center gap-2">
          <Link href="/dashboard/" className={buttonClass("secondary")}>
            <ArrowLeft className="size-4" aria-hidden /> Kembali ke Dashboard
          </Link>
          {onRetry && (
            <Button onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden /> Coba Lagi
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
