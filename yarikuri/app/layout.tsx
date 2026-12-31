import type { Metadata, Viewport } from "next";
import { BIZ_UDPGothic } from "next/font/google";
import { RefreshOnResume } from "@/components/RefreshOnResume";
import { TabBar } from "@/components/TabBar";
import "./globals.css";

const biz = BIZ_UDPGothic({ weight: ["400", "700"], preload: false, variable: "--font-biz", display: "swap" });

export const metadata: Metadata = {
  title: "やりくり",
  description: "今日あといくら使えるかがわかる家計簿",
  appleWebApp: { capable: true, title: "やりくり", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#eef3f7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={biz.variable}>
      <body>
        {children}
        <TabBar />
        <RefreshOnResume />
      </body>
    </html>
  );
}
