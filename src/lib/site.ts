// Ringkasan materi & nilai ambang batas SKD 2026 untuk halaman sambutan aplikasi.

export const MATERI: { category: "TWK" | "TIU" | "TKP"; title: string; questions: number; maxScore: number; items: string[] }[] = [
  {
    category: "TWK",
    title: "Tes Wawasan Kebangsaan",
    questions: 30,
    maxScore: 150,
    items: ["Nasionalisme", "Integritas", "Bela negara", "Empat konsensus kebangsaan", "Bahasa Indonesia"],
  },
  {
    category: "TIU",
    title: "Tes Intelegensia Umum",
    questions: 35,
    maxScore: 175,
    items: [
      "Verbal: silogisme, penalaran induktif, analitis",
      "Numerik: berhitung, deret angka, perbandingan kuantitatif, soal cerita",
      "Figural: serial, analogi, penalaran matriks",
    ],
  },
  {
    category: "TKP",
    title: "Tes Karakteristik Pribadi",
    questions: 45,
    maxScore: 225,
    items: ["Pelayanan publik", "Jejaring kerja", "Sosial budaya", "Teknologi informasi dan komunikasi", "Profesionalisme", "Anti-radikalisme"],
  },
];

export const THRESHOLDS = [
  { name: "Kebutuhan umum", rule: "TWK ≥ 65, TIU ≥ 80, dan TKP ≥ 166" },
  { name: "Lulusan cum laude & diaspora", rule: "Nilai kumulatif ≥ 311 dan TIU ≥ 85" },
  { name: "Penyandang disabilitas & putra/putri Papua", rule: "Nilai kumulatif ≥ 286 dan TIU ≥ 60" },
];
