// Tanpa "use client": dipakai juga oleh komponen server (mis. halaman 404)
// untuk menata <Link> agar identik dengan <Button>.

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "ghost"
  | "soft"
  | "soft-danger"
  | "accent"
  | "inverse";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

/**
 * Sistem warna tombol (dipakai di semua halaman):
 * - primary  : aksi utama (Tambah, Simpan, Cari, Bayar, Mulai)
 * - secondary: aksi pendamping (Batal, Kembali, Muat ulang, Import)
 * - success  : mengaktifkan / memberi akses
 * - warning  : aksi yang perlu kehati-hatian (Paksa keluar, Lanjutkan ujian)
 * - danger   : aksi merusak (Hapus, Nonaktifkan, Akhiri ujian)
 * - soft     : aksi baris tabel & tautan sekunder (Edit, Detail, Soal)
 * - soft-danger: aksi merusak di baris/daftar (Cabut)
 * - accent   : ajakan utama yang disorot (hero landing, promo)
 * - inverse  : aksi pendamping di latar gelap (hero landing)
 * - ghost    : aksi tersier tanpa bingkai
 */
const variants: Record<ButtonVariant, string> = {
  primary: "bg-blue-700 text-white shadow-sm hover:bg-blue-800 focus-visible:outline-blue-700",
  secondary: "bg-white text-slate-800 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50 focus-visible:outline-slate-500",
  success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 focus-visible:outline-emerald-600",
  warning: "bg-amber-500 text-slate-900 shadow-sm hover:bg-amber-600 focus-visible:outline-amber-500",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:outline-red-600",
  ghost: "text-slate-700 hover:bg-slate-100 focus-visible:outline-slate-500",
  soft: "bg-blue-50 text-blue-800 ring-1 ring-blue-200 hover:bg-blue-100 focus-visible:outline-blue-700",
  "soft-danger": "bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100 focus-visible:outline-red-600",
  accent: "bg-amber-400 font-bold text-slate-900 shadow-sm hover:bg-amber-300 focus-visible:outline-amber-400",
  inverse: "text-white ring-1 ring-white/40 hover:bg-white/10 focus-visible:outline-white",
};

const sizes: Record<ButtonSize, string> = {
  sm: "gap-1.5 px-2.5 py-1.5 text-xs",
  md: "gap-2 px-4 py-2 text-sm",
  lg: "gap-2 px-5 py-3 text-base",
  icon: "p-2 text-sm",
};

/** Kelas tombol untuk elemen lain (mis. <Link>) agar tampil sama persis dengan <Button>. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className = ""): string {
  return `inline-flex items-center justify-center rounded-md font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${sizes[size]} ${variants[variant]} ${className}`;
}
