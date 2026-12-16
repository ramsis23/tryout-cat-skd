"use client";

// Halaman ujian/hasil/pembahasan membaca ID paket dari query ?id= (aplikasi
// standalone tidak punya server untuk me-rewrite route dinamis). ID baru dibaca
// setelah hydration agar HTML hasil prerender tetap identik.
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const noopSubscribe = () => () => {};

/** true setelah komponen di-hydrate di browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export type RouteId = { state: "pending" } | { state: "invalid" } | { state: "ok"; id: string };

/** Komponen pemakainya WAJIB berada di dalam <Suspense> (useSearchParams). */
export function useRouteId(): RouteId {
  const hydrated = useHydrated();
  const raw = useSearchParams().get("id") ?? "";
  if (!hydrated) return { state: "pending" };
  if (!UUID_RE.test(raw)) return { state: "invalid" };
  return { state: "ok", id: raw.toLowerCase() };
}

/**
 * Membaca query string (reaktif terhadap navigasi client). Komponen pemakainya
 * WAJIB berada di dalam <Suspense> agar static export tetap bisa di-prerender.
 */
export function useQueryParam(name: string): string | null {
  return useSearchParams().get(name);
}
