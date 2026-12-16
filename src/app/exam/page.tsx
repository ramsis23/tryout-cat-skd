import type { Metadata } from "next";
import { Suspense } from "react";
import { FullPageSpinner } from "@/components/ui";
import { ExamPage } from "@/components/exam/ExamGate";

export const metadata: Metadata = { title: "Ruang Ujian" };

// ID paket dibaca dari query ?id= (lihat lib/route-id.ts).
export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <ExamPage />
    </Suspense>
  );
}
