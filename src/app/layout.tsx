import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SnapGrab — YouTube Video & Audio Downloader",
  description:
    "Premium YouTube downloader by Mian Amir. Paste any video or Shorts link and grab MP4 up to 2160p 4K (audio merged) or M4A/Opus audio. No ads, no clutter — plus a free JSON API.",
  keywords: [
    "youtube downloader",
    "4k video downloader",
    "m4a audio downloader",
    "shorts downloader",
    "hd video download",
  ],
  authors: [{ name: "Mian Amir", url: "https://www.facebook.com/profile.php?id=61595397904295" }],
  creator: "Mian Amir",
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
