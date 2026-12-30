// Merapikan hasil `next build` (static export) agar navigasi antarhalaman jalan di Windows.
//
// Router Next.js mengambil data halaman dari berkas datar, mis.
//   out/register/__next.register.__PAGE__.txt
// Saat dibangun di Windows, Next.js 16 hanya mengganti "/" (bukan "\") menjadi ".", sehingga
// berkas itu tertulis sebagai folder:
//   out/register/__next.register/__PAGE__.txt
// Tauri lalu membalas permintaan yang tidak ketemu dengan index.html, dan tautan seperti
// "Daftar"/"Masuk" diam saja ketika diklik. Skrip ini memindahkan berkas ke nama yang benar
// dan menggagalkan build bila masih ada halaman tanpa berkas datanya.
//
// Pakai: node scripts/fix-export.mjs [folder-out]

import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? join(root, "out"));

const dirs = (d) => readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory());
const files = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]));

let moved = 0;
const routes = [];

function walk(dir) {
  for (const { name } of dirs(dir)) {
    const full = join(dir, name);
    if (!name.startsWith("__next.")) {
      walk(full);
      continue;
    }
    for (const f of files(full)) {
      renameSync(f, join(dir, relative(dir, f).split(sep).join(".")));
      moved++;
    }
    rmSync(full, { recursive: true });
  }
  if (existsSync(join(dir, "__next._tree.txt"))) routes.push(dir);
}
walk(out);

const missing = routes
  .map((dir) => join(dir, ["__next", ...relative(out, dir).split(sep).filter(Boolean), "__PAGE__", "txt"].join(".")))
  .filter((f) => !existsSync(f));
if (routes.length === 0) throw new Error(`fix-export: tidak ada data halaman di ${out}`);
if (missing.length > 0) {
  throw new Error(`fix-export: berkas data halaman tidak ada:\n${missing.map((f) => `  ${relative(out, f)}`).join("\n")}`);
}
console.log(`fix-export: ${routes.length} halaman diperiksa, ${moved} berkas dirapikan`);
