import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Tracker } from "@/components/Tracker";
import { MsrcLoadingScreen } from "@/components/MsrcLoadingScreen";

const montserrat = Montserrat({ subsets: ["latin"], weight: ["800"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "MUST Student Council", template: "%s | MUST Student Council" },
  description: "Official platform of the Malawi University of Science and Technology Student Council: elections, events, fundraising, news and student services.",
  openGraph: { type: "website", siteName: "MUST Student Council" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={montserrat.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try { const theme = localStorage.getItem("must-theme"); document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light"; } catch (_) { document.documentElement.dataset.theme = "light"; }` }} />
      </head>
      <body className="min-h-screen">
        <MsrcLoadingScreen />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <Tracker />
      </body>
    </html>
  );
}
