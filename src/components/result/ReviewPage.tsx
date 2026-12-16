"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, Lightbulb, Lock, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type SyntheticEvent } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppLink } from "@/components/AppLink";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Watermark } from "@/components/exam/Watermark";
import { ContentGuard } from "@/components/guard/ContentGuard";
import { Alert, Button, FullPageSpinner, Spinner, buttonClass } from "@/components/ui";
import { RichText } from "@/components/ui/RichText";
import { ApiError, api, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL } from "@/lib/format";
import { examHref, resultHref } from "@/lib/nav";
import { useRouteId } from "@/lib/route-id";
import type { Category, ResultView, ReviewItem, User } from "@/lib/types";

const block = (e: SyntheticEvent) => e.preventDefault();

type Filter = "all" | Category | "wrong" | "empty";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "TWK", label: "TWK" },
  { id: "TIU", label: "TIU" },
  { id: "TKP", label: "TKP" },
  { id: "wrong", label: "Salah (TWK/TIU)" },
  { id: "empty", label: "Tidak dijawab" },
];

function matches(it: ReviewItem, f: Filter) {
  if (f === "all") return true;
  if (f === "wrong") return it.is_correct === false && it.your_answer !== null;
  if (f === "empty") return it.your_answer === null;
  return it.category === f;
}

/** Warna kotak grid pembahasan. */
function tone(it: ReviewItem) {
  if (it.your_answer === null) return "bg-slate-300 text-slate-700 border-slate-400";
  if (it.is_correct === true) return "bg-emerald-600 text-white border-emerald-700";
  if (it.is_correct === false) return "bg-red-600 text-white border-red-700";
  // TKP: gradasi menurut poin yang didapat (1–5)
  return it.earned >= 5
    ? "bg-emerald-600 text-white border-emerald-700"
    : it.earned >= 3
      ? "bg-amber-400 text-slate-900 border-amber-500"
      : "bg-orange-500 text-white border-orange-600";
}

export function ReviewPage() {
  const route = useRouteId();
  if (route.state === "pending") return <FullPageSpinner />;
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          {route.state === "invalid" ? (
            <main className="mx-auto max-w-6xl p-4">
              <Alert tone="error">Alamat halaman tidak valid.</Alert>
            </main>
          ) : (
            <Review key={route.id} packageId={route.id} user={user} token={token} />
          )}
        </div>
      )}
    </RequireAuth>
  );
}

function Locked({ message, packageId }: { message: string; packageId: string }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-3 p-8 text-center">
      <div className="rounded-full bg-slate-200 p-4 text-slate-600">
        <Lock className="size-8" aria-hidden />
      </div>
      <h1 className="text-xl font-bold">Pembahasan terkunci</h1>
      <p className="text-slate-600">{message}</p>
      <div className="flex gap-2">
        <Link href="/dashboard/" className={buttonClass("secondary")}>
          <ArrowLeft className="size-4" aria-hidden /> Dashboard
        </Link>
        <AppLink href={examHref(packageId)} className={buttonClass("primary")}>
          <PlayCircle className="size-4" aria-hidden /> Kerjakan Paket
        </AppLink>
      </div>
    </main>
  );
}

function Review({ packageId, user, token }: { packageId: string; user: User; token: string }) {
  const [data, setData] = useState<ResultView | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [current, setCurrent] = useState(1);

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

  const review = useMemo(() => data?.review ?? [], [data]);
  const visible = useMemo(() => review.filter((it) => matches(it, filter)), [review, filter]);

  if (error?.code === "RESULT_NOT_FOUND") {
    return <Locked packageId={packageId} message="Pembahasan hanya terbuka setelah Anda menyelesaikan paket tryout ini." />;
  }
  if (error) {
    return (
      <main className="mx-auto max-w-6xl p-4">
        <Alert tone="error">{error.message}</Alert>
      </main>
    );
  }
  if (!data) return <Spinner label="Memuat pembahasan..." />;
  if (!data.review_available || !data.review) {
    return <Locked packageId={packageId} message="Anda sedang mengerjakan ulang paket ini. Selesaikan ujian terlebih dahulu untuk membuka pembahasan." />;
  }

  const it = visible.find((x) => x.number === current) ?? visible[0];
  const idx = it ? visible.indexOf(it) : -1;

  return (
    <ContentGuard>
      <main className="mx-auto max-w-7xl space-y-4 p-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Pembahasan Soal</h1>
            <p className="text-sm text-slate-600">
              Berdasarkan jawaban percobaan terakhir · total nilai <b>{data.result.score.total}</b> (TWK {data.result.score.twk} · TIU{" "}
              {data.result.score.tiu} · TKP {data.result.score.tkp})
            </p>
          </div>
          <AppLink href={resultHref(packageId)} className="text-sm font-semibold text-blue-700 hover:underline">
            ← Kembali ke hasil
          </AppLink>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter soal">
          {FILTERS.map((f) => {
            const count = review.filter((x) => matches(x, f.id)).length;
            return (
              <button
                key={f.id}
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${
                  filter === f.id ? "bg-blue-700 text-white ring-blue-700" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                {f.label} <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {!it ? (
          <Alert>Tidak ada soal pada filter ini.</Alert>
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row">
            <article className="relative overflow-hidden rounded-lg bg-white shadow lg:w-[70%]">
              <Watermark owner={user.email} />
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div>
                  <h2 className="text-lg font-bold">Soal Nomor {it.number}</h2>
                  {it.label && <p className="text-xs font-medium text-slate-500">{it.label}</p>}
                </div>
                <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-900">
                  {it.category} · {CATEGORY_LABEL[it.category]}
                </span>
              </div>
              <div className="exam-content select-none space-y-5 px-5 py-5" onContextMenu={block} onCopy={block} onCut={block} onDragStart={block}>
                <RichText text={it.question} className="block whitespace-pre-line text-[15px] leading-relaxed" />
                {it.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                  <img src={it.image_url} alt={`Gambar soal nomor ${it.number}`} draggable={false} className="max-h-80 max-w-full rounded border border-slate-200" />
                )}
                <ul className="space-y-2">
                  {it.options.map((o) => {
                    const mine = it.your_answer === o.key;
                    const best = o.score === 5;
                    const cls = best
                      ? "border-emerald-500 bg-emerald-50"
                      : mine
                        ? "border-red-400 bg-red-50"
                        : "border-slate-200";
                    return (
                      <li key={o.key} className={`flex items-start gap-3 rounded-md border px-3 py-2.5 ${cls} ${mine ? "ring-2 ring-blue-600" : ""}`}>
                        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${best ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400"}`}>
                          {o.key}
                        </span>
                        <span className="flex-1 pt-0.5 text-[15px] leading-snug">
                          {o.image_url && (
                            // eslint-disable-next-line @next/next/no-img-element -- static export tanpa image optimizer
                            <img src={o.image_url} alt={`Gambar pilihan ${o.key}`} draggable={false} className="mb-1 block max-h-24 max-w-full rounded border border-slate-200 bg-white" />
                        )}
                          {o.text && <RichText text={o.text} />}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1 text-xs">
                          <span className={`rounded px-1.5 py-0.5 font-bold ${o.score > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
                            {o.score} poin
                          </span>
                          {mine && <span className="rounded bg-blue-700 px-1.5 py-0.5 font-semibold text-white">Jawaban Anda</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <Alert tone={it.your_answer === null ? "warning" : it.is_correct === false ? "error" : "success"}>
                  {it.your_answer === null
                    ? "Soal ini tidak Anda jawab (0 poin)."
                    : it.is_correct === null
                      ? `Jawaban Anda ${it.your_answer} bernilai ${it.earned} poin.`
                      : it.is_correct
                        ? `Jawaban Anda ${it.your_answer} benar (+${it.earned} poin).`
                        : `Jawaban Anda ${it.your_answer} salah (0 poin).`}
                </Alert>
                <div className="rounded-md bg-amber-50 p-4 ring-1 ring-amber-200">
                  <h3 className="mb-1 flex items-center gap-2 font-bold text-amber-900">
                    <Lightbulb className="size-4" aria-hidden /> Pembahasan
                  </h3>
                  <RichText text={it.explanation} className="block whitespace-pre-line text-sm leading-relaxed text-slate-800" />
                </div>
              </div>
              <div className="relative z-20 flex justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
                <Button variant="secondary" disabled={idx <= 0} onClick={() => setCurrent(visible[idx - 1].number)}>
                  <ChevronLeft className="size-4" aria-hidden /> Sebelumnya
                </Button>
                <Button disabled={idx >= visible.length - 1} onClick={() => setCurrent(visible[idx + 1].number)}>
                  Berikutnya <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </article>

            <aside className="space-y-3 rounded-lg bg-white p-4 shadow lg:sticky lg:top-4 lg:w-[30%] lg:self-start">
              <h2 className="font-bold">Nomor Soal</h2>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-emerald-600" />Benar / TKP 5</span>
                <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-red-600" />Salah</span>
                <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-amber-400" />TKP 3–4</span>
                <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-orange-500" />TKP 1–2</span>
                <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-slate-300" />Kosong</span>
              </div>
              <div className="grid grid-cols-10 gap-1">
                {visible.map((x) => (
                  <button
                    key={x.number}
                    onClick={() => setCurrent(x.number)}
                    aria-current={x.number === it.number ? "step" : undefined}
                    aria-label={`Soal ${x.number}`}
                    className={`flex aspect-square items-center justify-center rounded border text-[11px] font-bold tabular-nums ${tone(x)} ${
                      x.number === it.number ? "ring-2 ring-blue-700 ring-offset-1" : ""
                    }`}
                  >
                    {x.number}
                  </button>
                ))}
              </div>
            </aside>
          </div>
        )}
      </main>
    </ContentGuard>
  );
}
