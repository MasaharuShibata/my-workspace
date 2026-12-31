"use client";

import { useEffect, useState } from "react";
import { todayJst } from "@/lib/date";

/** 日付の入力欄。まだ触っていなければ、開いたまま日をまたいでも今日に合わせる。 */
export function DateField({ name, today, initial, past }: { name: string; today: string; initial?: string; past?: boolean }) {
  const [current, setCurrent] = useState(today);
  const [picked, setPicked] = useState(initial);
  useEffect(() => {
    const update = () => setCurrent(todayJst());
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <label className="field">
      <span>日付</span>
      <input name={name} type="date" required max={past ? current : undefined} value={picked ?? current} onChange={(e) => setPicked(e.target.value)} />
    </label>
  );
}
