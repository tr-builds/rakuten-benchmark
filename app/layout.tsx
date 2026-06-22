import type { Metadata } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});
const jp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-jp",
  display: "swap",
});

export const metadata: Metadata = {
  title: "競合ベンチマーク — 楽天ポジションマップ",
  description: "楽天の同ジャンル競合との立ち位置を一目で見せる商談用ベンチマークツール",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${sans.variable} ${jp.variable}`}>
      <body className="antialiased min-h-screen">
        <header className="border-b border-[var(--rule)] bg-[var(--navy-dark)]">
          <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[var(--orange)] text-white text-[14px] font-bold">
              競
            </span>
            <div>
              <div className="text-[15px] font-bold text-white leading-none">競合ベンチマーク</div>
              <div className="text-[10px] text-white/55 mt-1">Rakuten Position Map · 商談用ツール</div>
            </div>
          </div>
        </header>
        <main className="max-w-6xl mx-auto">{children}</main>
      </body>
    </html>
  );
}
