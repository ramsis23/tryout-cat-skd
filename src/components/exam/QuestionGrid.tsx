"use client";

import { memo } from "react";
import { CATEGORY_LABEL } from "@/lib/format";
import type { Category, PublicQuestion } from "@/lib/types";

const GROUPS: Category[] = ["TWK", "TIU", "TKP"];

/**
 * Grid nomor soal 1–110 ala CAT BKN:
 * merah = belum dijawab, hijau = sudah dijawab, biru + border tebal = sedang dibuka.
 */
export const QuestionGrid = memo(function QuestionGrid({
  questions,
  answers,
  current,
  onSelect,
}: {
  questions: PublicQuestion[];
  answers: Record<string, string>;
  current: number;
  onSelect: (n: number) => void;
}) {
  return (
    <div className="space-y-4">
      {GROUPS.map((cat) => {
        const items = questions.filter((q) => q.category === cat);
        if (!items.length) return null;
        const answered = items.filter((q) => answers[q.number]).length;
        return (
          <section key={cat} aria-label={CATEGORY_LABEL[cat]}>
            <div className="mb-1.5 flex items-baseline justify-between text-xs font-semibold text-slate-600">
              <span>
                {cat} ({items[0].number}–{items[items.length - 1].number})
              </span>
              <span>
                {answered}/{items.length} terjawab
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1">
              {items.map((q) => {
                const isCurrent = q.number === current;
                const isAnswered = !!answers[q.number];
                const cls = isCurrent
                  ? "bg-blue-600 text-white border-[3px] border-blue-950 ring-2 ring-blue-300 z-10"
                  : isAnswered
                    ? "bg-emerald-600 text-white border border-emerald-700 hover:bg-emerald-700"
                    : "bg-red-600 text-white border border-red-700 hover:bg-red-700";
                return (
                  <button
                    key={q.number}
                    type="button"
                    onClick={() => onSelect(q.number)}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={`Soal ${q.number}, ${isAnswered ? `dijawab ${answers[q.number]}` : "belum dijawab"}`}
                    className={`relative flex aspect-square items-center justify-center rounded text-[11px] font-bold tabular-nums transition ${cls}`}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
});
