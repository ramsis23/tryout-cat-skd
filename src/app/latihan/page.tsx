"use client";

import { ArrowLeft, BookOpenCheck, Shapes, Sigma, UserRoundCheck, Landmark, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { AppHeader } from "@/components/AppHeader";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Alert, Spinner, buttonClass } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { getPracticeList, practiceProgress } from "@/lib/practice-storage";
import { LEVELS, type Level, type PracticeList, type PracticeSetView, type User } from "@/lib/types";

const LEVEL_KEY = "catskd.latihan.tingkat";

function savedLevel(): Level {
  try {
    const v = window.localStorage.getItem(LEVEL_KEY);
    if (v === "mudah" || v === "menengah" || v === "tinggi") return v;
  } catch {
    /* abaikan */
  }
  return "mudah";
}

export default function PracticeListPage() {
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          <PracticeIndex user={user} token={token} />
        </div>
      )}
    </RequireAuth>
  );
}

type Section = { id: string; title: string; hint: string; Icon: ComponentType<{ className?: string }>; sets: PracticeSetView[] };

function sections(sets: PracticeSetView[]): Section[] {
  const by = (pred: (s: PracticeSetView) => boolean) => sets.filter(pred);
  return [
    { id: "twk", title: "TWK · Tes Wawasan Kebangsaan", hint: "Nasionalisme, integritas, bela negara, empat konsensus, dan Bahasa Indonesia.", Icon: Landmark, sets: by((s) => s.category === "TWK") },
    { id: "tiu-verbal", title: "TIU Verbal", hint: "Silogisme, penalaran induktif, dan analitis.", Icon: MessageSquareText, sets: by((s) => s.category === "TIU" && s.group === "Verbal") },
    { id: "tiu-numerik", title: "TIU Numerik", hint: "Berhitung, deret angka, perbandingan kuantitatif, dan soal cerita.", Icon: Sigma, sets: by((s) => s.category === "TIU" && s.group === "Numerik") },
    { id: "tiu-figural", title: "TIU Figural", hint: "Serial, analogi, dan penalaran matriks bergambar.", Icon: Shapes, sets: by((s) => s.category === "TIU" && s.group === "Figural") },
    { id: "tkp", title: "TKP · Tes Karakteristik Pribadi", hint: "Enam aspek TKP dengan skor 1–5 untuk setiap pilihan.", Icon: UserRoundCheck, sets: by((s) => s.category === "TKP") },
  ].filter((x) => x.sets.length > 0);
}

function PracticeIndex({ user, token }: { user: User; token: string }) {
  const [data, setData] = useState<PracticeList | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [level, setLevelState] = useState<Level>(savedLevel);
  const setLevel = (l: Level) => {
    setLevelState(l);
    try {
      window.localStorage.setItem(LEVEL_KEY, l);
    } catch {
      /* abaikan */
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([getPracticeList(token), practiceProgress(user.id)])
      .then(([res, prog]) => {
        if (cancelled) return;
        setData(res);
        setProgress(prog);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [token, user.id]);

  const levelSets = useMemo(() => (data?.sets ?? []).filter((s) => s.level === level), [data, level]);
  const groups = useMemo(() => sections(levelSets), [levelSets]);
  const totals = useMemo(() => {
    const sets = data?.sets ?? [];
    return { all: sets.reduce((n, s) => n + s.total, 0), sets: sets.length };
  }, [data]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <BookOpenCheck className="size-6 text-blue-700" aria-hidden /> Latihan Intensif
          </h1>
          <p className="max-w-3xl text-slate-600">
            Latihan per jenis dan model soal sesuai materi SKD KepmenPANRB No. 674 Tahun 2026. Jawaban langsung dinilai dan
            pembahasannya tampil seketika.
          </p>
        </div>
        <Link href="/dashboard/" className={buttonClass("secondary", "sm")}>
          <ArrowLeft className="size-4" aria-hidden /> Dashboard
        </Link>
      </div>

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!data && !error && <Spinner label="Memuat latihan..." />}

      {data && (
        <>
          <Alert tone="success" className="mb-6">
            {totals.all} soal latihan dalam {totals.sets} set (21 materi × 3 tingkat), semuanya bisa dikerjakan offline. Progres
            tersimpan di perangkat ini.
          </Alert>

          <div role="tablist" aria-label="Tingkat latihan" className="mb-6 grid gap-2 sm:grid-cols-3">
            {LEVELS.map((l) => {
              const active = l.id === level;
              return (
                <button
                  key={l.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLevel(l.id)}
                  className={`rounded-xl px-4 py-3 text-left ring-1 transition ${
                    active ? "bg-blue-700 text-white ring-blue-700 shadow" : "bg-white text-slate-700 ring-slate-200 hover:ring-blue-300"
                  }`}
                >
                  <div className="font-bold">
                    {l.name}
                    <span className="font-normal opacity-80"> · {l.practice} soal per materi</span>
                  </div>
                  <div className={`text-xs ${active ? "text-blue-100" : "text-slate-500"}`}>{l.hint}</div>
                </button>
              );
            })}
          </div>

          {groups.length === 0 && <Alert>Belum ada set latihan yang aktif.</Alert>}

          <div className="space-y-8">
            {groups.map((g) => (
              <section key={g.id} aria-labelledby={`sec-${g.id}`}>
                <h2 id={`sec-${g.id}`} className="flex items-center gap-2 text-lg font-bold">
                  <g.Icon className="size-5 text-blue-700" aria-hidden /> {g.title}
                </h2>
                <p className="mb-3 text-sm text-slate-500">{g.hint}</p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.sets.map((s) => (
                    <SetCard key={s.slug} s={s} done={progress[s.slug] ?? 0} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function SetCard({ s, done }: { s: PracticeSetView; done: number }) {
  const pct = s.total > 0 ? Math.round((Math.min(done, s.total) / s.total) * 100) : 0;
  return (
    <Link
      href={`/latihan/kerjakan/?set=${encodeURIComponent(s.slug)}`}
      className="group flex flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md hover:ring-blue-300"
    >
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="font-bold leading-snug group-hover:text-blue-800">{s.name || s.title}</h3>
        {done >= s.total && s.total > 0 && (
          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Selesai</span>
        )}
      </div>
      {s.description && <p className="mb-3 line-clamp-3 text-sm text-slate-600">{s.description}</p>}
      <div className="mt-auto">
        <div className="mb-1 flex justify-between text-xs text-slate-500">
          <span>{s.total} soal</span>
          <span>{done > 0 ? `${done} dikerjakan` : "Belum dikerjakan"}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </Link>
  );
}
