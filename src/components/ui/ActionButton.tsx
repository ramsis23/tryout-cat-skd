"use client";

import {
  ArrowLeft,
  Ban,
  CircleCheck,
  Eye,
  FileSearch,
  FileUp,
  ListChecks,
  LogOut,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  SearchCheck,
  ShieldCheck,
  ShieldOff,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./index";

/**
 * Satu sumber kebenaran untuk ikon + warna + label tombol aksi, supaya aksi
 * yang sama selalu tampil sama di semua halaman (CRUD admin maupun lainnya).
 */
export const ACTIONS = {
  create: { Icon: Plus, variant: "primary", label: "Tambah" },
  edit: { Icon: Pencil, variant: "soft", label: "Edit" },
  view: { Icon: Eye, variant: "soft", label: "Detail" },
  questions: { Icon: ListChecks, variant: "soft", label: "Soal" },
  save: { Icon: Save, variant: "primary", label: "Simpan" },
  cancel: { Icon: X, variant: "secondary", label: "Batal" },
  back: { Icon: ArrowLeft, variant: "secondary", label: "Kembali" },
  reload: { Icon: RefreshCw, variant: "secondary", label: "Muat ulang" },
  search: { Icon: Search, variant: "primary", label: "Cari" },
  import: { Icon: FileUp, variant: "secondary", label: "Import JSON" },
  check: { Icon: FileSearch, variant: "secondary", label: "Periksa" },
  sync: { Icon: SearchCheck, variant: "soft", label: "Cek status" },
  delete: { Icon: Trash2, variant: "danger", label: "Hapus" },
  revoke: { Icon: PackageMinus, variant: "soft-danger", label: "Cabut" },
  grant: { Icon: PackagePlus, variant: "success", label: "Berikan akses" },
  disable: { Icon: Ban, variant: "danger", label: "Nonaktifkan" },
  enable: { Icon: CircleCheck, variant: "success", label: "Aktifkan" },
  promote: { Icon: ShieldCheck, variant: "secondary", label: "Jadikan admin" },
  demote: { Icon: ShieldOff, variant: "secondary", label: "Jadikan peserta" },
  logout: { Icon: LogOut, variant: "warning", label: "Paksa keluar" },
} as const satisfies Record<string, { Icon: LucideIcon; variant: ButtonVariant; label: string }>;

export type ActionKind = keyof typeof ACTIONS;

/** Tombol aksi baku: ikon & warna mengikuti `action`, label boleh diganti lewat children. */
export function ActionButton({
  action,
  size = "md",
  loading,
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  action: ActionKind;
  size?: Exclude<ButtonSize, "icon">;
  loading?: boolean;
  children?: string;
}) {
  const { Icon, variant, label } = ACTIONS[action];
  return (
    <Button variant={variant} size={size} loading={loading} {...rest}>
      {!loading && <Icon className="size-4" aria-hidden />}
      {children ?? label}
    </Button>
  );
}
