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

rmSync(dest, { recursive: true, force: true });
mkdirSync(join(dest, "paket"), { recursive: true });
mkdirSync(join(dest, "latihan"), { recursive: true });

cpSync(join(scripts, "sample_paket_1.json"), join(dest, "sample_paket_1.json"));
for (const dir of ["paket", "latihan"]) {
  for (const f of readdirSync(join(scripts, dir)).filter((x) => x.endsWith(".json"))) {
    cpSync(join(scripts, dir, f), join(dest, dir, f));
  }
}
cpSync(soal, join(dest, "soal"), { recursive: true });
console.log("bank-src diperbarui dari monorepo. Jalankan `npm run bank` untuk memvalidasi.");
