import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo } from "react";

/**
 * Menampilkan teks soal/opsi/pembahasan dengan rumus LaTeX.
 *
 * Sintaks (sama dengan validator bank soal di backend):
 * - `$...$`   rumus sebaris, mis. `$\dfrac{3}{4} + 2^3$`
 * - `$$...$$` rumus blok (baris sendiri, rata tengah)
 * - `\$`      tanda dolar biasa
 * Pembatas tanpa pasangan ditampilkan apa adanya sebagai teks.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(
    () =>
      parseMath(text).map((s, i) =>
        s.kind === "text" ? (
          <Fragment key={i}>{s.value}</Fragment>
        ) : (
          <span
            key={i}
            className={s.display ? "my-2 block overflow-x-auto overflow-y-hidden" : "whitespace-nowrap"}
            // Keluaran KaTeX aman: trust:false menolak \href/\url/\htmlClass dsb.,
            // dan teks di dalam rumus di-escape oleh KaTeX.
            dangerouslySetInnerHTML={{ __html: renderMath(s.value, s.display) }}
          />
        ),
      ),
    [text],
  );
  return <span className={className}>{nodes}</span>;
}

function renderMath(src: string, display: boolean): string {
  return katex.renderToString(src, {
    displayMode: display,
    throwOnError: false, // rumus salah ketik tampil merah, halaman tetap jalan
    trust: false,
    strict: "ignore",
    output: "htmlAndMathml", // MathML untuk pembaca layar
    maxSize: 10,
    maxExpand: 200,
  });
}

export type MathSegment = { kind: "text"; value: string } | { kind: "math"; value: string; display: boolean };

export function parseMath(src: string): MathSegment[] {
  const out: MathSegment[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ kind: "text", value: buf });
    buf = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\" && src[i + 1] === "$") {
      buf += "$";
      i += 2;
      continue;
    }
    if (ch !== "$") {
      buf += ch;
      i++;
      continue;
    }
    const display = src[i + 1] === "$";
    const width = display ? 2 : 1;
    const close = findClose(src, i + width, display);
    if (close < 0) {
      buf += src.slice(i); // tidak berpasangan: tampilkan sebagai teks
      break;
    }
    flush();
    out.push({ kind: "math", value: src.slice(i + width, close).trim(), display });
    i = close + width;
  }
  flush();
  return out;
}

function findClose(s: string, from: number, display: boolean): number {
  for (let j = from; j < s.length; j++) {
    if (s[j] === "\\") {
      j++; // lewati karakter yang di-escape (mis. \$ atau \\)
      continue;
    }
    if (s[j] === "$" && (!display || s[j + 1] === "$")) return j;
  }
  return -1;
}
