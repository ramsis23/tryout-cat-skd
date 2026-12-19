"use client";

import { ArrowLeft, KeyRound, Trash2, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppLink } from "@/components/AppLink";
import { InstitutionInput } from "@/components/InstitutionInput";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { UpdateSettings } from "@/components/UpdateSettings";
import { Alert, Button, Field, buttonClass, inputClass } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { setUser, signedOut } from "@/lib/auth-store";
import type { User } from "@/lib/types";

export default function ProfilePage() {
  return (
    <RequireAuth>
      {({ user, token }) => (
        <div className="min-h-dvh">
          <AppHeader user={user} />
          <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-2xl font-bold text-slate-900">Profil Saya</h1>
              <AppLink href="/dashboard/" className={buttonClass("secondary", "sm")}>
                <ArrowLeft className="size-4" aria-hidden /> Kembali ke dashboard
              </AppLink>
            </div>
            <ProfileForm user={user} token={token} />
            <PasswordForm token={token} />
            <UpdateSettings />
            <DeleteAccount token={token} />
          </main>
        </div>
      )}
    </RequireAuth>
  );
}

type ProfileErrors = Partial<Record<"full_name" | "target_institution", string>>;

function ProfileForm({ user, token }: { user: User; token: string }) {
  const [form, setForm] = useState({ full_name: user.full_name, target_institution: user.target_institution ?? "" });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const changed =
    form.full_name.trim() !== user.full_name || form.target_institution.trim() !== (user.target_institution ?? "");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    const fe: ProfileErrors = {};
    if (form.full_name.trim().length < 3) fe.full_name = "Nama minimal 3 karakter";
    if (!form.target_institution.trim()) fe.target_institution = "Instansi tujuan wajib diisi untuk ranking instansi";
    setErrors(fe);
    if (Object.keys(fe).length) return;

    setSaving(true);
    try {
      const res = await api.updateProfile(token, {
        full_name: form.full_name.trim(),
        target_institution: form.target_institution.trim(),
      });
      setUser(res.user, token);
      setForm({ full_name: res.user.full_name, target_institution: res.user.target_institution ?? "" });
      setStatus({ tone: "success", text: "Profil berhasil disimpan. Ranking memakai nama & instansi terbaru." });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields as ProfileErrors);
      setStatus({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg bg-white p-5 shadow" aria-labelledby="profil-title">
      <h2 id="profil-title" className="mb-4 flex items-center gap-2 text-lg font-bold">
        <UserRound className="size-5 text-blue-700" aria-hidden /> Data Profil
      </h2>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {status && <Alert tone={status.tone}>{status.text}</Alert>}
        <Field label="Email" htmlFor="email" hint="Email dipakai untuk login dan tidak dapat diubah.">
          <input id="email" className={`${inputClass} bg-slate-100 text-slate-600`} value={user.email} readOnly />
        </Field>
        <Field label="Nama lengkap" htmlFor="full_name" error={errors.full_name} hint="Ditampilkan pada ranking nasional dan instansi">
          <input
            id="full_name"
            autoComplete="name"
            className={inputClass}
            value={form.full_name}
            maxLength={120}
            aria-invalid={!!errors.full_name}
            onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
          />
        </Field>
        <Field
          label="Instansi tujuan"
          htmlFor="target_institution"
          error={errors.target_institution}
          hint="Dipakai untuk ranking sesama pelamar instansi yang sama"
        >
          <InstitutionInput
            id="target_institution"
            value={form.target_institution}
            invalid={!!errors.target_institution}
            onChange={(v) => setForm((f) => ({ ...f, target_institution: v }))}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={saving} disabled={!changed}>
            Simpan Profil
          </Button>
        </div>
      </form>
    </section>
  );
}

type PasswordErrors = Partial<Record<"current_password" | "new_password" | "confirm", string>>;

function PasswordForm({ token }: { token: string }) {
  const empty = { current_password: "", new_password: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    const fe: PasswordErrors = {};
    if (!form.current_password) fe.current_password = "Password saat ini wajib diisi";
    if (form.new_password.length < 8 || !/[A-Za-z]/.test(form.new_password) || !/\d/.test(form.new_password))
      fe.new_password = "Minimal 8 karakter, berisi huruf dan angka";
    else if (form.new_password === form.current_password) fe.new_password = "Password baru harus berbeda dari password saat ini";
    if (form.confirm !== form.new_password) fe.confirm = "Konfirmasi password tidak sama";
    setErrors(fe);
    if (Object.keys(fe).length) return;

    setSaving(true);
    try {
      const res = await api.changePassword(token, {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      setForm(empty);
      setStatus({ tone: "success", text: res.message || "Password berhasil diubah" });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields as PasswordErrors);
      setStatus({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg bg-white p-5 shadow" aria-labelledby="password-title">
      <h2 id="password-title" className="mb-4 flex items-center gap-2 text-lg font-bold">
        <KeyRound className="size-5 text-blue-700" aria-hidden /> Ganti Password
      </h2>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {status && <Alert tone={status.tone}>{status.text}</Alert>}
        <Field label="Password saat ini" htmlFor="current_password" error={errors.current_password}>
          <input id="current_password" type="password" autoComplete="current-password" className={inputClass}
            value={form.current_password} onChange={set("current_password")} maxLength={72} aria-invalid={!!errors.current_password} />
        </Field>
        <Field label="Password baru" htmlFor="new_password" error={errors.new_password} hint="Minimal 8 karakter, berisi huruf dan angka">
          <input id="new_password" type="password" autoComplete="new-password" className={inputClass}
            value={form.new_password} onChange={set("new_password")} maxLength={72} aria-invalid={!!errors.new_password} />
        </Field>
        <Field label="Ulangi password baru" htmlFor="confirm" error={errors.confirm}>
          <input id="confirm" type="password" autoComplete="new-password" className={inputClass}
            value={form.confirm} onChange={set("confirm")} maxLength={72} aria-invalid={!!errors.confirm} />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            Ganti Password
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Menghapus akun lokal beserta seluruh nilai & progres latihannya dari perangkat ini. */
function DeleteAccount({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.deleteAccount(token, password);
      signedOut("logout");
      window.location.replace("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg bg-white p-5 shadow ring-1 ring-red-100" aria-labelledby="delete-title">
      <h2 id="delete-title" className="mb-2 flex items-center gap-2 text-lg font-bold text-red-800">
        <Trash2 className="size-5" aria-hidden /> Hapus Akun dari Perangkat
      </h2>
      <p className="mb-4 text-sm text-slate-600">
        Akun, seluruh riwayat nilai tryout, dan progres latihan akun ini akan dihapus permanen dari perangkat ini dan tidak
        dapat dikembalikan.
      </p>
      {!open ? (
        <Button variant="danger" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" aria-hidden /> Hapus akun ini
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Field label="Masukkan password untuk konfirmasi" htmlFor="delete_password">
            <input id="delete_password" type="password" autoComplete="current-password" className={inputClass}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Batal
            </Button>
            <Button type="submit" variant="danger" loading={busy} disabled={!password}>
              Hapus permanen
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
