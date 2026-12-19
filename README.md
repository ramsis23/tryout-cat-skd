# Simulasi CAT SKD — Aplikasi Offline (Windows · macOS · Android)

Aplikasi tryout SKD CPNS 2026 yang berjalan **sepenuhnya offline** di perangkat:

- **Akun lokal**: daftar & masuk tanpa server (password di-hash PBKDF2-SHA256). Satu perangkat boleh punya banyak akun.
- **11 paket tryout × 3 tingkat** (Mudah, Menengah, Tinggi) — 33 tryout berbeda, masing-masing 110 soal / 100 menit,
  semua terbuka dan boleh dikerjakan ulang tanpa batas.
- **Soal model 2026**: TKP & TWK berbasis kasus dengan bacaan panjang dan pilihan jawaban yang panjangnya setara
  (jawaban terbaik tidak bisa ditebak dari pilihan terpanjang), TIU perbandingan kuantitatif tiga data, deret
  angka bentuk tabel (suku ke-n, X → Y, antarkolom, kisi 3 × 3), analitis "pernyataan pasti benar", dan figural dua aturan untuk tingkat Tinggi.
- **Belajar**: Latihan Intensif 21 materi × 3 tingkat (15/20/25 soal per set) dengan penilaian & pembahasan seketika.
- Hasil, ambang batas KepmenPANRB 674/2026, riwayat nilai, pembahasan, dan peringkat antar-akun di perangkat yang sama.
- **Pembaruan dari dalam aplikasi** (mulai v1.1.0): Windows & macOS mengunduh, memverifikasi tanda tangan, dan memasang
  versi baru sendiri; Android menampilkan pemberitahuan dengan tautan APK terbaru. Bisa dimatikan di halaman Profil.
- Gratis, tanpa iklan, tanpa server: tidak ada pembelian, login online, maupun pengiriman data akun/nilai ke internet.
  Satu-satunya akses internet adalah membaca daftar rilis di GitHub untuk pemeriksaan pembaruan.

<p align="center">
  <a href="https://github.com/ramsis23/tryout-cat-skd/releases/latest"><img alt="Rilis terbaru" src="https://img.shields.io/github/v/release/ramsis23/tryout-cat-skd?label=rilis%20terbaru&color=1e3a8a"></a>
  <a href="https://github.com/ramsis23/tryout-cat-skd/releases"><img alt="Jumlah unduhan" src="https://img.shields.io/github/downloads/ramsis23/tryout-cat-skd/total?label=diunduh&color=f59e0b"></a>
</p>

## 📥 Unduh Aplikasi

Versi terbaru: **[v1.1.0](https://github.com/ramsis23/tryout-cat-skd/releases/tag/v1.1.0)**. Semua versi ada di halaman
[Releases](https://github.com/ramsis23/tryout-cat-skd/releases).

| Perangkat | Unduh | Ukuran | Catatan |
|---|---|---|---|
| 🪟 **Windows 10/11** (64-bit) | [**Installer .exe**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.1.0/Simulasi.CAT.SKD_1.1.0_x64-setup.exe) | 7,1 MB | Disarankan |
| 🪟 Windows (MSI) | [Installer .msi](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.1.0/Simulasi.CAT.SKD_1.1.0_x64_en-US.msi) | 8,8 MB | Untuk instalasi terkelola |
| 🍎 **macOS 10.15+** | [**Disk image .dmg**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.1.0/Simulasi.CAT.SKD_1.1.0_universal.dmg) | 18 MB | Universal: Apple Silicon (M1–M4) & Intel |
| 🤖 **Android 7.0+** | [**APK**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.1.0/Simulasi.CAT.SKD_1.1.0_android.apk) | 32 MB | HP arm64 & armv7 |

Checksum SHA-256: [`SHA256SUMS.txt`](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.1.0/SHA256SUMS.txt).

<details>
<summary><b>Muncul peringatan keamanan saat memasang?</b></summary>

Aplikasi belum ditandatangani sertifikat developer berbayar, jadi sistem operasi menampilkan peringatan. Ini normal:

- **Windows:** pada *"Windows protected your PC"*, klik **More info → Run anyway**.
- **macOS:** seret aplikasi ke folder **Applications**. Pada pembukaan pertama, **klik kanan → Open → Open**. Di macOS 15 ke atas,
  buka **System Settings → Privacy & Security → Open Anyway**.
- **Android:** izinkan **"Install unknown apps"** untuk browser atau file manager yang dipakai membuka APK. Jika Play Protect
  bertanya, pilih **Install anyway**.

Data akun dan nilai disimpan di perangkat masing-masing (SQLite) dan tidak dikirim ke internet.
</details>

## ☕ Traktir Kopi

Aplikasi ini dibuat dan dirawat secara mandiri. Kalau bermanfaat untuk persiapan SKD-mu, sisihkan **seikhlasnya**
untuk secangkir kopi pengembang agar paket soal dan fiturnya terus diperbarui. Berapa pun nominalnya sangat berarti. 🙏

<p align="center">
  <a href="https://saweria.co/ramsis"><img src="public/saweria-qr.png" alt="QR Saweria — traktir kopi" width="220"></a><br>
  <b>Scan QR di atas</b> dengan e-wallet / m-banking (QRIS), atau buka <a href="https://saweria.co/ramsis">saweria.co/ramsis</a>
</p>

## Arsitektur

| Bagian | Teknologi |
|---|---|
| Cangkang aplikasi | [Tauri v2](https://v2.tauri.app) (Rust) — satu proyek untuk Windows, macOS, Android |
| UI | Next.js (App Router) static export + Tailwind CSS |
| Database | SQLite via `tauri-plugin-sql` → file `catskd.db` di folder data aplikasi |
| Bank soal | JSON di `bank-src/` dibundel ke `public/bank/` oleh `scripts/build-bank.mjs` |
| Logika ujian | `src/lib/local/backend.ts` (sesi ujian, penilaian, ambang batas, peringkat) |

`src/lib/api.ts` menyediakan API bergaya klien-server (`api.startExam(token, id)`, dst.) yang dijalankan
oleh backend lokal di `src/lib/local/`, sehingga komponen UI tidak perlu tahu di mana data disimpan.

Saat dijalankan di browser biasa (`npm run dev` tanpa Tauri), database memakai **sql.js** (SQLite WASM)
yang disimpan di localStorage — hanya untuk pengembangan/pratinjau.

Tabel SQLite (`src/lib/local/db.ts`, migrasi via `PRAGMA user_version`):
`users`, `sessions`, `exam_sessions` (ujian berjalan), `exam_results` (nilai), `practice_answers` (progres latihan).

## Prasyarat

- Node.js 20+
- Rust stable (`curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`). Bila dipasang dengan
  `--no-modify-path`, tambahkan dulu ke PATH: `export PATH="$HOME/.cargo/bin:$PATH"`
- **macOS**: Xcode Command Line Tools
- **Windows**: Microsoft C++ Build Tools + WebView2 (sudah ada di Windows 10/11)
- **Android**: Android SDK + NDK, Java 17, target Rust Android:
  `rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`

## Perintah

```bash
git clone https://github.com/ramsis23/tryout-cat-skd.git
cd tryout-cat-skd
npm install
npm run dev            # pratinjau di browser (sql.js) → http://localhost:3000
npm run app:dev        # jendela aplikasi desktop (Tauri) dengan hot reload
npm run app:build      # installer untuk OS yang sedang dipakai
```

Hasil build desktop:

- macOS: `src-tauri/target/release/bundle/dmg/*.dmg` dan `.../macos/Simulasi CAT SKD.app`
- Windows (dibuild di Windows): `src-tauri/target/release/bundle/nsis/*-setup.exe` dan `.../msi/*.msi`

Installer Windows **tidak bisa** dibuat dari Mac. Gunakan PC Windows atau workflow GitHub Actions
`.github/workflows/build.yml` (Actions → "Build aplikasi standalone" → Run workflow, atau push tag `v*`),
yang membuat installer Windows, macOS (universal), dan APK Android sekaligus. Build dari tag juga
membuat draft Release berisi installer-nya.

### Android

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.1.12297006"
npm run android:dev                          # jalankan di emulator / HP (USB debugging)
npx tauri android build --apk --target aarch64 --target armv7   # APK rilis untuk HP
```

Tanpa keystore, APK rilis ditandatangani **kunci debug**: bisa dipasang langsung, tetapi tidak bisa diunggah ke
Play Store dan tidak bisa di-update oleh APK yang ditandatangani kunci rilis (harus uninstall dulu).
Untuk distribusi resmi, buat keystore (`keytool -genkey -v -keystore release.jks -keyalg RSA
-keysize 2048 -validity 10000 -alias catskd`), lalu tulis `src-tauri/gen/android/keystore.properties`:

```properties
storeFile=/path/ke/release.jks
password=SANDI_KEYSTORE
keyAlias=catskd
```

lalu `npm run android:build`. File keystore & sandinya **jangan** di-commit.

## Memperbarui bank soal

Sumber soal ada di `bank-src/`:

- `paket/<tingkat>/paket_NN.json` — paket tryout per tingkat (`mudah`, `menengah`, `tinggi`)
- `latihan/<tingkat>/<materi>.json` — set latihan intensif per materi dan tingkat
- `soal/` — gambar figural (dirujuk sebagai `/soal/...` di `image_url`)

Setelah mengubahnya, build ulang aplikasi: `npm run build` otomatis menjalankan `scripts/build-bank.mjs`
yang memvalidasi setiap soal (kategori, 5 opsi, bobot 0–5, gambar ada) lalu menyalinnya ke `public/`.

## Membuat rilis baru

Paket pembaruan ditandatangani dengan kunci minisign milik pengembang (`~/.tauri/cat-skd-updater.key`, **jangan
di-commit dan simpan cadangannya** — tanpa kunci ini pengguna lama tidak bisa menerima pembaruan). Kunci publiknya ada
di `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`). Kunci privat sengaja tidak disimpan di GitHub.

1. Naikkan versi di `package.json`, `src-tauri/tauri.conf.json`, dan `src-tauri/Cargo.toml`, lalu commit.
2. Buat dan push tag: `git tag -a v1.2.0 -m "v1.2.0" && git push origin v1.2.0`. Workflow **Build aplikasi standalone**
   membuat draft Release berisi installer Windows (tanpa berkas updater, lihat `src-tauri/tauri.ci.conf.json`) serta
   artefak APK Android.
3. Di Mac, bangun DMG universal beserta paket updater-nya:
   ```bash
   export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/cat-skd-updater.key)" TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
   npx tauri build --target universal-apple-darwin --bundles app dmg
   ```
   Hasilnya `…/bundle/dmg/*.dmg` dan `…/bundle/macos/Simulasi CAT SKD.app.tar.gz` (+ `.sig`).
4. Unduh installer `*_x64-setup.exe` dari draft, tanda tangani: `npx tauri signer sign -f ~/.tauri/cat-skd-updater.key -p "" <setup.exe>`.
5. Susun `latest.json` dengan `node scripts/updater-manifest.mjs --version 1.2.0 --notes-file catatan.md --windows
   "<nama-aset-exe>=<setup.exe.sig>" --macos "<nama-aset-app.tar.gz>=<app.tar.gz.sig>"`.
6. Lampirkan DMG, `*.app.tar.gz`, APK, dan `latest.json` ke draft, tulis catatan rilis, publish, lalu perbarui tautan
   di bagian **Unduh Aplikasi**. Aplikasi terpasang membaca
   `releases/latest/download/latest.json`, jadi pembaruan aktif begitu rilis dipublikasikan.

## Catatan & batasan

- Timer memakai jam perangkat; pengguna yang mengubah jam sistem bisa memengaruhi waktu ujian (wajar untuk latihan mandiri).
- Kunci jawaban ikut terbundel di aplikasi (tidak ada server untuk menyembunyikannya).
- Peringkat hanya membandingkan akun yang terdaftar di perangkat yang sama.
- Menghapus aplikasi (atau data aplikasi di Android) menghapus seluruh akun dan nilai.
- Memperbarui dari v1.0.0 ke v1.1.0 mengosongkan riwayat tryout dan progres latihan, karena seluruh paket soal diganti
  (11 paket × 3 tingkat). Akun lokal tetap ada.
- Android: APK v1.0.0 ditandatangani kunci berbeda, jadi hapus (uninstall) v1.0.0 sekali sebelum memasang v1.1.0.
  Versi berikutnya bisa dipasang langsung di atas v1.1.0.
