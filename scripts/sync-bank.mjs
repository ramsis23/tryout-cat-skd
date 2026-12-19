// Menyalin sumber bank soal dari monorepo pengembang (../backend/scripts & ../frontend/public/soal)
// ke bank-src/. Hanya dipakai pemelihara yang punya monorepo lengkap; repo standalone sendiri
// sudah membawa bank-src/ sehingga `npm run build` tidak butuh folder di luar repo.
//
//   npm run bank:sync
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mono = resolve(root, "..");
const scripts = join(mono, "backend", "scripts");
const soal = join(mono, "frontend", "public", "soal");
const dest = join(root, "bank-src");

if (!existsSync(scripts) || !existsSync(soal)) {
  console.error("Monorepo tidak ditemukan (butuh ../backend/scripts dan ../frontend/public/soal).");
  process.exit(1);
}

const LEVELS = ["mudah", "menengah", "tinggi"];

rmSync(dest, { recursive: true, force: true });
for (const dir of ["paket", "latihan"]) {
  for (const lv of LEVELS) {
    const from = join(scripts, dir, lv);
    if (!existsSync(from)) continue;
    mkdirSync(join(dest, dir, lv), { recursive: true });
    for (const f of readdirSync(from).filter((x) => x.endsWith(".json"))) cpSync(join(from, f), join(dest, dir, lv, f));
  }
}
// Gambar figural hanya milik paket/latihan bertingkat: <tingkat>-pNN dan latihan-<slug>-<tingkat>.
const fig = join(soal, "figural");
const lvRe = new RegExp(`^(?:(?:${LEVELS.join("|")})-p\\d\\d|latihan-.+-(?:${LEVELS.join("|")}))$`);
for (const d of readdirSync(fig).filter((x) => lvRe.test(x))) {
  cpSync(join(fig, d), join(dest, "soal", "figural", d), { recursive: true });
}
console.log("bank-src diperbarui dari monorepo. Jalankan `npm run bank` untuk memvalidasi.");
