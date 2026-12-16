"use client";

import { BarChart3, BookOpenCheck, Clock, GraduationCap, HardDrive, Lightbulb, LogIn, UserPlus, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FullPageSpinner, buttonClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { APP_NAME } from "@/lib/config";
import { MATERI, THRESHOLDS } from "@/lib/site";

const FEATURES = [
  { Icon: Clock, title: "Seperti CAT BKN", text: "110 soal, 100 menit, grid nomor soal, dan timer ujian." },
  { Icon: BarChart3, title: "Nilai & ambang batas instan", text: "Skor TWK, TIU, TKP beserta status ambang batas umum dan jalur khusus 2026." },
  { Icon: Lightbulb, title: "Pembahasan lengkap", text: "Setiap soal disertai kunci dan alasan; TKP menampilkan skor 1–5 setiap pilihan." },
  { Icon: BookOpenCheck, title: "Belajar per model soal", text: "21 materi latihan intensif dengan penilaian dan pembahasan seketika." },
  { Icon: WifiOff, title: "Tanpa internet", text: "Seluruh soal ada di dalam aplikasi; bisa dipakai di mana saja." },
  { Icon: HardDrive, title: "Data di perangkat", text: "Akun, nilai, dan progres tersimpan di database SQLite perangkat ini." },
];

/** Halaman pembuka: pengguna yang sudah masuk langsung diarahkan ke dashboard. */
export default function HomePage() {
  const auth = useAuth();
  const router = useRouter();

  // Jumlah akun di perangkat: sekaligus membuka/menyiapkan database SQLite.
  const [accounts, setAccounts] = useState<number | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    if (auth.status === "authenticated") router.replace("/dashboard/");
  }, [auth.status, router]);

  useEffect(() => {
    let cancelled = false;
    api
      .localAccounts()
      .then((list) => !cancelled && setAccounts(list.length))
      .catch((err) => !cancelled && setDbError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  if (auth.status !== "anonymous") return <FullPageSpinner />;

  return (
    <main className="min-h-dvh bg-gradient-to-b from-blue-950 via-blue-900 to-blue-800 text-white">
      <div className="mx-auto max-w-5xl px-4 py-10 md:py-16">
        <div className="mb-8 flex items-center gap-3">
          <span className="rounded-lg bg-white/10 p-2 ring-1 ring-white/20">
            <GraduationCap className="size-8" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold uppercase tracking-wide md:text-3xl">{APP_NAME}</h1>
            <p className="text-sm text-blue-200">Tryout mandiri SKD CPNS 2026 · KepmenPANRB No. 674 Tahun 2026</p>
          </div>
        </div>

        <p className="max-w-2xl text-lg text-blue-100">
          11 paket tryout (110 soal per paket) dan latihan intensif per model soal, lengkap dengan pembahasan. Daftarkan akun
          lokal untuk mulai: data hanya tersimpan di perangkat ini.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/register/" className={buttonClass(accounts ? "inverse" : "accent", "lg")}>
            <UserPlus className="size-5" aria-hidden /> Daftar akun lokal
          </Link>
          <Link href="/login/" className={buttonClass(accounts ? "accent" : "inverse", "lg")}>
            <LogIn className="size-5" aria-hidden /> Masuk
          </Link>
        </div>
        {accounts !== null && accounts > 0 && (
          <p className="mt-3 text-sm text-blue-200">Ada {accounts} akun terdaftar di perangkat ini.</p>
        )}
        {dbError && (
          <p className="mt-3 rounded-md bg-red-500/20 px-3 py-2 text-sm text-red-100 ring-1 ring-red-300/40">
            Database lokal tidak dapat dibuka: {dbError}
          </p>
        )}

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ Icon, title, text }) => (
            <li key={title} className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
              <Icon className="mb-2 size-6 text-amber-300" aria-hidden />
              <h2 className="font-bold">{title}</h2>
              <p className="text-sm text-blue-100">{text}</p>
            </li>
          ))}
        </ul>

        <section className="mt-10 grid gap-4 md:grid-cols-3" aria-label="Materi SKD 2026">
          {MATERI.map((m) => (
            <div key={m.category} className="rounded-xl bg-white p-4 text-slate-800 shadow">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-extrabold text-blue-900">{m.category}</h2>
                <span className="text-xs text-slate-500">
                  {m.questions} soal · maks {m.maxScore}
                </span>
              </div>
              <p className="mb-2 text-sm font-semibold">{m.title}</p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-slate-600">
                {m.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-6 rounded-xl bg-white/5 p-4 text-sm ring-1 ring-white/10" aria-label="Nilai ambang batas">
          <h2 className="mb-2 font-bold">Nilai ambang batas SKD 2026</h2>
          <ul className="space-y-1 text-blue-100">
            {THRESHOLDS.map((t) => (
              <li key={t.name}>
                <b className="text-white">{t.name}:</b> {t.rule}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-10 text-xs text-blue-300">
          Bukan aplikasi resmi BKN maupun KemenPANRB. Soal disusun orisinal mengikuti model soal SKD. Informasi resmi seleksi
          CASN tersedia di sscasn.bkn.go.id.
        </p>
      </div>
    </main>
  );
}
