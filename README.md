# Simulasi CAT SKD — Aplikasi Offline (Windows · macOS · Android)

Aplikasi tryout SKD CPNS 2026 yang berjalan **sepenuhnya offline** di perangkat:

- **Akun lokal**: daftar & masuk tanpa server (password di-hash PBKDF2-SHA256). Satu perangkat boleh punya banyak akun.
- **11 paket tryout** (Paket 1–11, masing-masing 110 soal / 100 menit) — semua terbuka, boleh dikerjakan ulang tanpa batas.
- **Belajar**: Latihan Intensif 21 materi (500 soal) dengan penilaian & pembahasan seketika.
- Hasil, ambang batas KepmenPANRB 674/2026, riwayat nilai, pembahasan, dan peringkat antar-akun di perangkat yang sama.
- Gratis, tanpa iklan, tanpa server: tidak ada pembelian, login online, maupun pengiriman data ke internet.

<p align="center">
  <a href="https://github.com/ramsis23/tryout-cat-skd/releases/latest"><img alt="Rilis terbaru" src="https://img.shields.io/github/v/release/ramsis23/tryout-cat-skd?label=rilis%20terbaru&color=1e3a8a"></a>
  <a href="https://github.com/ramsis23/tryout-cat-skd/releases"><img alt="Jumlah unduhan" src="https://img.shields.io/github/downloads/ramsis23/tryout-cat-skd/total?label=diunduh&color=f59e0b"></a>
</p>

## 📥 Unduh Aplikasi

Versi terbaru: **[v1.0.0](https://github.com/ramsis23/tryout-cat-skd/releases/tag/v1.0.0)**. Semua versi ada di halaman
[Releases](https://github.com/ramsis23/tryout-cat-skd/releases).

| Perangkat | Unduh | Ukuran | Catatan |
|---|---|---|---|
| 🪟 **Windows 10/11** (64-bit) | [**Installer .exe**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.0.0/Simulasi.CAT.SKD_1.0.0_x64-setup.exe) | 4,8 MB | Disarankan |
| 🪟 Windows (MSI) | [Installer .msi](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.0.0/Simulasi.CAT.SKD_1.0.0_x64_en-US.msi) | 6,1 MB | Untuk instalasi terkelola |
| 🍎 **macOS 10.15+** | [**Disk image .dmg**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.0.0/Simulasi.CAT.SKD_1.0.0_universal.dmg) | 12 MB | Universal: Apple Silicon (M1–M4) & Intel |
| 🤖 **Android 7.0+** | [**APK**](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.0.0/Simulasi.CAT.SKD_1.0.0_android.apk) | 29 MB | HP arm64 & armv7 |

Checksum SHA-256: [`SHA256SUMS.txt`](https://github.com/ramsis23/tryout-cat-skd/releases/download/v1.0.0/SHA256SUMS.txt).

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

- `sample_paket_1.json` dan `paket/*.json` — paket tryout (urutan: Paket 1 lalu nama file)
- `latihan/*.json` — set latihan intensif per materi
- `soal/` — gambar figural (dirujuk sebagai `/soal/...` di `image_url`)

Setelah mengubahnya, build ulang aplikasi: `npm run build` otomatis menjalankan `scripts/build-bank.mjs`
yang memvalidasi setiap soal (kategori, 5 opsi, bobot 0–5, gambar ada) lalu menyalinnya ke `public/`.

## Membuat rilis baru

1. Naikkan versi di `package.json` dan `src-tauri/tauri.conf.json` (keduanya harus sama), lalu commit.
2. Buat dan push tag: `git tag -a v1.0.1 -m "v1.0.1" && git push origin v1.0.1`.
3. Workflow **Build aplikasi standalone** membuat draft Release berisi installer Windows, dan mengunggah APK Android
   serta DMG macOS sebagai artefak workflow. Lampirkan APK/DMG ke draft tersebut. Runner macOS GitHub kadang tidak
   tersedia; DMG universal bisa dibuat di Mac mana pun (Intel atau Apple Silicon) dengan
   `rustup target add aarch64-apple-darwin x86_64-apple-darwin` lalu
   `npx tauri build --target universal-apple-darwin --bundles app dmg`.
4. Tulis catatan rilis, publish, lalu perbarui tautan versi di bagian **Unduh Aplikasi** di atas.

## Catatan & batasan

- Timer memakai jam perangkat; pengguna yang mengubah jam sistem bisa memengaruhi waktu ujian (wajar untuk latihan mandiri).
- Kunci jawaban ikut terbundel di aplikasi (tidak ada server untuk menyembunyikannya).
- Peringkat hanya membandingkan akun yang terdaftar di perangkat yang sama.
- Menghapus aplikasi (atau data aplikasi di Android) menghapus seluruh akun dan nilai.
