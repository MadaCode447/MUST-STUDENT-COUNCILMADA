import type { Metadata } from "next";
import "./globals.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Tracker } from "@/components/Tracker";
import { MsrcLoadingScreen } from "@/components/MsrcLoadingScreen";
import { PageNavigationControls } from "@/components/PageNavigationControls";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "MUST Student Council", template: "%s | MUST Student Council" },
  description: "Official platform of the Malawi University of Science and Technology Student Council: elections, events, fundraising, news and student services.",
  openGraph: { type: "website", siteName: "MUST Student Council" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen">
        <MsrcLoadingScreen />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <Tracker />
        <PageNavigationControls />
      </body>
    </html>
  );
}
