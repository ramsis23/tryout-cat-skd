#!/usr/bin/env node
// Menyusun latest.json untuk tauri-plugin-updater dari berkas yang sudah ditandatangani.
//
//   node scripts/updater-manifest.mjs \
//     --version 1.1.0 \
//     --notes-file catatan.md \
//     --windows "Simulasi.CAT.SKD_1.1.0_x64-setup.exe=path/ke/setup.exe.sig" \
//     --macos  "Simulasi.CAT.SKD_1.1.0_universal.app.tar.gz=path/ke/app.tar.gz.sig" \
//     --out latest.json
//
// Nama sebelum "=" adalah nama aset di rilis GitHub (spasi diganti titik oleh GitHub);
// sesudahnya berkas .sig hasil `npx tauri signer sign`. DMG universal dipakai untuk
// Apple Silicon dan Intel sekaligus.
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const version = opt("version");
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("--version wajib, format 1.2.3");
  process.exit(1);
}
const repo = opt("repo") ?? "ramsis23/tryout-cat-skd";
const base = `https://github.com/${repo}/releases/download/v${version}`;
const notes = opt("notes-file") ? readFileSync(opt("notes-file"), "utf8").trim() : `Simulasi CAT SKD v${version}`;

function entry(spec) {
  const [asset, sigPath] = spec.split("=");
  if (!asset || !sigPath) throw new Error(`format salah: ${spec}`);
  if (/\s/.test(asset)) throw new Error(`nama aset tidak boleh berspasi: ${asset}`);
  return { signature: readFileSync(sigPath, "utf8").trim(), url: `${base}/${asset}` };
}

const platforms = {};
if (opt("windows")) {
  const e = entry(opt("windows"));
  platforms["windows-x86_64"] = e;
  platforms["windows-x86_64-nsis"] = e;
}
if (opt("macos")) {
  const e = entry(opt("macos"));
  platforms["darwin-aarch64"] = e;
  platforms["darwin-x86_64"] = e;
}
if (!Object.keys(platforms).length) {
  console.error("minimal satu dari --windows / --macos");
  process.exit(1);
}

const manifest = { version, notes, pub_date: new Date().toISOString(), platforms };
const out = opt("out") ?? "latest.json";
writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${out}: v${version} → ${Object.keys(platforms).join(", ")}`);
