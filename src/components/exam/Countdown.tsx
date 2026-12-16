"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/format";

/**
 * Hitung mundur dari deadline SERVER (getRemainingMs sudah memperhitungkan
 * selisih jam server−perangkat, jadi jam perangkat yang salah tidak berpengaruh).
 */
export function Countdown({ getRemainingMs, onExpire }: { getRemainingMs: () => number; onExpire: () => void }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const expireRef = useRef(onExpire);
  const remainingRef = useRef(getRemainingMs);
  useEffect(() => {
    expireRef.current = onExpire;
    remainingRef.current = getRemainingMs;
  }, [onExpire, getRemainingMs]);

  useEffect(() => {
    let fired = false;
    const tick = () => {
      const ms = remainingRef.current();
      setSeconds(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0 && !fired) {
        fired = true;
        expireRef.current();
      }
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const critical = seconds !== null && seconds <= 300;
  return (
    <div
      className={`flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-lg font-bold tabular-nums ${
        critical ? "animate-pulse bg-red-600 text-white" : "bg-white text-blue-950"
      }`}
      role="timer"
      aria-label="Sisa waktu ujian"
    >
      <Clock className="size-5" aria-hidden />
      {seconds === null ? "--:--:--" : formatClock(seconds)}
    </div>
  );
}
