import type { Metadata } from "next";
import { Suspense } from "react";
import { FullPageSpinner } from "@/components/ui";
import { ResultPage } from "@/components/result/ResultPage";

export const metadata: Metadata = { title: "Hasil & Ranking" };

// ID paket dibaca dari query ?id= (lihat lib/route-id.ts).
export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <ResultPage />
    </Suspense>
  );
}
