"use client";

import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Lightbulb, Lock, RotateCcw, XCircle } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState, type SyntheticEvent } from "react";
import { AppHeader } from "@/components/AppHeader";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Watermark } from "@/components/exam/Watermark";
import { ContentGuard } from "@/components/guard/ContentGuard";
import { Alert, Button, Spinner, buttonClass } from "@/components/ui";
import { RichText } from "@/components/ui/RichText";
import { ApiError, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL } from "@/lib/format";
import { getPracticeSet, loadPracticeAnswers, savePracticeAnswers, type PracticeAnswers } from "@/lib/practice-storage";
import { useQueryParam } from "@/lib/route-id";
import type { Category, PracticeItem, PracticeSetDetail, User } from "@/lib/types";

const block = (e: SyntheticEvent) => e.preventDefault();
const SLUG_RE = /^[a-z0-9-]{3,60}$/;

export default function PracticeRunnerPage() {
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          <Suspense fallback={<Spinner label="Memuat latihan..." />}>
            <RunnerRoute user={user} token={token} />
          </Suspense>
        </div>
      )}
    </RequireAuth>
  );
}

function RunnerRoute({ user, token }: { user: User; token: string }) {
  const slug = useQueryParam("set") ?? "";
  if (!SLUG_RE.test(slug)) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Alert tone="error">
          Set latihan tidak valid.{" "}
          <Link href="/latihan/" className="font-semibold underline">
            Pilih set latihan
          </Link>
        </Alert>
      </main>
    );
  }
  return <Runner key={slug} slug={slug} user={user} token={token} />;
}

function scoreOf(it: PracticeItem, key: string | undefined): number {
  return it.options?.find((o) => o.key === key)?.score ?? 0;
}

/** Warna kotak nomor soal sesuai hasil jawaban. */
function tone(it: PracticeItem, cat: Category, answer: string | undefined, active: boolean) {
  const ring = active ? " ring-2 ring-offset-1 ring-blue-700" : "";
  if (it.locked) return "bg-slate-100 text-slate-400 border-slate-200" + ring;
  if (!answer) return "bg-white text-slate-700 border-slate-300 hover:bg-slate-50" + ring;
  const s = scoreOf(it, answer);
  if (cat !== "TKP") return (s === 5 ? "bg-emerald-600 text-white border-emerald-700" : "bg-red-600 text-white border-red-700") + ring;
  return (s >= 5 ? "bg-emerald-600 text-white border-emerald-700" : s >= 3 ? "bg-amber-400 text-slate-900 border-amber-500" : "bg-orange-500 text-white border-orange-600") + ring;
}

function Runner({ slug, user, token }: { slug: string; user: User; token: string }) {
  const [data, setData] = useState<PracticeSetDetail | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [answers, setAnswers] = useState<PracticeAnswers>({});
  const [current, setCurrent] = useState(1);

  useEffect(() => {
    let cancelled = false;
    // Isi set dari bank soal yang dibundel; progres dari SQLite.
    Promise.all([getPracticeSet(token, slug), loadPracticeAnswers(user.id, slug)])
      .then(([res, saved]) => {
        if (cancelled) return;
        // Jawaban untuk soal yang kini terkunci/hilang tidak dihitung.
        const valid: PracticeAnswers = {};
        for (const it of res.items) if (!it.locked && saved[it.number]) valid[it.number] = saved[it.number];
        setAnswers(valid);
        setData(res);
        const firstOpen = res.items.find((it) => !it.locked && !valid[it.number]) ?? res.items[0];
        if (firstOpen) setCurrent(firstOpen.number);
      })
      .catch((err) => {
        if (!cancelled) setError({ code: err instanceof ApiError ? err.code : "UNKNOWN", message: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, token, user.id]);

  const items = useMemo(() => data?.items ?? [], [data]);
  const cat = data?.set.category ?? "TWK";
  const stats = useMemo(() => {
    const open = items.filter((it) => !it.locked);
    const answered = open.filter((it) => answers[it.number]);
    const points = answered.reduce((n, it) => n + scoreOf(it, answers[it.number]), 0);
    const correct = answered.filter((it) => scoreOf(it, answers[it.number]) === 5).length;
    return { open: open.length, locked: items.length - open.length, answered: answered.length, points, correct };
  }, [items, answers]);

  function update(next: PracticeAnswers) {
    const prev = answers;
    setAnswers(next);
    void savePracticeAnswers(user.id, slug, prev, next);
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Alert tone="error">
          {error.code === "PRACTICE_NOT_FOUND" ? "Set latihan tidak ditemukan atau sedang tidak aktif." : error.message}{" "}
          <Link href="/latihan/" className="font-semibold underline">
            Kembali ke daftar latihan
          </Link>
        </Alert>
      </main>
    );
  }
  if (!data) return <Spinner label="Memuat soal latihan..." />;

  const it = items.find((x) => x.number === current) ?? items[0];
  const idx = it ? items.indexOf(it) : -1;
  const answer = it ? answers[it.number] : undefined;

  return (
    <ContentGuard>
      <main className="mx-auto max-w-7xl space-y-4 p-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
              Latihan Intensif · {cat} · {CATEGORY_LABEL[cat]}
            </p>
            <h1 className="text-2xl font-bold">{data.set.title}</h1>
            <p className="text-sm text-slate-600">
              Dijawab {stats.answered}/{stats.open} soal ·{" "}
              {cat === "TKP" ? (
                <>
                  total <b>{stats.points}</b> poin
                  {stats.answered > 0 && <> (rata-rata {(stats.points / stats.answered).toFixed(1)})</>}
                </>
              ) : (
                <>
                  benar <b>{stats.correct}</b> · nilai <b>{stats.points}</b>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {stats.answered > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (window.confirm("Hapus semua jawaban di set ini dan mulai dari awal?")) {
                    update({});
                    setCurrent(items[0]?.number ?? 1);
                  }
                }}
              >
                <RotateCcw className="size-4" aria-hidden /> Ulang dari awal
              </Button>
            )}
            <Link href="/latihan/" className={buttonClass("secondary", "sm")}>
              <ArrowLeft className="size-4" aria-hidden /> Daftar latihan
            </Link>
          </div>
        </div>

        {it && (
          <div className="flex flex-col gap-4 lg:flex-row">
            <article className="relative overflow-hidden rounded-lg bg-white shadow lg:w-[70%]">
              <Watermark owner={user.email} />
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div>
                  <h2 className="text-lg font-bold">Soal Nomor {it.number}</h2>
                  {it.label && <p className="text-xs font-medium text-slate-500">{it.label}</p>}
                </div>
                <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-900">
                  {data.set.name || cat}
                </span>
              </div>

              {it.locked ? (
                <LockedItem total={items.length} />
              ) : (
                <div className="exam-content select-none space-y-5 px-5 py-5" onContextMenu={block} onCopy={block} onCut={block} onDragStart={block}>
                  <RichText text={it.question ?? ""} className="block whitespace-pre-line text-[15px] leading-relaxed" />
                  {it.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                    <img src={it.image_url} alt={`Gambar soal nomor ${it.number}`} draggable={false} className="max-h-80 max-w-full rounded border border-slate-200" />
                  )}
                  <ul className="space-y-2">
                    {(it.options ?? []).map((o) => {
                      const mine = answer === o.key;
                      const best = o.score === 5;
                      let cls = "border-slate-200 hover:border-blue-400 hover:bg-blue-50";
                      if (answer) cls = best ? "border-emerald-500 bg-emerald-50" : mine ? "border-red-400 bg-red-50" : "border-slate-200";
                      return (
                        <li key={o.key}>
                          <button
                            type="button"
                            disabled={!!answer}
                            aria-pressed={mine}
                            onClick={() => update({ ...answers, [it.number]: o.key })}
                            className={`flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left transition disabled:cursor-default ${cls} ${mine ? "ring-2 ring-blue-600" : ""}`}
                          >
                            <span
                              className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                                answer && best ? "border-emerald-600 bg-emerald-600 text-white" : mine ? "border-blue-700 bg-blue-700 text-white" : "border-slate-400"
                              }`}
                            >
                              {o.key}
                            </span>
                            <span className="flex-1 pt-0.5 text-[15px] leading-snug">
                              {o.image_url && (
                                // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                                <img src={o.image_url} alt={`Gambar pilihan ${o.key}`} draggable={false} className="mb-1 block max-h-24 max-w-full rounded border border-slate-200 bg-white" />
                              )}
                              {o.text && <RichText text={o.text} />}
                            </span>
                            {answer && (
                              <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${o.score > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
                                {o.score} poin
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  {answer && (
                    <>
                      <Feedback cat={cat} answer={answer} score={scoreOf(it, answer)} />
                      {it.explanation && (
                        <div className="rounded-md bg-amber-50 p-4 ring-1 ring-amber-200">
                          <h3 className="mb-1 flex items-center gap-2 font-bold text-amber-900">
                            <Lightbulb className="size-4" aria-hidden /> Pembahasan
                          </h3>
                          <RichText text={it.explanation} className="block whitespace-pre-line text-sm leading-relaxed text-slate-800" />
                        </div>
                      )}
                      <button
                        type="button"
                        className="relative z-20 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline"
                        onClick={() => {
                          const next = { ...answers };
                          delete next[it.number];
                          update(next);
                        }}
                      >
                        <RotateCcw className="size-4" aria-hidden /> Coba soal ini lagi
                      </button>
                    </>
                  )}
                </div>
              )}

              <div className="relative z-20 flex justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
                <Button variant="secondary" disabled={idx <= 0} onClick={() => setCurrent(items[idx - 1].number)}>
                  <ChevronLeft className="size-4" aria-hidden /> Sebelumnya
                </Button>
                <Button disabled={idx >= items.length - 1} onClick={() => setCurrent(items[idx + 1].number)}>
                  Berikutnya <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </article>

            <aside className="h-fit rounded-lg bg-white p-4 shadow lg:sticky lg:top-4 lg:w-[30%]">
              <h2 className="mb-3 font-bold">Nomor Soal</h2>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-6">
                {items.map((x) => (
                  <button
                    key={x.number}
                    type="button"
                    onClick={() => setCurrent(x.number)}
                    aria-label={`Soal ${x.number}${x.locked ? " (terkunci)" : answers[x.number] ? " (sudah dijawab)" : ""}`}
                    aria-current={x.number === it?.number ? "true" : undefined}
                    className={`relative flex aspect-square items-center justify-center rounded border text-sm font-semibold ${tone(x, cat, answers[x.number], x.number === it?.number)}`}
                  >
                    {x.locked ? <Lock className="size-3.5" aria-hidden /> : x.number}
                  </button>
                ))}
              </div>
              <ul className="mt-4 space-y-1 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-sm bg-emerald-600" aria-hidden /> {cat === "TKP" ? "Skor 5" : "Benar"}
                </li>
                {cat === "TKP" ? (
                  <>
                    <li className="flex items-center gap-2">
                      <span className="size-3 rounded-sm bg-amber-400" aria-hidden /> Skor 3–4
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="size-3 rounded-sm bg-orange-500" aria-hidden /> Skor 1–2
                    </li>
                  </>
                ) : (
                  <li className="flex items-center gap-2">
                    <span className="size-3 rounded-sm bg-red-600" aria-hidden /> Salah
                  </li>
                )}
              </ul>
            </aside>
          </div>
        )}
      </main>
    </ContentGuard>
  );
}

function Feedback({ cat, answer, score }: { cat: Category; answer: string; score: number }) {
  if (cat === "TKP") {
    return (
      <Alert tone={score >= 5 ? "success" : score >= 3 ? "warning" : "error"}>
        Pilihan {answer} bernilai <b>{score} poin</b>
        {score < 5 ? ". Perhatikan pilihan bernilai 5 poin dan pembahasannya." : " (respons terbaik)."}
      </Alert>
    );
  }
  return score === 5 ? (
    <Alert tone="success">
      <span className="inline-flex items-center gap-1">
        <CheckCircle2 className="size-4" aria-hidden /> Jawaban {answer} benar (+5 poin).
      </span>
    </Alert>
  ) : (
    <Alert tone="error">
      <span className="inline-flex items-center gap-1">
        <XCircle className="size-4" aria-hidden /> Jawaban {answer} kurang tepat (0 poin). Kunci ditandai hijau.
      </span>
    </Alert>
  );
}

/** Cadangan bila data soal tidak lengkap (di versi standalone semua soal terbuka). */
function LockedItem({ total }: { total: number }) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
      <div className="rounded-full bg-slate-100 p-4 text-slate-500">
        <Lock className="size-8" aria-hidden />
      </div>
      <h3 className="text-lg font-bold">Soal belum tersedia</h3>
      <p className="max-w-md text-sm text-slate-600">Soal ini tidak ditemukan di bank soal ({total} soal pada set ini).</p>
    </div>
  );
}
