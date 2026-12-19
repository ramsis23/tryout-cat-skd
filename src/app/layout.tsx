import type { Metadata, Viewport } from "next";
import { UpdateNotice } from "@/components/UpdateNotice";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Simulasi CAT SKD CPNS 2026 offline: 11 paket tryout dan latihan intensif per model soal.",
  applicationName: APP_NAME,
  robots: { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#1e3a8a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning hanya berlaku untuk atribut elemen ini sendiri (bukan anak-anaknya):
    // ekstensi browser seperti Grammarly menambah data-gr-* ke <body> sebelum React aktif.
    <html lang="id" className="h-full" suppressHydrationWarning>
      <body className="min-h-full" suppressHydrationWarning>
        {children}
        <UpdateNotice />
      </body>
    </html>
  );
}
