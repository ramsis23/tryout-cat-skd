// Penyimpanan jawaban ujian di LocalStorage (offline-resilient). Setiap klik
// jawaban langsung ditulis ke sini SEBELUM dikirim ke server, sehingga jawaban
// tidak hilang walau koneksi putus, tab tertutup, atau browser crash.
import type { PublicQuestion } from "./types";

const EXAM_PREFIX = "catskd.exam.v1";
const QUESTIONS_PREFIX = "catskd.questions.v1";

export interface LocalExamState {
  /** started_at dari server — penanda percobaan (attempt) yang sama. */
  startedAt: string;
  deadline: string;
  answers: Record<string, string>;
  /** seq lokal terbaru (naik setiap jawaban berubah). */
  seq: number;
  /** seq terakhir yang sudah diterima server. */
  syncedSeq: number;
  /** Selisih jam server − jam perangkat (ms), dari respons terakhir. */
  offsetMs: number;
  current: number;
  savedAt: number;
}

export interface CachedQuestions {
  startedAt: string;
  deadline: string;
  title: string;
  questions: PublicQuestion[];
}

const examKey = (userId: string, packageId: string) => `${EXAM_PREFIX}.${userId}.${packageId}`;
const questionsKey = (userId: string, packageId: string) => `${QUESTIONS_PREFIX}.${userId}.${packageId}`;

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // kuota penuh / mode privat
  }
}

function remove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* abaikan */
  }
}

export function loadLocalExam(userId: string, packageId: string): LocalExamState | null {
  const s = read<LocalExamState>(examKey(userId, packageId));
  if (
    !s ||
    typeof s.startedAt !== "string" ||
    typeof s.deadline !== "string" ||
    typeof s.seq !== "number" ||
    typeof s.syncedSeq !== "number" ||
    !s.answers ||
    typeof s.answers !== "object"
  ) {
    return null;
  }
  return { ...s, offsetMs: Number.isFinite(s.offsetMs) ? s.offsetMs : 0, current: s.current || 1 };
}

export function saveLocalExam(userId: string, packageId: string, s: LocalExamState): boolean {
  return write(examKey(userId, packageId), s);
}

export function loadCachedQuestions(userId: string, packageId: string): CachedQuestions | null {
  const c = read<CachedQuestions>(questionsKey(userId, packageId));
  return c && Array.isArray(c.questions) && c.questions.length > 0 ? c : null;
}

export function saveCachedQuestions(userId: string, packageId: string, c: CachedQuestions) {
  write(questionsKey(userId, packageId), c);
}

/** Dipanggil setelah submit berhasil: hapus jawaban & soal dari perangkat. */
export function clearExamStorage(userId: string, packageId: string) {
  remove(examKey(userId, packageId));
  remove(questionsKey(userId, packageId));
}

/** seq monoton berbasis waktu: tetap naik walau halaman dimuat ulang. */
export function nextSeq(prev: number): number {
  return Math.max(Date.now(), prev + 1);
}
