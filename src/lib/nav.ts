// Semua halaman aplikasi standalone statis (ID paket dibawa lewat query ?id=),
// jadi navigasi client-side Next.js selalu bisa dipakai.

export function hardNavigate(href: string, replace = false) {
  if (replace) window.location.replace(href);
  else window.location.assign(href);
}

/** Alamat halaman ujian / hasil / pembahasan sebuah paket. */
export const examHref = (id: string) => `/exam/?id=${encodeURIComponent(id)}`;
export const resultHref = (id: string, extra = "") => `/result/?id=${encodeURIComponent(id)}${extra}`;
export const reviewHref = (id: string) => `/review/?id=${encodeURIComponent(id)}`;
