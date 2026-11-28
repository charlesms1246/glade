import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { Chrome, PublicBar } from "@/components/shell/chrome";
import { PaperBadge } from "@/components/ui/badge";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Glade · protection for tokenized stocks",
  description: "Shield, Floor and Bell: hedges for tokenized US stocks on True Markets, including when Wall Street is closed.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={<PublicBar />}>
          <Chrome />
        </Suspense>
        <main className="shell-main flex-1">{children}</main>
        <footer className="shell-footer border-t border-border">
          <div className="mx-auto max-w-6xl space-y-3 px-6 py-6 text-xs leading-relaxed text-ink-soft">
            <PaperBadge />
            <p>
              Glade shows estimates and targets, not guarantees. Hedges use perpetual futures, which carry funding costs and
              liquidation risk. Paper trading: balances and fills are simulated, no real money moves. Nothing here is investment
              advice. Market data: True Markets.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
