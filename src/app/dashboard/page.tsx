"use client";

import { ArrowRight, BarChart3, BookOpenCheck, CheckCircle2, Clock, FileText, PlayCircle, RotateCcw, Trophy, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppLink } from "@/components/AppLink";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SaweriaCard } from "@/components/SaweriaCard";
import { Alert, Button, Spinner, buttonClass } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { examHref, hardNavigate, resultHref, reviewHref } from "@/lib/nav";
import { LEVELS, type Level, type PackageItem, type User } from "@/lib/types";

export default function DashboardPage() {
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          <Dashboard user={user} token={token} />
        </div>
      )}
    </RequireAuth>
  );
}

function Dashboard({ user, token }: { user: User; token: string }) {
  const [packages, setPackages] = useState<PackageItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    api
      .packages(token)
      .then((res) => {
        if (cancelled) return;
        setPackages(res.packages);
        setError(null);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // Satu kartu per nomor paket; tiap kartu memuat tiga tingkat.
  const groups = useMemo(() => {
    const by = new Map<number, PackageItem[]>();
    for (const p of packages ?? []) by.set(p.number, [...(by.get(p.number) ?? []), p]);
    return [...by.entries()].sort((a, b) => a[0] - b[0]);
  }, [packages]);

  const summary = useMemo(() => {
    const list = packages ?? [];
    const done = list.filter((p) => p.attempts > 0);
    const passed = done.filter((p) => p.last_passed).length;
    const best = done.reduce((m, p) => Math.max(m, p.best_total ?? 0), 0);
    return { total: list.length, done: done.length, passed, best };
  }, [packages]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Halo, {user.full_name.split(" ")[0]} 👋</h1>
        <p className="text-slate-600">
          Pilih paket tryout SKD lalu tingkat kesulitannya: <b>Mudah</b>, <b>Menengah</b>, atau <b>Tinggi</b>. Setiap
          tryout berisi 110 soal dengan waktu 100 menit, seperti CAT BKN, dan bisa dikerjakan berulang kali tanpa internet.
        </p>
      </div>

      {error && (
        <Alert tone="error" className="mb-4">
          {error}{" "}
          <button className="font-semibold underline" onClick={load}>
            Coba lagi
          </button>
        </Alert>
      )}

      {packages && packages.length > 0 && (
        <section aria-label="Ringkasan" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Tryout tersedia (11 paket × 3 tingkat)" value={summary.total} />
          <Stat label="Sudah dikerjakan" value={summary.done} />
          <Stat label="Lulus ambang batas (terakhir)" value={summary.passed} />
          <Stat label="Nilai total terbaik" value={summary.best || "-"} />
        </section>
      )}

      <AppLink
        href="/latihan/"
        className="mb-8 flex flex-col gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-blue-200 transition hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-blue-100 p-2 text-blue-800">
            <BookOpenCheck className="size-6" aria-hidden />
          </span>
          <div>
            <h2 className="font-bold">Belajar: Latihan Intensif per Model Soal</h2>
            <p className="text-sm text-slate-600">
              21 materi SKD 2026 (TWK, TIU verbal/numerik/figural, TKP) dalam tiga tingkat — 15, 20, atau 25 soal per set —
              dengan jawaban yang langsung dinilai dan pembahasan seketika.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-700">
          Mulai latihan <ArrowRight className="size-4" aria-hidden />
        </span>
      </AppLink>

      {packages === null && !error && <Spinner label="Memuat paket..." />}
      {packages?.length === 0 && <Alert>Bank soal tidak ditemukan di aplikasi ini.</Alert>}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {groups.map(([n, list]) => (
          <PackageGroup key={n} number={n} list={list} />
        ))}
        {/* Mengisi slot kosong setelah paket terakhir (11 paket → slot ke-12). */}
        {packages && packages.length > 0 && <SaweriaCard />}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-2xl font-extrabold tabular-nums text-blue-900">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

const linkBtn = buttonClass("soft");

const LEVEL_STYLE: Record<Level, { on: string; dot: string }> = {
  mudah: { on: "bg-emerald-600 text-white", dot: "bg-emerald-500" },
  menengah: { on: "bg-amber-500 text-white", dot: "bg-amber-500" },
  tinggi: { on: "bg-rose-600 text-white", dot: "bg-rose-500" },
};

/** Kartu satu nomor paket dengan pemilih tingkat Mudah / Menengah / Tinggi. */
function PackageGroup({ number, list }: { number: number; list: PackageItem[] }) {
  const byLevel = new Map(list.map((p) => [p.level, p]));
  // Default: tingkat yang sedang dikerjakan, lalu tingkat terakhir yang pernah dikerjakan, lalu Mudah.
  const initial =
    list.find((p) => p.exam_in_progress)?.level ??
    [...list].reverse().find((p) => p.attempts > 0)?.level ??
    list[0]?.level ??
    "mudah";
  const [level, setLevel] = useState<Level>(initial);
  const p = byLevel.get(level) ?? list[0];
  const info = LEVELS.find((l) => l.id === p.level);
  return (
    <article className="flex flex-col rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="mb-3 flex items-start justify-between gap-2">
        <h2 className="text-lg font-bold leading-snug">Tryout SKD 2026 · Paket {number}</h2>
        <StatusBadge p={p} />
      </div>
      <div role="tablist" aria-label={`Tingkat paket ${number}`} className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {LEVELS.filter((l) => byLevel.has(l.id)).map((l) => {
          const item = byLevel.get(l.id)!;
          const active = l.id === p.level;
          return (
            <button
              key={l.id}
              role="tab"
              aria-selected={active}
              onClick={() => setLevel(l.id)}
              className={`relative rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                active ? LEVEL_STYLE[l.id].on + " shadow-sm" : "text-slate-600 hover:bg-white"
              }`}
            >
              {l.name}
              {item.attempts > 0 && !active && (
                <span className={`absolute right-1 top-1 size-1.5 rounded-full ${LEVEL_STYLE[l.id].dot}`} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
      {info && <p className="mb-3 text-xs text-slate-500">{info.hint}</p>}
      <PackageBody p={p} />
    </article>
  );
}

function StatusBadge({ p }: { p: PackageItem }) {
  if (!p.last_score) return null;
  return p.last_passed ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
      <CheckCircle2 className="size-3" aria-hidden /> Lulus
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
      <XCircle className="size-3" aria-hidden /> Belum lulus
    </span>
  );
}

function PackageBody({ p }: { p: PackageItem }) {
  const startLabel = p.attempts > 0 ? "Kerjakan Ulang" : "Mulai Ujian";
  return (
    <>
      <ul className="mb-4 space-y-1 text-sm text-slate-700">
        <li className="flex items-center gap-2">
          <FileText className="size-4 text-slate-400" aria-hidden /> {p.question_count} soal (TWK 30 · TIU 35 · TKP 45)
        </li>
        <li className="flex items-center gap-2">
          <Clock className="size-4 text-slate-400" aria-hidden /> {Math.round(p.duration_seconds / 60)} menit
        </li>
        {p.attempts > 0 && (
          <li className="flex items-center gap-2">
            <RotateCcw className="size-4 text-slate-400" aria-hidden /> Sudah dikerjakan {p.attempts}×
          </li>
        )}
        {p.last_score && (
          <li className="flex items-start gap-2">
            <Trophy className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
            <span>
              Terakhir <b>{p.last_score.total}</b> (TWK {p.last_score.twk} · TIU {p.last_score.tiu} · TKP {p.last_score.tkp})
              {p.best_total !== null && p.attempts > 1 && <> · terbaik <b>{p.best_total}</b></>}
            </span>
          </li>
        )}
      </ul>

      <div className="mt-auto space-y-2">
        {p.exam_in_progress && (
          <Alert tone="warning" className="py-2">
            Ujian sedang berjalan, waktu terus berjalan.
          </Alert>
        )}
        {p.exam_in_progress ? (
          <Button className="w-full" variant="warning" onClick={() => hardNavigate(examHref(p.id))}>
            <PlayCircle className="size-4" aria-hidden /> Lanjutkan Ujian
          </Button>
        ) : (
          <Button className="w-full" variant={p.attempts > 0 ? "primary" : "success"} onClick={() => hardNavigate(examHref(p.id))}>
            <PlayCircle className="size-4" aria-hidden /> {startLabel}
          </Button>
        )}

        {p.attempts > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <AppLink href={resultHref(p.id)} className={linkBtn}>
              <BarChart3 className="size-4" aria-hidden /> Hasil
            </AppLink>
            <AppLink href={reviewHref(p.id)} className={linkBtn}>
              <BookOpenCheck className="size-4" aria-hidden /> Pembahasan
            </AppLink>
          </div>
        )}
      </div>
    </>
  );
}
