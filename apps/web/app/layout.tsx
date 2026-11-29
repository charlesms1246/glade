import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { Suspense } from "react";
import { Chrome } from "@/components/shell/chrome";
import { ThemeToggle, themeBootScript } from "@/components/shell/theme-toggle";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN ?? "http://localhost:3000"),
  title: "Glade · protection for tokenized stocks",
  description: "Hedge, Limit and Overnight: protection for tokenized US stocks on True Markets, including when Wall Street is closed.",
  openGraph: { type: "website", siteName: "Glade" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${montserrat.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-full min-w-[64rem] flex flex-col font-sans">
        <Suspense fallback={null}>
          <Chrome />
        </Suspense>
        <main className="shell-main flex-1">{children}</main>
        <ThemeToggle className="fixed right-4 top-4 z-[60]" />
      </body>
    </html>
  );
}
