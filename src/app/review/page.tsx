import type { Metadata } from "next";
import { Suspense } from "react";
import { FullPageSpinner } from "@/components/ui";
import { ReviewPage } from "@/components/result/ReviewPage";

export const metadata: Metadata = { title: "Pembahasan" };

// ID paket dibaca dari query ?id= (lihat lib/route-id.ts).
export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <ReviewPage />
    </Suspense>
  );
}
