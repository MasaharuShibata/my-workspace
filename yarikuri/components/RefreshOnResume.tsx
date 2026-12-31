"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// 入力欄のある画面では、通信に失敗したときに入力が消えかねないので更新しない
const PATHS = ["/", "/entries"];

/** アプリに戻ってきたとき、昨日の数字やショートカットで追加する前の数字を残さない */
export function RefreshOnResume() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!PATHS.includes(path)) return;
    const refresh = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [path, router]);
  return null;
}
