import type { NextConfig } from "next";

// Aplikasi standalone: `next build` menghasilkan static site di `out/` yang
// dibungkus Tauri (Windows/macOS/Android). Semua halaman statis; ID paket
// dibawa lewat query (?id=...), jadi tidak butuh rewrite server.
const isBuild = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  output: isBuild ? "export" : undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
