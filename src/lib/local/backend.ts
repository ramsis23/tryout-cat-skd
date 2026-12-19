"use client";

// "Backend" lokal aplikasi standalone: menggantikan API Go + PostgreSQL + Redis
// dengan SQLite di perangkat. Aturan penilaian & ambang batas disalin dari
// backend/internal/services/scoring.go dan exam.go (KepmenPANRB 674/2026).
import { ApiError } from "../api";
import type {
  AnswerSnapshot,
  AttemptHistoryItem,
  AuthResponse,
  Category,
  CategoryStat,
  ExamSession,
  LeaderboardRow,
  LeaderboardScope,
  LeaderboardView,
  PackageItem,
  PassingGrade,
  PracticeList,
  PracticeSetDetail,
  PracticeSetView,
  PublicQuestion,
  RankInfo,
  InstitutionRankInfo,
  ResultSummary,
  ResultView,
  ReviewItem,
  ScoreBreakdown,
  SubmitResponse,
  SyncResponse,
  ThresholdStatus,
  User,
} from "../types";
import { bank, MATERI, type BankPracticeSet, type BankQuestion } from "./bank";
import { hashPassword, randomHex, uuid, verifyPassword } from "./crypto";
import { getDb, serialized, type SqlValue } from "./db";

// --- Aturan SKD 2026 -------------------------------------------------------------

export const PASSING_GRADE: PassingGrade = { twk: 65, tiu: 80, tkp: 166 };
const MAX_SCORE_PER_SOAL = 5;
const THRESHOLD_CUMLAUDE = { total: 311, tiu: 85 };
const THRESHOLD_DISABILITAS = { total: 286, tiu: 60 };

function scoreAnswers(questions: BankQuestion[], answers: Record<string, string>): ScoreBreakdown {
  const s = { twk: 0, tiu: 0, tkp: 0, total: 0 };
  for (const q of questions) {
    const choice = answers[String(q.number)];
    if (!choice) continue;
    const earned = q.options.find((o) => o.key === choice)?.score ?? 0;
    if (q.category === "TWK") s.twk += earned;
    else if (q.category === "TIU") s.tiu += earned;
    else s.tkp += earned;
  }
  s.total = s.twk + s.tiu + s.tkp;
  return s;
}

const isPassed = (s: ScoreBreakdown) => s.twk >= PASSING_GRADE.twk && s.tiu >= PASSING_GRADE.tiu && s.tkp >= PASSING_GRADE.tkp;

function thresholds(s: ScoreBreakdown): ThresholdStatus[] {
  return [
    {
      key: "umum",
      name: "Kebutuhan umum",
      criteria: `TWK ≥ ${PASSING_GRADE.twk}, TIU ≥ ${PASSING_GRADE.tiu}, dan TKP ≥ ${PASSING_GRADE.tkp}`,
      passed: isPassed(s),
    },
    {
      key: "cumlaude_diaspora",
      name: "Kebutuhan khusus lulusan cum laude dan diaspora",
      criteria: `Nilai kumulatif ≥ ${THRESHOLD_CUMLAUDE.total} dan TIU ≥ ${THRESHOLD_CUMLAUDE.tiu}`,
      passed: s.total >= THRESHOLD_CUMLAUDE.total && s.tiu >= THRESHOLD_CUMLAUDE.tiu,
    },
    {
      key: "disabilitas_papua",
      name: "Kebutuhan khusus penyandang disabilitas dan putra/putri Papua",
      criteria: `Nilai kumulatif ≥ ${THRESHOLD_DISABILITAS.total} dan TIU ≥ ${THRESHOLD_DISABILITAS.tiu}`,
      passed: s.total >= THRESHOLD_DISABILITAS.total && s.tiu >= THRESHOLD_DISABILITAS.tiu,
    },
  ];
}

function categoryStats(questions: BankQuestion[], answers: Record<string, string>, score: ScoreBreakdown): CategoryStat[] {
  const order: Category[] = ["TWK", "TIU", "TKP"];
  const pg: Record<Category, number> = { TWK: PASSING_GRADE.twk, TIU: PASSING_GRADE.tiu, TKP: PASSING_GRADE.tkp };
  const sc: Record<Category, number> = { TWK: score.twk, TIU: score.tiu, TKP: score.tkp };
  const stats = new Map<Category, CategoryStat>();
  for (const c of order) {
    stats.set(c, {
      category: c,
      questions: 0,
      answered: 0,
      correct: c === "TKP" ? null : 0,
      score: sc[c],
      max_score: 0,
      passing_grade: pg[c],
      passed: false,
    });
  }
  for (const q of questions) {
    const st = stats.get(q.category)!;
    st.questions++;
    const choice = answers[String(q.number)];
    const opt = choice ? q.options.find((o) => o.key === choice) : undefined;
    if (!opt) continue;
    st.answered++;
    if (st.correct !== null && opt.score === MAX_SCORE_PER_SOAL) st.correct++;
  }
  return order.map((c) => {
    const st = stats.get(c)!;
    st.max_score = st.questions * MAX_SCORE_PER_SOAL;
    st.passed = st.score >= st.passing_grade;
    return st;
  });
}

function buildReview(questions: BankQuestion[], answers: Record<string, string>): ReviewItem[] {
  return questions.map((q) => {
    const choice = answers[String(q.number)] || null;
    const earned = choice ? (q.options.find((o) => o.key === choice)?.score ?? 0) : 0;
    return {
      number: q.number,
      category: q.category,
      ...(q.label ? { label: q.label } : {}),
      question: q.question,
      image_url: q.image_url,
      options: q.options.map((o) => ({ key: o.key, text: o.text, score: o.score, ...(o.image_url ? { image_url: o.image_url } : {}) })),
      explanation: q.explanation,
      your_answer: choice,
      earned,
      is_correct: q.category === "TKP" ? null : earned === MAX_SCORE_PER_SOAL,
    };
  });
}

function publicQuestions(questions: BankQuestion[]): PublicQuestion[] {
  return questions.map((q) => ({
    number: q.number,
    category: q.category,
    ...(q.label ? { label: q.label } : {}),
    question: q.question,
    image_url: q.image_url,
    options: q.options.map((o) => ({ key: o.key, text: o.text, ...(o.image_url ? { image_url: o.image_url } : {}) })),
  }));
}

// --- Util -------------------------------------------------------------------------

const fail = (code: string, message: string, fields?: Record<string, string>, status = 400): never => {
  throw new ApiError(status, code, message, fields);
};

const iso = (ms: number) => new Date(ms).toISOString();

function parseAnswers(raw: string): Record<string, string> {
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, x] of Object.entries(v ?? {})) if (typeof x === "string" && /^[A-E]$/.test(x)) out[k] = x;
    return out;
  } catch {
    return {};
  }
}

function cleanSnapshot(answers: Record<string, string> | undefined, total: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers ?? {})) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= total && typeof v === "string" && /^[A-E]$/.test(v)) out[String(n)] = v;
  }
  return out;
}

async function q<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
  return (await getDb()).select<T>(sql, params);
}
async function exec(sql: string, params: SqlValue[] = []): Promise<void> {
  return (await getDb()).execute(sql, params);
}

// --- Akun ---------------------------------------------------------------------------

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  target_institution: string | null;
  password_hash: string;
  password_salt: string;
  password_iter: number;
  created_at: string;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  full_name: r.full_name,
  email: r.email,
  target_institution: r.target_institution,
  created_at: r.created_at,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateName(name: string): string | undefined {
  const n = [...name.trim()].length;
  if (n < 3) return "Nama lengkap minimal 3 karakter";
  if (n > 120) return "Nama lengkap maksimal 120 karakter";
}
function validateNewPassword(pw: string): string | undefined {
  if ([...pw].length < 8) return "Password minimal 8 karakter";
  if (pw.length > 128) return "Password terlalu panjang";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password harus berisi huruf dan angka";
}
function validateInstitution(inst: string): string | undefined {
  if ([...inst.trim()].length > 150) return "Instansi tujuan maksimal 150 karakter";
}

async function userByToken(token: string): Promise<UserRow> {
  const rows = await q<UserRow>(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
    [token],
  );
  if (!rows[0]) fail("UNAUTHORIZED", "Sesi Anda telah berakhir. Silakan masuk kembali.", undefined, 401);
  return rows[0];
}

async function register(body: { full_name: string; email: string; password: string; target_institution: string }) {
  const fields: Record<string, string> = {};
  const email = body.email.trim().toLowerCase();
  const e1 = validateName(body.full_name);
  if (e1) fields.full_name = e1;
  if (!EMAIL_RE.test(email) || email.length > 120) fields.email = "Format email tidak valid";
  const e2 = validateNewPassword(body.password);
  if (e2) fields.password = e2;
  const e3 = validateInstitution(body.target_institution);
  if (e3) fields.target_institution = e3;
  if (Object.keys(fields).length) fail("VALIDATION_ERROR", "Data pendaftaran belum valid.", fields, 422);

  const pw = await hashPassword(body.password);
  return serialized(async () => {
    const exists = await q<{ n: number }>(`SELECT COUNT(*) AS n FROM users WHERE email = ?`, [email]);
    if (Number(exists[0]?.n) > 0) fail("EMAIL_TAKEN", "Email sudah terdaftar di perangkat ini.", { email: "Email sudah terdaftar" }, 409);
    const row: UserRow = {
      id: uuid(),
      full_name: body.full_name.trim(),
      email,
      target_institution: body.target_institution.trim() || null,
      password_hash: pw.hash,
      password_salt: pw.salt,
      password_iter: pw.iterations,
      created_at: new Date().toISOString(),
    };
    await exec(
      `INSERT INTO users (id, full_name, email, target_institution, password_hash, password_salt, password_iter, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [row.id, row.full_name, row.email, row.target_institution, row.password_hash, row.password_salt, row.password_iter, row.created_at],
    );
    return { user: toUser(row) };
  });
}

async function login(body: { email: string; password: string }): Promise<AuthResponse> {
  const email = body.email.trim().toLowerCase();
  const rows = await q<UserRow>(`SELECT * FROM users WHERE email = ?`, [email]);
  const u = rows[0];
  const ok = u ? await verifyPassword(body.password, u.password_hash, u.password_salt, Number(u.password_iter)) : false;
  if (!u || !ok) fail("INVALID_CREDENTIALS", "Email atau password salah.", undefined, 401);
  const token = randomHex(32);
  await exec(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`, [token, u!.id, new Date().toISOString()]);
  return {
    access_token: token,
    token_type: "Bearer",
    // Sesi lokal tidak kedaluwarsa (berakhir saat keluar).
    expires_at: "9999-12-31T23:59:59.000Z",
    user: toUser(u!),
  };
}

/** Akun yang terdaftar di perangkat (untuk pilihan cepat di halaman masuk). */
async function localAccounts(): Promise<{ email: string; full_name: string }[]> {
  return q<{ email: string; full_name: string }>(`SELECT email, full_name FROM users ORDER BY full_name COLLATE NOCASE`);
}

async function me(token: string) {
  return { user: toUser(await userByToken(token)) };
}

async function updateProfile(token: string, body: { full_name: string; target_institution: string }) {
  const u = await userByToken(token);
  const fields: Record<string, string> = {};
  const e1 = validateName(body.full_name);
  if (e1) fields.full_name = e1;
  const e3 = validateInstitution(body.target_institution);
  if (e3) fields.target_institution = e3;
  if (Object.keys(fields).length) fail("VALIDATION_ERROR", "Data profil belum valid.", fields, 422);
  await exec(`UPDATE users SET full_name = ?, target_institution = ? WHERE id = ?`, [
    body.full_name.trim(),
    body.target_institution.trim() || null,
    u.id,
  ]);
  return me(token);
}

async function changePassword(token: string, body: { current_password: string; new_password: string }) {
  const u = await userByToken(token);
  if (!(await verifyPassword(body.current_password, u.password_hash, u.password_salt, Number(u.password_iter)))) {
    fail("INVALID_CREDENTIALS", "Password saat ini salah.", { current_password: "Password saat ini salah" }, 422);
  }
  const e = validateNewPassword(body.new_password);
  if (e) fail("VALIDATION_ERROR", e, { new_password: e }, 422);
  const pw = await hashPassword(body.new_password);
  await exec(`UPDATE users SET password_hash = ?, password_salt = ?, password_iter = ? WHERE id = ?`, [
    pw.hash,
    pw.salt,
    pw.iterations,
    u.id,
  ]);
  // Sesi lain akun ini ditutup; sesi saat ini tetap berlaku.
  await exec(`DELETE FROM sessions WHERE user_id = ? AND token <> ?`, [u.id, token]);
  return { message: "Password berhasil diubah." };
}

async function logout(token: string) {
  await exec(`DELETE FROM sessions WHERE token = ?`, [token]);
  return {};
}

/** Menghapus akun beserta seluruh nilai dan progres latihannya dari perangkat. */
async function deleteAccount(token: string, password: string) {
  const u = await userByToken(token);
  if (!(await verifyPassword(password, u.password_hash, u.password_salt, Number(u.password_iter)))) {
    fail("INVALID_CREDENTIALS", "Password salah.", { password: "Password salah" }, 422);
  }
  return serialized(async () => {
    for (const t of ["exam_results", "exam_sessions", "practice_answers", "sessions"]) {
      await exec(`DELETE FROM ${t} WHERE user_id = ?`, [u.id]);
    }
    await exec(`DELETE FROM users WHERE id = ?`, [u.id]);
    return {};
  });
}

// --- Ujian ------------------------------------------------------------------------

interface SessionRow {
  user_id: string;
  package_id: string;
  attempt_id: string;
  started_at: number;
  deadline: number;
  seq: number;
  answers: string;
}

interface ResultRow {
  id: string;
  user_id: string;
  package_id: string;
  twk: number;
  tiu: number;
  tkp: number;
  total: number;
  is_passed: number;
  answers: string;
  started_at: number;
  finished_at: number;
}

const rowScore = (r: ResultRow): ScoreBreakdown => ({ twk: Number(r.twk), tiu: Number(r.tiu), tkp: Number(r.tkp), total: Number(r.total) });

function summarize(r: ResultRow): ResultSummary {
  const answers = parseAnswers(r.answers);
  return {
    id: r.id,
    package_id: r.package_id,
    score: rowScore(r),
    is_passed: Number(r.is_passed) === 1,
    passing_grade: PASSING_GRADE,
    answered: Object.keys(answers).length,
    started_at: iso(Number(r.started_at)),
    finished_at: iso(Number(r.finished_at)),
    duration_seconds: Math.max(0, Math.round((Number(r.finished_at) - Number(r.started_at)) / 1000)),
  };
}

async function findPackage(id: string) {
  const list = await bank.packages();
  const info = list.find((p) => p.id === id);
  if (!info) fail("PACKAGE_NOT_FOUND", "Paket tidak ditemukan.", undefined, 404);
  return info!;
}

async function getSession(userId: string, packageId: string): Promise<SessionRow | null> {
  const rows = await q<SessionRow>(`SELECT * FROM exam_sessions WHERE user_id = ? AND package_id = ?`, [userId, packageId]);
  return rows[0] ?? null;
}

/** Menilai sesi & menyimpan hasilnya satu kali, lalu menghapus sesi aktif. */
async function finalize(sess: SessionRow, now: number): Promise<ResultRow> {
  const { questions } = await bank.package(sess.package_id);
  const answers = parseAnswers(sess.answers);
  const score = scoreAnswers(questions, answers);
  const deadline = Number(sess.deadline);
  const started = Number(sess.started_at);
  const finishedAt = Math.max(started, Math.min(now, deadline));
  const row: ResultRow = {
    id: sess.attempt_id,
    user_id: sess.user_id,
    package_id: sess.package_id,
    ...score,
    is_passed: isPassed(score) ? 1 : 0,
    answers: JSON.stringify(answers),
    started_at: started,
    finished_at: finishedAt,
  };
  await exec(
    `INSERT OR IGNORE INTO exam_results (id, user_id, package_id, twk, tiu, tkp, total, is_passed, answers, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [row.id, row.user_id, row.package_id, row.twk, row.tiu, row.tkp, row.total, row.is_passed, row.answers, row.started_at, row.finished_at],
  );
  await exec(`DELETE FROM exam_sessions WHERE user_id = ? AND attempt_id = ?`, [sess.user_id, sess.attempt_id]);
  const stored = await q<ResultRow>(`SELECT * FROM exam_results WHERE id = ?`, [row.id]);
  return stored[0] ?? row;
}

/** Sesi yang ditinggalkan sampai waktunya habis dinilai otomatis. */
async function sweepExpired(userId: string) {
  const now = Date.now();
  const expired = await q<SessionRow>(`SELECT * FROM exam_sessions WHERE user_id = ? AND deadline < ?`, [userId, now]);
  for (const s of expired) await finalize(s, now);
  return expired.map((s) => s.package_id);
}

async function packages(token: string): Promise<{ packages: PackageItem[] }> {
  const u = await userByToken(token);
  await serialized(() => sweepExpired(u.id));
  const [list, sessions, stats, lasts] = await Promise.all([
    bank.packages(),
    q<{ package_id: string }>(`SELECT package_id FROM exam_sessions WHERE user_id = ?`, [u.id]),
    q<{ package_id: string; n: number; best: number }>(
      `SELECT package_id, COUNT(*) AS n, MAX(total) AS best FROM exam_results WHERE user_id = ? GROUP BY package_id`,
      [u.id],
    ),
    q<ResultRow>(
      `SELECT r.* FROM exam_results r
       WHERE r.user_id = ? AND r.finished_at = (
         SELECT MAX(r2.finished_at) FROM exam_results r2 WHERE r2.user_id = r.user_id AND r2.package_id = r.package_id)`,
      [u.id],
    ),
  ]);
  const running = new Set(sessions.map((s) => s.package_id));
  const statBy = new Map(stats.map((s) => [s.package_id, s]));
  const lastBy = new Map(lasts.map((r) => [r.package_id, r]));
  return {
    packages: list.map((p) => {
      const st = statBy.get(p.id);
      const last = lastBy.get(p.id);
      return {
        id: p.id,
        title: p.title,
        description: p.description,
        duration_seconds: p.duration_seconds,
        question_count: p.question_count,
        number: p.number,
        level: p.level,
        attempts: Number(st?.n ?? 0),
        exam_in_progress: running.has(p.id),
        last_score: last ? rowScore(last) : null,
        last_passed: last ? Number(last.is_passed) === 1 : null,
        best_total: st ? Number(st.best) : null,
      };
    }),
  };
}

async function startExam(token: string, packageId: string): Promise<ExamSession> {
  const u = await userByToken(token);
  const info = await findPackage(packageId);
  const { questions } = await bank.package(packageId);
  return serialized(async () => {
    const now = Date.now();
    let sess = await getSession(u.id, packageId);
    let resumed = true;
    if (sess && now > Number(sess.deadline)) {
      await finalize(sess, now);
      fail("EXAM_AUTO_SUBMITTED", "Sesi sebelumnya sudah habis waktu dan dinilai otomatis.", undefined, 409);
    }
    if (!sess) {
      resumed = false;
      sess = {
        user_id: u.id,
        package_id: packageId,
        attempt_id: uuid(),
        started_at: now,
        deadline: now + info.duration_seconds * 1000,
        seq: 0,
        answers: "{}",
      };
      await exec(
        `INSERT INTO exam_sessions (user_id, package_id, attempt_id, started_at, deadline, seq, answers) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sess.user_id, sess.package_id, sess.attempt_id, sess.started_at, sess.deadline, sess.seq, sess.answers],
      );
    }
    const deadline = Number(sess.deadline);
    return {
      package: { id: info.id, title: info.title, duration_seconds: info.duration_seconds },
      resumed,
      started_at: iso(Number(sess.started_at)),
      deadline: iso(deadline),
      server_time: iso(now),
      remaining_seconds: Math.max(0, Math.floor((deadline - now) / 1000)),
      seq: Number(sess.seq),
      answers: parseAnswers(sess.answers),
      questions: publicQuestions(questions),
    };
  });
}

async function syncExam(token: string, packageId: string, body: AnswerSnapshot): Promise<SyncResponse> {
  const u = await userByToken(token);
  const info = await findPackage(packageId);
  return serialized(async () => {
    const now = Date.now();
    const sess = await getSession(u.id, packageId);
    if (!sess) fail("EXAM_NOT_STARTED", "Tidak ada sesi ujian aktif.", undefined, 409);
    const deadline = Number(sess!.deadline);
    if (now > deadline) fail("EXAM_TIME_OVER", "Waktu ujian habis.", undefined, 409);
    let applied = false;
    let seq = Number(sess!.seq);
    let answers = parseAnswers(sess!.answers);
    if (Number.isSafeInteger(body.seq) && body.seq > seq) {
      answers = cleanSnapshot(body.answers, info.question_count);
      seq = body.seq;
      applied = true;
      await exec(`UPDATE exam_sessions SET seq = ?, answers = ? WHERE user_id = ? AND package_id = ? AND attempt_id = ?`, [
        seq,
        JSON.stringify(answers),
        u.id,
        packageId,
        sess!.attempt_id,
      ]);
    }
    return {
      applied,
      seq,
      answered: Object.keys(answers).length,
      server_time: iso(now),
      deadline: iso(deadline),
      remaining_seconds: Math.max(0, Math.floor((deadline - now) / 1000)),
    };
  });
}

async function submitExam(token: string, packageId: string, body?: AnswerSnapshot): Promise<SubmitResponse> {
  const u = await userByToken(token);
  const info = await findPackage(packageId);
  const res = await serialized(async () => {
    const now = Date.now();
    const sess = await getSession(u.id, packageId);
    if (!sess) fail("EXAM_NOT_STARTED", "Tidak ada sesi ujian aktif.", undefined, 409);
    // Snapshot terakhir dipakai bila lebih baru (deadline dicek: jawaban setelah waktu habis tidak diterima).
    if (body && Number.isSafeInteger(body.seq) && body.seq > Number(sess!.seq) && now <= Number(sess!.deadline) + 5_000) {
      sess!.answers = JSON.stringify(cleanSnapshot(body.answers, info.question_count));
      sess!.seq = body.seq;
    }
    return finalize(sess!, now);
  });
  const rank = await rankInfo(packageId, u);
  return { result: summarize(res), leaderboard: rank.national, institution_rank: rank.institution };
}

async function result(token: string, packageId: string): Promise<ResultView> {
  const u = await userByToken(token);
  await findPackage(packageId);
  await serialized(() => sweepExpired(u.id));
  const rows = await q<ResultRow>(
    `SELECT * FROM exam_results WHERE user_id = ? AND package_id = ? ORDER BY finished_at DESC`,
    [u.id, packageId],
  );
  if (!rows[0]) fail("RESULT_NOT_FOUND", "Anda belum pernah menyelesaikan paket ini.", undefined, 404);
  const latest = rows[0];
  const inProgress = (await getSession(u.id, packageId)) !== null;
  const { questions } = await bank.package(packageId);
  const answers = parseAnswers(latest.answers);
  const score = rowScore(latest);
  const rank = await rankInfo(packageId, u);
  const history: AttemptHistoryItem[] = rows.map((r) => {
    const s = summarize(r);
    return { id: r.id, score: s.score, is_passed: s.is_passed, finished_at: s.finished_at, duration_seconds: s.duration_seconds };
  });
  return {
    result: summarize(latest),
    attempts: rows.length,
    history,
    leaderboard: rank.national,
    institution_rank: rank.institution,
    categories: categoryStats(questions, answers, score),
    thresholds: thresholds(score),
    // Pembahasan disembunyikan selama paket ini sedang dikerjakan ulang.
    review_available: !inProgress,
    review: inProgress ? null : buildReview(questions, answers),
  };
}

// --- Peringkat (sesama akun di perangkat ini) ---------------------------------------

interface BoardRow extends ResultRow {
  full_name: string;
  target_institution: string | null;
}

/** Peringkat memakai pengerjaan PERTAMA tiap akun (sama seperti versi online). */
async function boardRows(packageId: string, institution?: string | null): Promise<BoardRow[]> {
  const params: SqlValue[] = [packageId];
  let instFilter = "";
  if (institution) {
    instFilter = "AND u.target_institution = ? COLLATE NOCASE";
    params.push(institution);
  }
  const rows = await q<BoardRow>(
    `SELECT r.*, u.full_name, u.target_institution FROM exam_results r
     JOIN users u ON u.id = r.user_id
     WHERE r.package_id = ? ${instFilter}
       AND r.finished_at = (SELECT MIN(r2.finished_at) FROM exam_results r2 WHERE r2.user_id = r.user_id AND r2.package_id = r.package_id)`,
    params,
  );
  // Urutan: total, TKP, TIU, TWK (tertinggi dulu), lalu waktu selesai lebih awal.
  rows.sort(
    (a, b) =>
      Number(b.total) - Number(a.total) ||
      Number(b.tkp) - Number(a.tkp) ||
      Number(b.tiu) - Number(a.tiu) ||
      Number(b.twk) - Number(a.twk) ||
      Number(a.finished_at) - Number(b.finished_at),
  );
  return rows;
}

async function rankInfo(packageId: string, u: UserRow): Promise<{ national: RankInfo | null; institution: InstitutionRankInfo | null }> {
  const all = await boardRows(packageId);
  const i = all.findIndex((r) => r.user_id === u.id);
  const national = i >= 0 ? { rank: i + 1, total_participants: all.length } : null;
  let institution: InstitutionRankInfo | null = null;
  if (u.target_institution) {
    const inst = await boardRows(packageId, u.target_institution);
    const j = inst.findIndex((r) => r.user_id === u.id);
    if (j >= 0) institution = { rank: j + 1, total_participants: inst.length, name: u.target_institution };
  }
  return { national, institution };
}

async function leaderboard(token: string, packageId: string, scope: LeaderboardScope, limit = 50): Promise<LeaderboardView> {
  const u = await userByToken(token);
  await findPackage(packageId);
  const institution = scope === "institution" ? u.target_institution : null;
  const rows = scope === "institution" && !institution ? [] : await boardRows(packageId, institution);
  const toRow = (r: BoardRow, i: number): LeaderboardRow => ({
    rank: i + 1,
    name: r.full_name,
    ...(r.target_institution ? { institution: r.target_institution } : {}),
    score: rowScore(r),
    is_passed: Number(r.is_passed) === 1,
    finished_at: iso(Number(r.finished_at)),
    is_me: r.user_id === u.id,
  });
  const entries = rows.slice(0, limit).map(toRow);
  const mi = rows.findIndex((r) => r.user_id === u.id);
  return {
    package_id: packageId,
    scope,
    institution,
    total_participants: rows.length,
    entries,
    me: mi >= 0 ? toRow(rows[mi], mi) : null,
  };
}

// --- Latihan intensif -----------------------------------------------------------------

function practiceView(s: BankPracticeSet): PracticeSetView {
  const m = MATERI[s.materi];
  return {
    slug: s.slug,
    materi: s.materi,
    level: s.level,
    category: s.category,
    group: m?.group ?? "",
    name: m?.name ?? s.title,
    title: s.title,
    description: s.description,
    total: s.total,
    free_count: s.total,
    version: 1,
  };
}

async function practiceList(token: string): Promise<PracticeList> {
  await userByToken(token);
  const sets = await bank.practiceSets();
  return { unlocked: true, sets: sets.map(practiceView) };
}

async function practiceSet(token: string, slug: string): Promise<PracticeSetDetail> {
  await userByToken(token);
  const sets = await bank.practiceSets();
  if (!sets.some((s) => s.slug === slug)) fail("NOT_FOUND", "Set latihan tidak ditemukan.", undefined, 404);
  const d = await bank.practiceSet(slug);
  return {
    set: practiceView(d.set),
    unlocked: true,
    items: d.questions.map((qq) => ({
      number: qq.number,
      locked: false,
      ...(qq.label ? { label: qq.label } : {}),
      question: qq.question,
      image_url: qq.image_url,
      options: qq.options.map((o) => ({ key: o.key, text: o.text, score: o.score, ...(o.image_url ? { image_url: o.image_url } : {}) })),
      explanation: qq.explanation,
    })),
  };
}

async function practiceAnswers(userId: string, slug: string): Promise<Record<number, string>> {
  const rows = await q<{ number: number; answer: string }>(
    `SELECT number, answer FROM practice_answers WHERE user_id = ? AND slug = ?`,
    [userId, slug],
  );
  const out: Record<number, string> = {};
  for (const r of rows) out[Number(r.number)] = r.answer;
  return out;
}

async function savePracticeAnswer(userId: string, slug: string, number: number, answer: string | null) {
  if (answer === null) {
    await exec(`DELETE FROM practice_answers WHERE user_id = ? AND slug = ? AND number = ?`, [userId, slug, number]);
  } else {
    await exec(
      `INSERT INTO practice_answers (user_id, slug, number, answer) VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id, slug, number) DO UPDATE SET answer = excluded.answer`,
      [userId, slug, number, answer],
    );
  }
}

async function resetPractice(userId: string, slug: string) {
  await exec(`DELETE FROM practice_answers WHERE user_id = ? AND slug = ?`, [userId, slug]);
}

async function practiceProgress(userId: string): Promise<Record<string, number>> {
  const rows = await q<{ slug: string; n: number }>(
    `SELECT slug, COUNT(*) AS n FROM practice_answers WHERE user_id = ? GROUP BY slug`,
    [userId],
  );
  return Object.fromEntries(rows.map((r) => [r.slug, Number(r.n)]));
}

export const local = {
  register,
  login,
  localAccounts,
  me,
  updateProfile,
  changePassword,
  logout,
  deleteAccount,
  packages,
  startExam,
  syncExam,
  submitExam,
  result,
  leaderboard,
  practiceList,
  practiceSet,
  practiceAnswers,
  savePracticeAnswer,
  resetPractice,
  practiceProgress,
};
