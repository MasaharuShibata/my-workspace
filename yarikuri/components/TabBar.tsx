"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "ホーム", icon: "M4 11l8-7 8 7v9h-5v-6H9v6H4z" },
  { href: "/entries", label: "記録", icon: "M5 6h14M5 12h14M5 18h9" },
  { href: "/add", label: "追加", icon: "M12 5v14M5 12h14" },
  { href: "/savings", label: "貯金", icon: "M4 18l5-6 4 3 7-9M15 6h5v5" },
  { href: "/settings", label: "設定", icon: "M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5" },
];

export function TabBar() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="tabs" aria-label="メニュー">
      {TABS.map((t) => {
        const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={t.href === "/add" ? "tab tab-add" : "tab"} aria-current={active ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
