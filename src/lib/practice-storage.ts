// Latihan Intensif versi standalone: isi set dari bank soal yang dibundel dan
// progres (jawaban per nomor) disimpan di SQLite lokal per akun.
import { api } from "./api";
import type { PracticeList, PracticeSetDetail } from "./types";

export type PracticeAnswers = Record<number, string>;

const KEY_RE = /^[A-E]$/;
const local = () => import("./local/backend").then((m) => m.local);

export const getPracticeList = (token: string): Promise<PracticeList> => api.practiceList(token);

export const getPracticeSet = (token: string, slug: string): Promise<PracticeSetDetail> => api.practiceSet(token, slug);

export async function loadPracticeAnswers(userId: string, slug: string): Promise<PracticeAnswers> {
  try {
    const raw = await (await local()).practiceAnswers(userId, slug);
    const out: PracticeAnswers = {};
    for (const [k, v] of Object.entries(raw)) if (KEY_RE.test(v)) out[Number(k)] = v;
    return out;
  } catch {
    return {};
  }
}

/**
 * Menyimpan perubahan progres: hanya nomor yang berubah antara prev dan next
 * yang ditulis ke database.
 */
export async function savePracticeAnswers(userId: string, slug: string, prev: PracticeAnswers, next: PracticeAnswers) {
  const b = await local();
  try {
    if (Object.keys(next).length === 0) {
      await b.resetPractice(userId, slug);
      return;
    }
    const nums = new Set([...Object.keys(prev), ...Object.keys(next)].map(Number));
    for (const n of nums) {
      if (prev[n] !== next[n]) await b.savePracticeAnswer(userId, slug, n, next[n] ?? null);
    }
  } catch (err) {
    console.error("Gagal menyimpan progres latihan", err);
  }
}

/** Jumlah soal yang sudah dijawab per set (untuk kartu daftar latihan). */
export async function practiceProgress(userId: string): Promise<Record<string, number>> {
  try {
    return await (await local()).practiceProgress(userId);
  } catch {
    return {};
  }
}
