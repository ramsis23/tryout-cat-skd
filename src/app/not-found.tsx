import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button-styles";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="text-slate-600">Alamat yang Anda buka tidak tersedia.</p>
      <Link href="/dashboard/" className={buttonClass("primary")}>
        <ArrowLeft className="size-4" aria-hidden /> Kembali ke dashboard
      </Link>
    </main>
  );
}
