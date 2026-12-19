// Bank soal yang dibundel ke aplikasi (public/bank, dibuat scripts/build-bank.mjs).
import type { Category, Level } from "../types";
import { BANK_VERSION } from "./bank-version";

export interface BankOption {
  key: string;
  text: string;
  score: number;
  image_url?: string;
}

export interface BankQuestion {
  number: number;
  category: Category;
  label?: string;
  question: string;
  image_url: string | null;
  options: BankOption[];
  explanation: string;
}

export interface BankPackage {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number;
  question_count: number;
  sort_order: number;
  /** Nomor paket 1–11 (tiga tingkat per nomor). */
  number: number;
  level: Level;
}

export interface BankPracticeSet {
  /** <materi>-<tingkat>, mis. "tkp-tik-tinggi". */
  slug: string;
  materi: string;
  level: Level;
  category: Category;
  title: string;
  description: string | null;
  total: number;
  sort_order: number;
}

/** Kelompok & nama materi latihan (kisi-kisi KepmenPANRB 674/2026). */
export const MATERI: Record<string, { group: string; name: string }> = {
  "twk-nasionalisme": { group: "", name: "Nasionalisme" },
  "twk-integritas": { group: "", name: "Integritas" },
  "twk-bela-negara": { group: "", name: "Bela Negara" },
  "twk-empat-konsensus": { group: "", name: "Empat Konsensus Kebangsaan" },
  "twk-bahasa-indonesia": { group: "", name: "Bahasa Indonesia" },
  "tiu-silogisme": { group: "Verbal", name: "Silogisme" },
  "tiu-penalaran-induktif": { group: "Verbal", name: "Penalaran Induktif" },
  "tiu-analitis": { group: "Verbal", name: "Analitis" },
  "tiu-berhitung": { group: "Numerik", name: "Berhitung" },
  "tiu-deret-angka": { group: "Numerik", name: "Deret Angka" },
  "tiu-perbandingan-kuantitatif": { group: "Numerik", name: "Perbandingan Kuantitatif" },
  "tiu-soal-cerita": { group: "Numerik", name: "Soal Cerita" },
  "tiu-figural-serial": { group: "Figural", name: "Serial" },
  "tiu-figural-analogi": { group: "Figural", name: "Analogi" },
  "tiu-figural-matriks": { group: "Figural", name: "Penalaran Matriks" },
  "tkp-pelayanan-publik": { group: "", name: "Pelayanan Publik" },
  "tkp-jejaring-kerja": { group: "", name: "Jejaring Kerja" },
  "tkp-sosial-budaya": { group: "", name: "Sosial Budaya" },
  "tkp-tik": { group: "", name: "Adaptasi Teknologi Informasi dan Komunikasi" },
  "tkp-profesionalisme": { group: "", name: "Profesionalisme" },
  "tkp-anti-radikalisme": { group: "", name: "Anti-Radikalisme" },
};

const cache = new Map<string, Promise<unknown>>();

// ?v=<hash isi bank>: path berkas sama di setiap versi, jadi tanpa ini WebView bisa
// menyajikan bank lama dari cache setelah aplikasi diperbarui.

function load<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`${path}?v=${BANK_VERSION}`, { cache: "force-cache" }).then((r) => {
      if (!r.ok) throw new Error(`Bank soal ${path} tidak ditemukan (HTTP ${r.status}).`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

export const bank = {
  packages: () => load<{ packages: BankPackage[] }>("/bank/index.json").then((d) => d.packages),
  package: (id: string) => load<{ package: BankPackage; questions: BankQuestion[] }>(`/bank/paket/${id}.json`),
  practiceSets: () => load<{ sets: BankPracticeSet[] }>("/bank/latihan/index.json").then((d) => d.sets),
  practiceSet: (slug: string) => load<{ set: BankPracticeSet; questions: BankQuestion[] }>(`/bank/latihan/${slug}.json`),
};
