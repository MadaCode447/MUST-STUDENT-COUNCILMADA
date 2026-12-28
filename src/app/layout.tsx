import type { Metadata } from "next";
import "./globals.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Tracker } from "@/components/Tracker";
import { MsrcLoadingScreen } from "@/components/MsrcLoadingScreen";
import { PageNavigationControls } from "@/components/PageNavigationControls";
import { SeasonalCelebration } from "@/components/SeasonalCelebration";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "MUST Student Council", template: "%s | MUST Student Council" },
  description: "Official platform of the Malawi University of Science and Technology Student Council: elections, events, fundraising, news and student services.",
  openGraph: { type: "website", siteName: "MUST Student Council" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <MsrcLoadingScreen />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">Skip to content</a>
        <SeasonalCelebration />
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <Tracker />
        <PageNavigationControls />
      </body>
    </html>
  );
}
