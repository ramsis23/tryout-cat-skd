"use client";

import { ChevronsUpDown } from "lucide-react";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/ui";
import { INSTITUTIONS, type Institution } from "@/lib/institutions";

const MAX_RESULTS = 60;

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Kata yang lazim diketik pelamar → kata pada nama resmi.
const SYNONYMS: Record<string, string> = {
  pemkab: "kabupaten",
  kab: "kabupaten",
  pemkot: "kota",
  pemprov: "provinsi",
  prov: "provinsi",
  kemen: "kementerian",
};

interface Indexed {
  item: Institution;
  name: string; // nama ter-fold
  hay: string; // nama + keterangan ter-fold
  short: string; // nama tanpa awalan "pemerintah kabupaten/kota/provinsi"
}

const INDEX: Indexed[] = INSTITUTIONS.map((item) => {
  const name = fold(item.name);
  return {
    item,
    name,
    hay: `${name} ${fold(item.note ?? "")}`,
    short: name.replace(/^pemerintah (kabupaten|kota|provinsi) /, ""),
  };
});

function search(query: string): Institution[] {
  const tokens = fold(query)
    .split(" ")
    .filter(Boolean)
    .map((t) => SYNONYMS[t] ?? t);
  if (!tokens.length) return INSTITUTIONS.slice(0, MAX_RESULTS);
  const q = tokens.join(" ");
  const hits: { item: Institution; rank: number }[] = [];
  for (const it of INDEX) {
    if (!tokens.every((t) => it.hay.includes(t))) continue;
    // Peringkat: nama persis > diawali kueri > nama daerah diawali kueri > lainnya.
    const rank = it.name === q ? 0 : it.name.startsWith(q) ? 1 : it.short.startsWith(q) ? 2 : it.name.includes(q) ? 3 : 4;
    hits.push({ item: it.item, rank });
  }
  hits.sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, "id"));
  return hits.slice(0, MAX_RESULTS).map((h) => h.item);
}

/**
 * Kolom instansi tujuan dengan pencarian (combobox ARIA). Pilihan berasal dari
 * daftar resmi instansi pusat & daerah; teks bebas tetap diterima bila instansi
 * tidak ada di daftar.
 */
export function InstitutionInput({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const results = useMemo(() => (open ? search(value) : []), [open, value]);
  const exact = useMemo(() => INDEX.some((i) => i.name === fold(value)), [value]);

  const choose = (inst: Institution) => {
    onChange(inst.name);
    setOpen(false);
    setActive(-1);
  };

  const move = (delta: number) => {
    if (!open) setOpen(true);
    setActive((cur) => {
      const n = results.length;
      if (!n) return -1;
      const next = (cur + delta + n) % n;
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
      return next;
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Enter":
        if (open && active >= 0 && results[active]) {
          e.preventDefault();
          choose(results[active]);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          setOpen(false);
          setActive(-1);
        }
        break;
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete="off"
        spellCheck={false}
        className={`${inputClass} pr-9`}
        value={value}
        maxLength={150}
        placeholder="Ketik nama instansi, mis. Kemenkeu atau Kota Palopo"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Daftar instansi"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md bg-white py-1 text-sm shadow-lg ring-1 ring-slate-200"
        >
          {results.map((inst, i) => (
            <li
              key={inst.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown (bukan click) agar input tidak kehilangan fokus lebih dulu.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(inst);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-blue-50 text-blue-900" : "text-slate-800"}`}
            >
              <div className="font-medium">{inst.name}</div>
              <div className="text-xs text-slate-500">
                {inst.group === "Kabupaten/Kota" ? `Kab/Kota · ${inst.note}` : inst.group}
              </div>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-2 text-slate-500" role="presentation">
              Tidak ada di daftar. Teks yang Anda ketik tetap bisa dipakai.
            </li>
          )}
          {results.length === MAX_RESULTS && (
            <li className="px-3 py-1.5 text-xs text-slate-400" role="presentation">
              Ketik lebih spesifik untuk mempersempit hasil.
            </li>
          )}
        </ul>
      )}
      {!open && value.trim() && !exact && (
        <p className="mt-1 text-xs text-amber-700">
          Tidak cocok persis dengan daftar. Pilih dari daftar agar ranking instansi terkelompok dengan benar.
        </p>
      )}
    </div>
  );
}
