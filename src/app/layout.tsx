import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AppProviders } from "./providers";
import { SiteFooter } from "@/shared/components/layout/SiteFooter";
import "./globals.css";
import type { PropsWithChildren } from "react";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GS | Local AI Chat",
  description: "A private chat interface powered by your local AI stack.",
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Suspense fallback={<p className="appLoading">Loading GS...</p>}>
          <AppProviders>
            {children}
            <SiteFooter />
          </AppProviders>
        </Suspense>
      </body>
    </html>
  );
}
