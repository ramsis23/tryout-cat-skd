"use client";

import { BookOpenCheck, GraduationCap, LayoutDashboard, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/auth-store";
import { buttonClass } from "@/components/ui/button-styles";
import { APP_NAME } from "@/lib/config";
import type { User } from "@/lib/types";

export function AppHeader({ user }: { user: User }) {
  const router = useRouter();
  return (
    <header className="bg-blue-900 text-white shadow">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/dashboard/" className="flex items-center gap-2 font-bold tracking-wide">
          <GraduationCap className="size-6" aria-hidden />
          <span className="uppercase">{APP_NAME}</span>
        </Link>
        <nav aria-label="Menu utama" className="flex items-center gap-1 text-sm">
          <Link href="/dashboard/" title="Paket tryout" className="hidden items-center gap-1 rounded-md px-2 py-1 hover:bg-white/10 md:inline-flex">
            <LayoutDashboard className="size-4" aria-hidden /> Tryout
          </Link>
          <Link href="/latihan/" title="Latihan intensif per model soal" className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-white/10">
            <BookOpenCheck className="size-4" aria-hidden /> Latihan
          </Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <Link
            href="/profile/"
            title="Ubah profil"
            className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-white/10"
          >
            <span className="hidden max-w-64 text-right sm:block">
              <span className="block truncate font-semibold">{user.full_name}</span>
              {user.target_institution && <span className="block truncate text-xs text-blue-200">{user.target_institution}</span>}
            </span>
            <UserRound className="size-5 shrink-0" aria-hidden />
            <span className="sm:hidden">Profil</span>
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login/");
            }}
            className={buttonClass("inverse", "sm")}
          >
            <LogOut className="size-4" aria-hidden />
            Keluar
          </button>
        </div>
      </div>
    </header>
  );
}
