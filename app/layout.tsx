import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "LearnPerk",
  description: "Learn on your journey. Earn LP. Redeem offers.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="h-full text-white sm:flex sm:items-center sm:justify-center sm:overflow-hidden">
        <Providers>
          {/* Phone-width app shell */}
          <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-black sm:h-[calc(100dvh-2rem)] sm:min-h-0 sm:overflow-hidden sm:rounded-[2.2rem] sm:shadow-2xl sm:shadow-black sm:ring-1 sm:ring-white/10">
            {children}
          </div>
        </Providers>
        {/* YouTube IFrame API (used by the watch feed) */}
        <Script src="https://www.youtube.com/iframe_api" strategy="afterInteractive" />
      </body>
    </html>
  );
}
