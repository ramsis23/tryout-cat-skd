"use client";

import { Building2, Globe2, Medal } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { LeaderboardRow, LeaderboardScope, LeaderboardView } from "@/lib/types";

const tabs: { scope: LeaderboardScope; label: string; Icon: typeof Globe2 }[] = [
  { scope: "national", label: "Semua Akun", Icon: Globe2 },
  { scope: "institution", label: "Instansi Saya", Icon: Building2 },
];

export function Leaderboard({ packageId, token }: { packageId: string; token: string }) {
  const [scope, setScope] = useState<LeaderboardScope>("national");
  const [data, setData] = useState<Partial<Record<LeaderboardScope, LeaderboardView>>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data[scope]) return;
    let cancelled = false;
    api
      .leaderboard(token, packageId, scope, 50)
      .then((v) => {
        if (!cancelled) {
          setData((d) => ({ ...d, [scope]: v }));
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [scope, data, packageId, token]);

  const view = data[scope];
  const meInList = view?.entries.some((e) => e.is_me);

  return (
    <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Medal className="size-5 text-amber-500" aria-hidden /> Peringkat
        </h2>
        <div role="tablist" className="inline-flex rounded-lg bg-slate-100 p-1">
          {tabs.map(({ scope: s, label, Icon }) => (
            <button
              key={s}
              role="tab"
              aria-selected={scope === s}
              onClick={() => setScope(s)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${
                scope === s ? "bg-white text-blue-900 shadow" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {error && <Alert tone="error">{error}</Alert>}
        {!view && !error && <Spinner label="Memuat peringkat..." />}
        {view && (
          <>
            <p className="mb-3 text-sm text-slate-600">
              {scope === "institution"
                ? view.institution
                  ? <>Pelamar <b>{view.institution}</b> · {view.total_participants} peserta</>
                  : "Instansi tujuan belum diisi pada akun Anda."
                : <>{view.total_participants} akun di perangkat ini</>}
              {" · "}diurutkan: total, lalu TKP, TIU, TWK. Hanya percobaan pertama yang dihitung.
            </p>
            {view.entries.length === 0 ? (
              <Alert>Belum ada peserta pada peringkat ini.</Alert>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-2 py-2">#</th>
                      <th className="px-2 py-2">Nama</th>
                      {scope === "national" && <th className="px-2 py-2">Instansi</th>}
                      <th className="px-2 py-2 text-right">TWK</th>
                      <th className="px-2 py-2 text-right">TIU</th>
                      <th className="px-2 py-2 text-right">TKP</th>
                      <th className="px-2 py-2 text-right">Total</th>
                      <th className="px-2 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.entries.map((r) => (
                      <Row key={`${r.rank}-${r.name}`} r={r} showInst={scope === "national"} />
                    ))}
                    {view.me && !meInList && (
                      <>
                        <tr>
                          <td colSpan={8} className="py-1 text-center text-slate-400">⋯</td>
                        </tr>
                        <Row r={view.me} showInst={scope === "national"} />
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Row({ r, showInst }: { r: LeaderboardRow; showInst: boolean }) {
  return (
    <tr className={`border-b border-slate-100 ${r.is_me ? "bg-blue-50 font-semibold" : ""}`}>
      <td className="px-2 py-2 tabular-nums">{r.rank}</td>
      <td className="px-2 py-2">
        {r.name}
        {r.is_me && <span className="ml-1.5 rounded bg-blue-700 px-1.5 py-0.5 text-[10px] text-white">Anda</span>}
      </td>
      {showInst && <td className="px-2 py-2 text-slate-600">{r.institution || "-"}</td>}
      <td className="px-2 py-2 text-right tabular-nums">{r.score.twk}</td>
      <td className="px-2 py-2 text-right tabular-nums">{r.score.tiu}</td>
      <td className="px-2 py-2 text-right tabular-nums">{r.score.tkp}</td>
      <td className="px-2 py-2 text-right font-bold tabular-nums">{r.score.total}</td>
      <td className="px-2 py-2">
        <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${r.is_passed ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
          {r.is_passed ? "P/L" : "TL"}
        </span>
      </td>
    </tr>
  );
}
