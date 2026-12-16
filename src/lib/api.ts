// "Klien API" aplikasi standalone. Bentuk pemanggilannya sama dengan versi
// online (api.startExam(token, id), dst.) tetapi seluruh pekerjaan dilakukan
// di perangkat oleh lib/local/backend.ts di atas SQLite — tanpa server/internet.
import type {
  AnswerSnapshot,
  AuthResponse,
  ExamSession,
  LeaderboardScope,
  LeaderboardView,
  PackageItem,
  PracticeList,
  PracticeSetDetail,
  ResultView,
  SubmitResponse,
  SyncResponse,
  User,
} from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>,
    public readonly requestId?: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Selalu false: tidak ada jaringan di versi standalone. */
  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isRetryable(): boolean {
    return this.isNetwork || this.status >= 500;
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return `Terjadi kesalahan: ${err.message}`;
  return "Terjadi kesalahan yang tidak terduga. Silakan coba lagi.";
}

// Dipanggil saat sesi lokal tidak dikenali (401) — diisi oleh auth store.
let unauthorizedHandler: ((code: string) => void) | null = null;
export function setUnauthorizedHandler(fn: (code: string) => void) {
  unauthorizedHandler = fn;
}

type LocalBackend = typeof import("./local/backend").local;
let backend: Promise<LocalBackend> | null = null;
const getBackend = () => (backend ??= import("./local/backend").then((m) => m.local));

/** Menjalankan operasi lokal; error non-ApiError dibungkus agar UI tetap konsisten. */
async function call<T>(fn: (b: LocalBackend) => Promise<T>, opts: { authed?: boolean } = {}): Promise<T> {
  try {
    return await fn(await getBackend());
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401 && opts.authed) unauthorizedHandler?.(err.code);
      throw err;
    }
    console.error(err);
    throw new ApiError(500, "INTERNAL_ERROR", errorMessage(err));
  }
}

export const api = {
  register: (body: { full_name: string; email: string; password: string; target_institution: string }) =>
    call<{ user: User }>((b) => b.register(body)),

  login: (body: { email: string; password: string }) => call<AuthResponse>((b) => b.login(body)),

  localAccounts: () => call((b) => b.localAccounts()),

  me: (token: string) => call<{ user: User }>((b) => b.me(token), { authed: true }),

  updateProfile: (token: string, body: { full_name: string; target_institution: string }) =>
    call<{ user: User }>((b) => b.updateProfile(token, body), { authed: true }),

  changePassword: (token: string, body: { current_password: string; new_password: string }) =>
    call<{ message: string }>((b) => b.changePassword(token, body), { authed: true }),

  logout: (token: string) => call<unknown>((b) => b.logout(token)),

  deleteAccount: (token: string, password: string) => call<unknown>((b) => b.deleteAccount(token, password), { authed: true }),

  packages: (token: string) => call<{ packages: PackageItem[] }>((b) => b.packages(token), { authed: true }),

  startExam: (token: string, id: string) => call<ExamSession>((b) => b.startExam(token, id), { authed: true }),

  syncExam: (token: string, id: string, body: AnswerSnapshot) =>
    call<SyncResponse>((b) => b.syncExam(token, id, body), { authed: true }),

  submitExam: (token: string, id: string, body?: AnswerSnapshot) =>
    call<SubmitResponse>((b) => b.submitExam(token, id, body), { authed: true }),

  result: (token: string, id: string) => call<ResultView>((b) => b.result(token, id), { authed: true }),

  leaderboard: (token: string, id: string, scope: LeaderboardScope, limit = 50) =>
    call<LeaderboardView>((b) => b.leaderboard(token, id, scope, limit), { authed: true }),

  practiceList: (token: string) => call<PracticeList>((b) => b.practiceList(token), { authed: true }),

  practiceSet: (token: string, slug: string) => call<PracticeSetDetail>((b) => b.practiceSet(token, slug), { authed: true }),
};
