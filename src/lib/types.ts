// Tipe data aplikasi standalone (bentuknya mengikuti API backend online, lihat lib/local/backend.ts).

export type Category = "TWK" | "TIU" | "TKP";

/** Tingkat kesulitan paket tryout & set latihan. */
export type Level = "mudah" | "menengah" | "tinggi";

/** practice = jumlah soal per set latihan pada tingkat tersebut. */
export const LEVELS: { id: Level; name: string; hint: string; practice: number }[] = [
  { id: "mudah", name: "Mudah", hint: "Pemanasan: pola dasar & kisi-kisi", practice: 15 },
  { id: "menengah", name: "Menengah", hint: "Setara rata-rata SKD sesungguhnya", practice: 20 },
  { id: "tinggi", name: "Tinggi", hint: "HOTS: kasus panjang & banyak langkah", practice: 25 },
];

export interface User {
  id: string;
  full_name: string;
  email: string;
  target_institution: string | null;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: User;
}

export interface PackageItem {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number;
  question_count: number;
  number: number;
  level: Level;
  /** Jumlah pengerjaan yang sudah selesai. */
  attempts: number;
  exam_in_progress: boolean;
  /** Nilai pengerjaan terakhir (null = belum pernah). */
  last_score: ScoreBreakdown | null;
  last_passed: boolean | null;
  /** Nilai total tertinggi dari semua pengerjaan. */
  best_total: number | null;
}

export interface PublicOption {
  key: string;
  text: string;
  /** Gambar pilihan jawaban (soal figural); teks boleh kosong. */
  image_url?: string;
}

export interface PublicQuestion {
  number: number;
  category: Category;
  /** Keterangan soal, mis. "Model soal SKD 2024 · TWK – Empat Konsensus Kebangsaan". */
  label?: string;
  question: string;
  image_url: string | null;
  options: PublicOption[];
}

export interface ExamSession {
  package: { id: string; title: string; duration_seconds: number };
  resumed: boolean;
  started_at: string;
  deadline: string;
  server_time: string;
  remaining_seconds: number;
  seq: number;
  answers: Record<string, string>;
  questions: PublicQuestion[];
}

export interface SyncResponse {
  applied: boolean;
  seq: number;
  answered: number;
  server_time: string;
  deadline: string;
  remaining_seconds: number;
}

export interface ScoreBreakdown {
  twk: number;
  tiu: number;
  tkp: number;
  total: number;
}

export interface PassingGrade {
  twk: number;
  tiu: number;
  tkp: number;
}

export interface ResultSummary {
  id: string;
  package_id: string;
  score: ScoreBreakdown;
  is_passed: boolean;
  passing_grade: PassingGrade;
  answered: number;
  started_at: string;
  finished_at: string;
  duration_seconds: number;
}

export interface RankInfo {
  rank: number;
  total_participants: number;
}

export interface InstitutionRankInfo extends RankInfo {
  name: string;
}

export interface SubmitResponse {
  result: ResultSummary;
  leaderboard: RankInfo | null;
  institution_rank: InstitutionRankInfo | null;
}

export interface CategoryStat {
  category: Category;
  questions: number;
  answered: number;
  correct: number | null;
  score: number;
  max_score: number;
  passing_grade: number;
  passed: boolean;
}

export interface ReviewOption {
  key: string;
  text: string;
  image_url?: string;
  score: number;
}

export interface ReviewItem {
  number: number;
  category: Category;
  label?: string;
  question: string;
  image_url: string | null;
  options: ReviewOption[];
  explanation: string;
  your_answer: string | null;
  earned: number;
  is_correct: boolean | null;
}

export interface ResultView {
  result: ResultSummary;
  attempts: number;
  /** Riwayat semua pengerjaan paket ini, terbaru dulu. */
  history: AttemptHistoryItem[];
  leaderboard: RankInfo | null;
  institution_rank: InstitutionRankInfo | null;
  categories: CategoryStat[];
  review_available: boolean;
  review: ReviewItem[] | null;
  /** Ambang batas KepmenPANRB 674/2026 (umum + jalur khusus). */
  thresholds?: ThresholdStatus[];
}

export interface AttemptHistoryItem {
  id: string;
  score: ScoreBreakdown;
  is_passed: boolean;
  finished_at: string;
  duration_seconds: number;
}

export interface ThresholdStatus {
  key: "umum" | "cumlaude_diaspora" | "disabilitas_papua";
  name: string;
  criteria: string;
  passed: boolean;
}

export type LeaderboardScope = "national" | "institution";

export interface LeaderboardRow {
  rank: number;
  name: string;
  institution?: string;
  score: ScoreBreakdown;
  is_passed: boolean;
  finished_at: string;
  is_me: boolean;
}

export interface LeaderboardView {
  package_id: string;
  scope: LeaderboardScope;
  institution: string | null;
  total_participants: number;
  entries: LeaderboardRow[];
  me: LeaderboardRow | null;
}

export interface AnswerSnapshot {
  seq: number;
  answers: Record<string, string>;
}

// --- Latihan intensif per model soal -------------------------------------------

export interface PracticeSetView {
  slug: string;
  /** Slug materi kisi-kisi (sama untuk ketiga tingkat). */
  materi: string;
  level: Level;
  category: Category;
  /** Verbal | Numerik | Figural (khusus TIU). */
  group: string;
  name: string;
  title: string;
  description: string | null;
  total: number;
  free_count: number;
  /** Berubah setiap kali set/soalnya diubah — kunci cache isi set di perangkat. */
  version: number;
}

export interface PracticeList {
  /** Selalu true di versi standalone (semua soal latihan terbuka). */
  unlocked: boolean;
  sets: PracticeSetView[];
}

export interface PracticeItem {
  number: number;
  /** Soal terkunci hanya berisi nomor. */
  locked: boolean;
  label?: string;
  question?: string;
  image_url?: string | null;
  options?: ReviewOption[];
  explanation?: string;
}

export interface PracticeSetDetail {
  set: PracticeSetView;
  unlocked: boolean;
  items: PracticeItem[];
}
