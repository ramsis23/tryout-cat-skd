import Link from "next/link";
import type { AnchorHTMLAttributes } from "react";

/** <Link> Next.js (semua halaman aplikasi standalone statis). */
export function AppLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <Link href={href} {...rest} />;
}
