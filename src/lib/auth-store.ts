"use client";

// Status login disimpan di localStorage dan dibaca lewat useSyncExternalStore,
// sehingga hasil prerender (static export) selalu "loading" dan tidak terjadi
// hydration mismatch. Perubahan di tab lain ikut tersinkron via event storage.
import { useSyncExternalStore } from "react";
import { api, setUnauthorizedHandler } from "./api";
import type { AuthResponse, User } from "./types";

const STORAGE_KEY = "catskd.auth.v1";

export type LogoutReason = "replaced" | "expired" | "logout";

export type AuthState =
  | { status: "loading" }
  | { status: "anonymous"; reason?: LogoutReason }
  | { status: "authenticated"; token: string; expiresAt: string; user: User };

interface Stored {
  token: string;
  expiresAt: string;
  user: User;
}

const LOADING: AuthState = { status: "loading" };
let state: AuthState = LOADING;
let initialized = false;
const listeners = new Set<() => void>();

function readStorage(): AuthState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { status: "anonymous" };
    const s = JSON.parse(raw) as Stored;
    if (!s?.token || !s.user?.id || Date.parse(s.expiresAt) <= Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return { status: "anonymous", reason: s?.token ? "expired" : undefined };
    }
    return { status: "authenticated", token: s.token, expiresAt: s.expiresAt, user: s.user };
  } catch {
    return { status: "anonymous" };
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function setState(next: AuthState) {
  state = next;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = readStorage();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): AuthState {
  if (!initialized) {
    initialized = true;
    state = readStorage();
  }
  return state;
}

const getServerSnapshot = () => LOADING;

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function getAuthToken(): string | null {
  const s = getSnapshot();
  return s.status === "authenticated" ? s.token : null;
}

function persist(auth: AuthResponse) {
  const stored: Stored = { token: auth.access_token, expiresAt: auth.expires_at, user: auth.user };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // localStorage penuh/diblokir: sesi tetap berlaku sampai tab ditutup.
  }
  setState({ status: "authenticated", ...stored });
}

export function signedOut(reason: LogoutReason) {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* abaikan */
  }
  setState({ status: "anonymous", reason });
}

export async function login(email: string, password: string) {
  const res = await api.login({ email, password });
  persist(res);
  return res.user;
}

export async function logout() {
  const token = getAuthToken();
  signedOut("logout");
  if (token) {
    try {
      await api.logout(token);
    } catch {
      // Token lokal sudah dihapus; kegagalan jaringan tidak perlu ditampilkan.
    }
  }
}

/** Menyegarkan profil dari server (dan mendeteksi sesi yang sudah dicabut). */
export async function refreshUser() {
  const s = getSnapshot();
  if (s.status !== "authenticated") return;
  const { user } = await api.me(s.token);
  setUser(user, s.token);
}

/** Mengganti data profil tersimpan (mis. setelah ubah profil) bila sesi masih sama. */
export function setUser(user: User, token: string) {
  const cur = getSnapshot();
  if (cur.status !== "authenticated" || cur.token !== token) return;
  const stored: Stored = { token: cur.token, expiresAt: cur.expiresAt, user };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    /* abaikan */
  }
  setState({ status: "authenticated", ...stored });
}

// Sesi lokal tidak dikenali lagi (mis. akun dihapus) → keluar.
setUnauthorizedHandler((code) => {
  if (getSnapshot().status !== "authenticated") return;
  signedOut(code === "SESSION_REPLACED" ? "replaced" : "expired");
});
