"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { FullPageSpinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-store";
import type { User } from "@/lib/types";

/**
 * Menampilkan children hanya untuk user yang login; selain itu diarahkan ke
 * /login?next=... (alasan logout, mis. login di perangkat lain, ikut dibawa).
 */
export function RequireAuth({ children }: { children: (auth: { user: User; token: string }) => ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status !== "anonymous") return;
    const params = new URLSearchParams({ next: pathname });
    if (auth.reason && auth.reason !== "logout") params.set("reason", auth.reason);
    router.replace(`/login/?${params.toString()}`);
  }, [auth, pathname, router]);

  if (auth.status !== "authenticated") return <FullPageSpinner />;
  return <>{children({ user: auth.user, token: auth.token })}</>;
}
