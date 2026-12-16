"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { InstitutionInput } from "@/components/InstitutionInput";
import { AuthCard } from "@/components/auth/AuthCard";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { login, useAuth } from "@/lib/auth-store";

type FieldErrors = Partial<Record<"full_name" | "email" | "password" | "target_institution", string>>;

function validate(v: { full_name: string; email: string; password: string; target_institution: string }): FieldErrors {
  const e: FieldErrors = {};
  if (v.full_name.trim().length < 3) e.full_name = "Nama minimal 3 karakter";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = "Format email tidak valid";
  if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password))
    e.password = "Minimal 8 karakter, berisi huruf dan angka";
  if (!v.target_institution.trim()) e.target_institution = "Instansi tujuan wajib diisi untuk ranking instansi";
  return e;
}

export default function RegisterPage() {
  const router = useRouter();
  const auth = useAuth();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", target_institution: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (auth.status === "authenticated") router.replace("/dashboard/");
  }, [auth.status, router]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const fe = validate(form);
    setFieldErrors(fe);
    if (Object.keys(fe).length) return;
    setLoading(true);
    try {
      await api.register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        target_institution: form.target_institution.trim(),
      });
      // Akun lokal langsung masuk setelah terdaftar.
      await login(form.email.trim(), form.password);
      router.replace("/dashboard/");
    } catch (err) {
      setLoading(false);
      if (err instanceof ApiError && err.fields) setFieldErrors(err.fields as FieldErrors);
      setError(err instanceof ApiError && err.code === "EMAIL_TAKEN" ? "Email sudah terdaftar di perangkat ini. Silakan masuk." : errorMessage(err));
    }
  }

  return (
    <AuthCard title="Daftar Akun Lokal" subtitle="Akun & nilai hanya tersimpan di perangkat ini">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Nama lengkap" htmlFor="full_name" error={fieldErrors.full_name}>
          <input id="full_name" autoComplete="name" className={inputClass} value={form.full_name}
            onChange={set("full_name")} aria-invalid={!!fieldErrors.full_name} maxLength={120} />
        </Field>
        <Field label="Email" htmlFor="email" error={fieldErrors.email} hint="Dipakai sebagai nama pengguna untuk masuk (tidak perlu verifikasi)">
          <input id="email" type="email" autoComplete="email" className={inputClass} value={form.email}
            onChange={set("email")} aria-invalid={!!fieldErrors.email} maxLength={254} />
        </Field>
        <Field label="Password" htmlFor="password" error={fieldErrors.password} hint="Minimal 8 karakter, berisi huruf dan angka">
          <input id="password" type="password" autoComplete="new-password" className={inputClass} value={form.password}
            onChange={set("password")} aria-invalid={!!fieldErrors.password} maxLength={72} />
        </Field>
        <Field label="Instansi tujuan" htmlFor="target_institution" error={fieldErrors.target_institution}
          hint="Dipakai untuk ranking sesama akun di perangkat ini dengan instansi yang sama">
          <InstitutionInput id="target_institution" value={form.target_institution}
            onChange={(v) => setForm((f) => ({ ...f, target_institution: v }))} invalid={!!fieldErrors.target_institution} />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>
          Daftar
        </Button>
        <p className="text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link href="/login/" className="font-semibold text-blue-700 hover:underline">
            Masuk
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
