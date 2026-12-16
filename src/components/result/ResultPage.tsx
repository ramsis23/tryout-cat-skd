"use client";

import { ArrowLeft, BookOpenCheck, Building2, CheckCircle2, History, MonitorSmartphone, RotateCcw, XCircle } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppLink } from "@/components/AppLink";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SaweriaCard } from "@/components/SaweriaCard";
import { Alert, FullPageSpinner, Spinner, buttonClass } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL, formatDateTime, formatDuration } from "@/lib/format";
import { examHref, reviewHref } from "@/lib/nav";
import { useQueryParam, useRouteId } from "@/lib/route-id";
import type { AttemptHistoryItem, CategoryStat, ResultView, ThresholdStatus, User } from "@/lib/types";
import { Leaderboard } from "./Leaderboard";

export function ResultPage() {
  const route = useRouteId();
  if (route.state === "pending") return <FullPageSpinner />;
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          {route.state === "invalid" ? (
            <main className="mx-auto max-w-5xl p-4">
              <Alert tone="error">Alamat halaman tidak valid.</Alert>
            </main>
          ) : (
            <Suspense fallback={<Spinner />}>
              <Result key={route.id} packageId={route.id} user={user} token={token} />
            </Suspense>
          )}
        </div>
      )}
    </RequireAuth>
  );
}

function Result({ packageId, token }: { packageId: string; user: User; token: string }) {
  const submitted = useQueryParam("submitted") === "1";
  const [data, setData] = useState<ResultView | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .result(token, packageId)
      .then((v) => !cancelled && setData(v))
      .catch((err) => {
        if (!cancelled) setError({ code: err instanceof ApiError ? err.code : "UNKNOWN", message: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [packageId, token]);

  if (error) {
    return (
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <Alert tone={error.code === "RESULT_NOT_FOUND" ? "info" : "error"}>{error.message}</Alert>
        <Link href="/dashboard/" className="font-semibold text-blue-700 hover:underline">
          Kembali ke dashboard
        </Link>
      </main>
    );
  }
  if (!data) return <Spinner label="Memuat hasil..." />;

  const r = data.result;
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 py-6">
      {submitted && <Alert tone="success">Ujian selesai. Jawaban Anda sudah dinilai dan tersimpan.</Alert>}

      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className={`flex flex-wrap items-center justify-between gap-4 p-6 ${r.is_passed ? "bg-emerald-600" : "bg-red-600"} text-white`}>
          <div>
            <p className="text-sm opacity-90">Hasil percobaan terakhir · {formatDateTime(r.finished_at)}</p>
            <div className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
              {r.is_passed ? <CheckCircle2 className="size-7" aria-hidden /> : <XCircle className="size-7" aria-hidden />}
              {r.is_passed ? "MEMENUHI NILAI AMBANG BATAS" : "TIDAK MEMENUHI NILAI AMBANG BATAS"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm opacity-90">Total nilai</div>
            <div className="text-5xl font-black tabular-nums">{r.score.total}</div>
            <div className="text-xs opacity-80">dari 550</div>
          </div>
        </div>
        <div className="grid gap-4 p-6 sm:grid-cols-3">
          {data.categories.map((c) => (
            <CategoryCard key={c.category} c={c} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 px-6 py-3 text-sm text-slate-600">
          <span>Terjawab: <b>{r.answered}</b>/110</span>
          <span>Durasi: <b>{formatDuration(r.duration_seconds)}</b></span>
          <span>Percobaan: <b>{data.attempts}×</b></span>
        </div>
        {data.thresholds && data.thresholds.length > 0 && <Thresholds items={data.thresholds} />}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <RankCard
          icon={<MonitorSmartphone className="size-6" aria-hidden />}
          title="Ranking di Perangkat Ini"
          rank={data.leaderboard?.rank}
          total={data.leaderboard?.total_participants}
        />
        <RankCard
          icon={<Building2 className="size-6" aria-hidden />}
          title={data.institution_rank ? `Ranking ${data.institution_rank.name}` : "Ranking Instansi"}
          rank={data.institution_rank?.rank}
          total={data.institution_rank?.total_participants}
          empty={!data.institution_rank ? "Instansi tujuan belum diisi" : undefined}
        />
      </div>
      {data.attempts > 1 && (
        <p className="-mt-2 text-xs text-slate-500">Ranking memakai nilai percobaan pertama setiap akun yang terdaftar di perangkat ini.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {data.review_available ? (
          <AppLink href={reviewHref(packageId)} className={buttonClass("primary")}>
            <BookOpenCheck className="size-4" aria-hidden /> Lihat Pembahasan
          </AppLink>
        ) : (
          <Alert tone="warning">Pembahasan dikunci selama Anda sedang mengerjakan ulang paket ini.</Alert>
        )}
        <AppLink href={examHref(packageId)} className={buttonClass("secondary")}>
          <RotateCcw className="size-4" aria-hidden /> Kerjakan Ulang
        </AppLink>
        <Link href="/dashboard/" className={buttonClass("ghost")}>
          <ArrowLeft className="size-4" aria-hidden /> Kembali ke Dashboard
        </Link>
      </div>

      <SaweriaCard variant="wide" />

      {data.history.length > 1 && <AttemptHistory items={data.history} />}

      <Leaderboard packageId={packageId} token={token} />
    </main>
  );
}

/** Riwayat nilai semua pengerjaan paket ini (terbaru dulu) untuk melihat perkembangan. */
function AttemptHistory({ items }: { items: AttemptHistoryItem[] }) {
  return (
    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200" aria-labelledby="history-title">
      <h2 id="history-title" className="mb-3 flex items-center gap-2 font-bold">
        <History className="size-5 text-blue-700" aria-hidden /> Riwayat Pengerjaan
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">Selesai</th>
              <th className="py-2 pr-2 text-right">TWK</th>
              <th className="py-2 pr-2 text-right">TIU</th>
              <th className="py-2 pr-2 text-right">TKP</th>
              <th className="py-2 pr-2 text-right">Total</th>
              <th className="py-2 pr-2">Durasi</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((h, i) => (
              <tr key={h.id} className="border-b border-slate-100 last:border-0">
                <td className="py-2 pr-2 text-slate-500">{items.length - i}</td>
                <td className="py-2 pr-2">{formatDateTime(h.finished_at)}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{h.score.twk}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{h.score.tiu}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{h.score.tkp}</td>
                <td className="py-2 pr-2 text-right font-bold tabular-nums">{h.score.total}</td>
                <td className="py-2 pr-2">{formatDuration(h.duration_seconds)}</td>
                <td className="py-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-bold ${h.is_passed ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                    {h.is_passed ? "Lulus" : "Belum"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CategoryCard({ c }: { c: CategoryStat }) {
  const pct = Math.min(100, (c.score / c.max_score) * 100);
  const pg = (c.passing_grade / c.max_score) * 100;
  return (
    <div className="rounded-lg p-4 ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-lg font-extrabold">{c.category}</div>
          <div className="text-xs text-slate-500">{CATEGORY_LABEL[c.category]}</div>
        </div>
        <span className={`rounded px-2 py-0.5 text-xs font-bold ${c.passed ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
          {c.passed ? "Lulus" : "Belum"}
        </span>
      </div>
      <div className="mt-3 text-3xl font-black tabular-nums">
        {c.score}
        <span className="text-base font-semibold text-slate-400">/{c.max_score}</span>
      </div>
      <div className="relative mt-2 h-2.5 rounded-full bg-slate-100" aria-hidden>
        <div className={`h-full rounded-full ${c.passed ? "bg-emerald-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
        <div className="absolute -top-1 h-4.5 w-0.5 bg-slate-800" style={{ left: `${pg}%` }} title={`Ambang batas ${c.passing_grade}`} />
      </div>
      <dl className="mt-3 space-y-0.5 text-xs text-slate-600">
        <div className="flex justify-between"><dt>Ambang batas</dt><dd className="font-semibold">{c.passing_grade}</dd></div>
        <div className="flex justify-between"><dt>Dijawab</dt><dd className="font-semibold">{c.answered}/{c.questions}</dd></div>
        {c.correct !== null && (
          <div className="flex justify-between"><dt>Benar</dt><dd className="font-semibold">{c.correct}</dd></div>
        )}
      </dl>
    </div>
  );
}

function RankCard({ icon, title, rank, total, empty }: { icon: React.ReactNode; title: string; rank?: number; total?: number; empty?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="rounded-lg bg-blue-100 p-3 text-blue-900">{icon}</div>
      <div>
        <div className="text-sm text-slate-500">{title}</div>
        {rank ? (
          <div className="text-2xl font-extrabold tabular-nums">
            #{rank} <span className="text-base font-semibold text-slate-500">dari {total} peserta</span>
          </div>
        ) : (
          <div className="font-semibold text-slate-500">{empty ?? "Belum tersedia"}</div>
        )}
      </div>
    </div>
  );
}

/** Ambang batas umum dan jalur khusus menurut KepmenPANRB No. 674 Tahun 2026. */
function Thresholds({ items }: { items: ThresholdStatus[] }) {
  return (
    <div className="border-t border-slate-100 px-6 py-4">
      <h2 className="mb-2 text-sm font-bold text-slate-800">Nilai ambang batas SKD 2026 (KepmenPANRB No. 674 Tahun 2026)</h2>
      <ul className="grid gap-2 sm:grid-cols-3">
        {items.map((t) => (
          <li key={t.key} className={`rounded-md p-3 text-sm ring-1 ${t.passed ? "bg-emerald-50 ring-emerald-200" : "bg-slate-50 ring-slate-200"}`}>
            <div className="flex items-center gap-1.5 font-semibold">
              {t.passed ? (
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
              ) : (
                <XCircle className="size-4 text-slate-400" aria-hidden />
              )}
              {t.name}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">{t.criteria}</p>
            <p className={`mt-1 text-xs font-semibold ${t.passed ? "text-emerald-700" : "text-slate-500"}`}>{t.passed ? "Memenuhi" : "Belum memenuhi"}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        Jalur khusus (cum laude/diaspora, penyandang disabilitas, putra/putri Papua) hanya berlaku bagi pelamar yang memenuhi
        syarat formasi tersebut.
      </p>
    </div>
  );
}
