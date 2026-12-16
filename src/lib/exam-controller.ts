// Controller ujian yang berjalan di luar siklus render React. Ia memegang state
// jawaban, menyimpannya ke LocalStorage pada setiap klik lalu ke database
// SQLite lokal (segera setelah klik + cadangan berkala), lalu melakukan submit
// dengan retry otomatis. React membacanya lewat
// useSyncExternalStore (subscribe/getSnapshot).
import { ApiError, api, errorMessage } from "./api";
import { SYNC_INTERVAL_MS } from "./config";
import { clearExamStorage, nextSeq, saveLocalExam, type LocalExamState } from "./exam-storage";

export type SyncStatus = "synced" | "pending" | "syncing" | "offline" | "error";
export type FinishReason = "manual" | "timeout";

export interface FinishState {
  reason: FinishReason;
  status: "sending" | "retrying" | "failed";
  message?: string;
}

export interface ExamSnapshot {
  answers: Readonly<Record<string, string>>;
  current: number;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  finishing: FinishState | null;
  /** submitted = submit berhasil; ended = sesi sudah ditutup di server. */
  done: "submitted" | "ended" | null;
  storageOk: boolean;
}

export interface ExamController {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ExamSnapshot;
  /** Memasang interval & event listener; mengembalikan fungsi pembersih. */
  start: () => () => void;
  answer: (n: number, key: string) => void;
  goTo: (n: number) => void;
  sync: () => Promise<void>;
  finish: (reason: FinishReason) => Promise<void>;
  retryFinish: () => void;
  remainingMs: () => number;
}

export function createExamController(opts: {
  userId: string;
  packageId: string;
  token: string;
  total: number;
  local: LocalExamState;
  offline: boolean;
}): ExamController {
  const { userId, packageId, token, total } = opts;
  let state: LocalExamState = opts.local;
  let snap: ExamSnapshot = {
    answers: state.answers,
    current: state.current,
    syncStatus: opts.offline ? "offline" : state.seq > state.syncedSeq ? "pending" : "synced",
    lastSyncedAt: null,
    finishing: null,
    done: null,
    storageOk: true,
  };
  const listeners = new Set<() => void>();
  let syncing: Promise<void> | null = null;
  let ended = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let submitAttempts = 0;

  const emit = (patch: Partial<ExamSnapshot>) => {
    snap = { ...snap, ...patch };
    listeners.forEach((l) => l());
  };

  const persist = (patch: Partial<LocalExamState>) => {
    state = { ...state, ...patch, savedAt: Date.now() };
    const ok = saveLocalExam(userId, packageId, state);
    if (ok !== snap.storageOk) emit({ storageOk: ok });
  };

  const hasUnsynced = () => state.seq > state.syncedSeq;

  function answer(n: number, key: string) {
    if (ended || n < 1 || n > total || state.answers[n] === key) return;
    const answers = { ...state.answers, [n]: key };
    persist({ answers, seq: nextSeq(state.seq) });
    const keep = snap.syncStatus === "syncing" || snap.syncStatus === "offline";
    emit({ answers, syncStatus: keep ? snap.syncStatus : "pending" });
    // Lokal: tulis ke SQLite langsung; bila penyimpanan sebelumnya masih berjalan, susul setelahnya.
    if (syncing) void syncing.then(() => sync());
    else void sync();
  }

  function goTo(n: number) {
    if (n < 1 || n > total || n === state.current) return;
    persist({ current: n });
    emit({ current: n });
  }

  function sync(): Promise<void> {
    if (ended) return Promise.resolve();
    if (syncing) return syncing;
    if (!hasUnsynced()) return Promise.resolve();
    const sentSeq = state.seq;
    const answers = state.answers;
    emit({ syncStatus: "syncing" });
    syncing = (async () => {
      const t0 = Date.now();
      try {
        const res = await api.syncExam(token, packageId, { seq: sentSeq, answers });
        const t1 = Date.now();
        persist({
          syncedSeq: Math.max(state.syncedSeq, sentSeq),
          deadline: res.deadline,
          offsetMs: Date.parse(res.server_time) - (t0 + t1) / 2,
        });
        if (!ended) emit({ syncStatus: hasUnsynced() ? "pending" : "synced", lastSyncedAt: t1 });
      } catch (err) {
        if (ended) return;
        if (err instanceof ApiError) {
          if (err.code === "EXAM_TIME_OVER") {
            void finish("timeout");
            return;
          }
          if (err.code === "EXAM_NOT_STARTED") return endExternally(true);
          if (err.code === "EXAM_SUBMITTING") return endExternally(false);
          emit({ syncStatus: err.isNetwork ? "offline" : "error" });
          return;
        }
        emit({ syncStatus: "error" });
      } finally {
        syncing = null;
      }
    })();
    return syncing;
  }

  /** Sesi sudah ditutup di server (mis. dinilai otomatis oleh sweeper). */
  function endExternally(clearLocal: boolean) {
    ended = true;
    if (clearLocal) clearExamStorage(userId, packageId);
    emit({ done: "ended" });
  }

  async function sendSubmit(reason: FinishReason): Promise<void> {
    clearTimeout(retryTimer);
    if (syncing) await syncing.catch(() => undefined); // jangan balapan dengan sync yang sedang jalan
    emit({ finishing: { reason, status: "sending" } });
    // Snapshot terakhir ikut dikirim (diterapkan server bila masih dalam masa tenggang).
    const body = state.seq >= 1 ? { seq: state.seq, answers: state.answers } : undefined;
    try {
      await api.submitExam(token, packageId, body);
      clearExamStorage(userId, packageId);
      emit({ done: "submitted" });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "EXAM_NOT_STARTED") {
          // Sudah dinilai (oleh tab lain / sweeper saat waktu habis).
          clearExamStorage(userId, packageId);
          emit({ done: "ended" });
          return;
        }
        if (err.status === 401) {
          emit({ finishing: { reason, status: "failed", message: err.message } });
          return; // auth store mengarahkan ke login; jawaban tetap aman di perangkat
        }
        if (err.code === "EXAM_SUBMITTING" || err.isRetryable) {
          submitAttempts++;
          const delay = Math.min(15_000, 2_000 * 2 ** Math.min(submitAttempts - 1, 3));
          emit({
            finishing: {
              reason,
              status: "retrying",
              message:
                err.code === "EXAM_SUBMITTING"
                  ? "Server sedang memproses ujian Anda."
                  : `${err.message} Mencoba lagi dalam ${Math.round(delay / 1000)} detik...`,
            },
          });
          retryTimer = setTimeout(() => void sendSubmit(reason), delay);
          return;
        }
      }
      emit({ finishing: { reason, status: "failed", message: errorMessage(err) } });
    }
  }

  async function finish(reason: FinishReason): Promise<void> {
    if (ended) return;
    ended = true;
    submitAttempts = 0;
    await sendSubmit(reason);
  }

  function retryFinish() {
    if (snap.finishing && !snap.done) void sendSubmit(snap.finishing.reason);
  }

  function start() {
    const interval = setInterval(() => void sync(), SYNC_INTERVAL_MS);
    const onOnline = () => {
      if (ended) return;
      if (hasUnsynced()) void sync();
      else emit({ syncStatus: "synced" });
    };
    const onOffline = () => {
      if (!ended && snap.syncStatus !== "syncing") emit({ syncStatus: "offline" });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void sync();
    };
    const onPageHide = () => void sync();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // Peringatan hanya bila ada jawaban yang belum terkirim / submit belum selesai.
      if ((!ended && hasUnsynced()) || (snap.finishing && !snap.done)) {
        void sync();
        e.preventDefault();
      }
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    void sync(); // kirim jawaban lokal yang belum tersinkron (mis. setelah reload)
    return () => {
      clearInterval(interval);
      clearTimeout(retryTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }

  return {
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSnapshot: () => snap,
    start,
    answer,
    goTo,
    sync,
    finish,
    retryFinish,
    remainingMs: () => Date.parse(state.deadline) - (Date.now() + state.offsetMs),
  };
}
