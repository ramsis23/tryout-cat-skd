"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Alert, Button, Field, FullPageSpinner, inputClass } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { login, useAuth } from "@/lib/auth-store";
import { useQueryParam } from "@/lib/route-id";

const reasonMessages: Record<string, string> = {
  expired: "Sesi Anda telah berakhir. Silakan masuk kembali.",
};

/** Hanya izinkan redirect ke path internal (cegah open redirect). */
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/dashboard/";
}

export default function LoginPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const auth = useAuth();
  const reason = useQueryParam("reason");
  const next = useQueryParam("next");
  const registered = useQueryParam("registered") === "1";

  const [accounts, setAccounts] = useState<{ email: string; full_name: string }[] | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const go = useCallback(() => {
    // next bisa berisi query (?id=...), jadi pakai navigasi penuh agar parameternya terbaca.
    const dest = safeNext(next);
    if (dest.includes("?")) window.location.replace(dest);
    else router.replace(dest);
  }, [next, router]);

  useEffect(() => {
    if (auth.status === "authenticated" && !loading) go();
  }, [auth.status, loading, go]);

  useEffect(() => {
    let cancelled = false;
    api
      .localAccounts()
      .then((list) => {
        if (cancelled) return;
        setAccounts(list);
        if (list.length === 1) setEmail(list[0].email);
      })
      .catch(() => !cancelled && setAccounts([]));
    return () => {
      cancelled = true;
    };
  }, []);

  function pick(addr: string) {
    setEmail(addr);
    setError(null);
    passwordRef.current?.focus();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      go();
    } catch (err) {
      setLoading(false);
      setError(err instanceof ApiError && err.code === "INVALID_CREDENTIALS" ? "Email atau password salah." : errorMessage(err));
    }
  }

  return (
    <AuthCard title="Masuk" subtitle="Akun lokal di perangkat ini">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {reason && reasonMessages[reason] && <Alert tone="warning">{reasonMessages[reason]}</Alert>}
        {registered && <Alert tone="success">Pendaftaran berhasil. Silakan masuk dengan akun Anda.</Alert>}
        {accounts?.length === 0 && (
          <Alert tone="info">
            Belum ada akun di perangkat ini.{" "}
            <Link href="/register/" className="font-semibold underline">
              Daftar dulu
            </Link>
          </Alert>
        )}
        {error && <Alert tone="error">{error}</Alert>}

        {accounts && accounts.length > 1 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Pilih akun</p>
            <ul className="max-h-44 space-y-1 overflow-y-auto">
              {accounts.map((a) => (
                <li key={a.email}>
                  <button
                    type="button"
                    onClick={() => pick(a.email)}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm ring-1 transition ${
                      email.toLowerCase() === a.email ? "bg-blue-50 ring-blue-400" : "ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <UserRound className="size-4 shrink-0 text-slate-400" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{a.full_name}</span>
                      <span className="block truncate text-xs text-slate-500">{a.email}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <input
            ref={passwordRef}
            id="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>
          Masuk
        </Button>
        <p className="text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link href="/register/" className="font-semibold text-blue-700 hover:underline">
            Daftar sekarang
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
