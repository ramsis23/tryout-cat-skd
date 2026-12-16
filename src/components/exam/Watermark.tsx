import { APP_NAME } from "@/lib/config";

/**
 * Watermark diagonal transparan berisi nama aplikasi + identitas peserta,
 * menutupi area soal (pointer-events-none: tidak menghalangi klik).
 * Menyulitkan penyebaran tangkapan layar soal tanpa jejak sumber & pemilik akun.
 */
export function Watermark({ owner }: { owner: string }) {
  const text = `${APP_NAME} · ${owner}`;
  const width = Math.max(260, Math.round(text.length * 8.5) + 90);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none print:hidden">
      <defs>
        <pattern id="catskd-watermark" width={width} height={140} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <text x={10} y={40} fontSize={15} fontWeight={600} fill="#0f172a" fillOpacity={0.08} fontFamily="Arial, sans-serif">
            {text}
          </text>
          <text x={10 + width / 2} y={110} fontSize={15} fontWeight={600} fill="#0f172a" fillOpacity={0.08} fontFamily="Arial, sans-serif">
            {text}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#catskd-watermark)" />
    </svg>
  );
}
