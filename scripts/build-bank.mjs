// Membundel bank soal (bank-src/*.json) ke public/bank/ agar aplikasi
// standalone bisa berjalan tanpa server. Jalankan otomatis lewat `npm run bank`
// (dipanggil oleh `npm run dev` dan `npm run build`).
//
//   public/bank/index.json              daftar paket tryout (tanpa soal)
//   public/bank/paket/<id>.json         satu paket lengkap: soal, bobot opsi, pembahasan
//   public/bank/latihan/index.json      daftar set latihan intensif
//   public/bank/latihan/<slug>.json     satu set latihan lengkap (slug = <materi>-<tingkat>)
//
// Sumber: bank-src/paket/<tingkat>/paket_NN.json dan bank-src/latihan/<tingkat>/<materi>.json
// (tingkat: mudah, menengah, tinggi).
//
// Gambar figural (/soal/figural/...) disalin dari bank-src/soal.
// Pemelihara monorepo: perbarui bank-src/ dengan `npm run bank:sync`.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const src = join(root, "bank-src");
const out = join(root, "public", "bank");

const readJSON = (f) => JSON.parse(readFileSync(f, "utf8"));
const writeJSON = (f, v) => writeFileSync(f, JSON.stringify(v));

const CATEGORIES = new Set(["TWK", "TIU", "TKP"]);

// Hash isi bank-src: ditempel sebagai ?v=<hash> pada URL bank & gambar agar WebView
// tidak memakai salinan lama dari cache setelah aplikasi diperbarui (path berkas tetap).
function hashDir(dir) {
  const h = createHash("sha256");
  const walk = (d) => {
    for (const name of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const f = join(d, name.name);
      if (name.isDirectory()) walk(f);
      else h.update(f.slice(src.length)).update(readFileSync(f));
    }
  };
  walk(dir);
  return h.digest("hex").slice(0, 12);
}
const BANK_VERSION = hashDir(src);
const versioned = (url) => (url ? `${url}?v=${BANK_VERSION}` : url);

function validateQuestion(q, where) {
  const fail = (m) => {
    throw new Error(`${where} soal ${q?.number}: ${m}`);
  };
  if (!Number.isInteger(q.number) || q.number < 1) fail("nomor tidak valid");
  if (!CATEGORIES.has(q.category)) fail(`kategori ${q.category} tidak dikenal`);
  if (!Array.isArray(q.options) || q.options.length !== 5) fail("harus 5 opsi");
  for (const o of q.options) {
    if (!/^[A-E]$/.test(o.key)) fail(`kunci opsi ${o.key} tidak valid`);
    if (!Number.isInteger(o.score) || o.score < 0 || o.score > 5) fail(`bobot opsi ${o.key} tidak valid`);
    if (o.image_url && !existsSync(join(root, "public", o.image_url))) fail(`gambar ${o.image_url} tidak ada`);
  }
  if (q.image_url && !existsSync(join(root, "public", q.image_url))) fail(`gambar ${q.image_url} tidak ada`);
}

function cleanQuestion(q) {
  return {
    number: q.number,
    category: q.category,
    ...(q.label ? { label: q.label } : {}),
    question: q.question,
    image_url: versioned(q.image_url) || null,
    options: q.options.map((o) => ({
      key: o.key,
      text: o.text ?? "",
      score: o.score,
      ...(o.image_url ? { image_url: versioned(o.image_url) } : {}),
    })),
    explanation: q.explanation ?? "",
  };
}

// 1) Gambar figural
const imgSrc = join(src, "soal");
if (existsSync(imgSrc)) cpSync(imgSrc, join(root, "public", "soal"), { recursive: true });

// SQLite WASM untuk mode browser (npm run dev tanpa Tauri).
// Bundler bisa memilih build "browser" sql.js, jadi kedua varian .wasm disalin.
for (const f of ["sql-wasm.wasm", "sql-wasm-browser.wasm"]) {
  const wasm = join(root, "node_modules", "sql.js", "dist", f);
  if (!existsSync(wasm)) continue;
  mkdirSync(join(root, "public", "sqljs"), { recursive: true });
  cpSync(wasm, join(root, "public", "sqljs", f));
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "paket"), { recursive: true });
mkdirSync(join(out, "latihan"), { recursive: true });

const LEVELS = ["mudah", "menengah", "tinggi"];
const levelFiles = (dir) =>
  LEVELS.flatMap((lv) => {
    const d = join(src, dir, lv);
    if (!existsSync(d)) return [];
    return readdirSync(d)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => ({ level: lv, file: join(d, f) }));
  });

// 2) Paket tryout
const packages = [];
for (const { level, file } of levelFiles("paket")) {
  const d = readJSON(file);
  const p = d.package;
  if (!p?.id || !Array.isArray(d.questions)) throw new Error(`${file}: format paket tidak valid`);
  if (p.is_active === false) continue;
  if (p.level && p.level !== level) throw new Error(`${file}: tingkat ${p.level} tidak sesuai folder ${level}`);
  if (!Number.isInteger(p.number)) throw new Error(`${file}: nomor paket tidak ada`);
  d.questions.forEach((q) => validateQuestion(q, p.title));
  const questions = d.questions.map(cleanQuestion).sort((a, b) => a.number - b.number);
  const info = {
    id: p.id.toLowerCase(),
    title: p.title,
    description: p.description ?? null,
    duration_seconds: p.duration_seconds,
    question_count: questions.length,
    sort_order: p.sort_order ?? packages.length + 1,
    number: p.number,
    level,
  };
  packages.push(info);
  writeJSON(join(out, "paket", `${info.id}.json`), { package: info, questions });
}
packages.sort((a, b) => a.sort_order - b.sort_order);
writeJSON(join(out, "index.json"), { packages });

// 3) Latihan intensif
const sets = [];
for (const { level, file } of levelFiles("latihan")) {
  const d = readJSON(file);
  const s = d.set;
  if (!s?.slug || !Array.isArray(d.questions)) throw new Error(`${file}: format set latihan tidak valid`);
  d.questions.forEach((q) => validateQuestion(q, s.title));
  const questions = d.questions.map(cleanQuestion).sort((a, b) => a.number - b.number);
  const info = {
    slug: `${s.slug}-${level}`,
    materi: s.slug,
    level,
    category: questions[0]?.category ?? s.slug.slice(0, 3).toUpperCase(),
    title: s.title,
    description: s.description ?? null,
    total: questions.length,
    sort_order: s.sort_order ?? sets.length + 1,
  };
  sets.push(info);
  writeJSON(join(out, "latihan", `${info.slug}.json`), { set: info, questions });
}
sets.sort((a, b) => a.sort_order - b.sort_order);
writeJSON(join(out, "latihan", "index.json"), { sets });

// Konstanta versi untuk frontend (di-commit; hanya ditulis ulang bila bank berubah).
const versionFile = join(root, "src", "lib", "local", "bank-version.ts");
const versionSrc = `// Dibuat otomatis oleh scripts/build-bank.mjs — jangan diubah manual.\nexport const BANK_VERSION = "${BANK_VERSION}";\n`;
if (!existsSync(versionFile) || readFileSync(versionFile, "utf8") !== versionSrc) writeFileSync(versionFile, versionSrc);

console.log(`bank soal: ${packages.length} paket, ${sets.length} set latihan (versi ${BANK_VERSION}) → public/bank`);
