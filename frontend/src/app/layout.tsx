import type { Metadata } from "next";
import { connection } from "next/server";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.hack-track.tech"),
  title: {
    default: "HackTrack — Your Hackathon Command Center",
    template: "%s | HackTrack",
  },
  description:
    "Discover hackathons, auto-import details, track deadlines, build your team, and showcase your wins. The all-in-one platform for serious hackers.",
  keywords: [
    "hackathon tracker",
    "hackathon finder",
    "devfolio",
    "unstop",
    "devpost",
    "hackathon deadlines",
    "hackathon team",
    "coding competition",
    "hackathon India",
  ],
  authors: [{ name: "HackTrack" }],
  creator: "HackTrack",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://hack-track.tech",
    siteName: "HackTrack",
    title: "HackTrack — Your Hackathon Command Center",
    description: "Discover, track and win hackathons. Auto-import from Devfolio, Unstop, Devpost.",
    images: [{ url: "/favicon_io/android-chrome-512x512.png", width: 512, height: 512 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "HackTrack — Your Hackathon Command Center",
    description: "Discover, track and win hackathons.",
    images: ["/favicon_io/android-chrome-512x512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  icons: {
    icon: [
      { url: "/favicon_io/favicon.ico?v=2", sizes: "16x16 32x32 48x48" },
      { url: "/favicon_io/hacktrack.svg", type: "image/svg+xml", sizes: "any" },
    ],
    shortcut: "/favicon_io/favicon-32x32.png?v=2",
    apple: "/favicon_io/apple-touch-icon.png?v=2",
  },
  manifest: "/site.webmanifest",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The script nonce belongs to this response, so HTML must be rendered per request.
  await connection();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@400..700&family=Nunito:ital,wght@0,300..1000;1,300..1000&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FFEDD5] text-[#1B3A47] antialiased selection:bg-[#F4A573]/30 selection:text-[#1B3A47]">
        {children}
        <Analytics />
        <Toaster />
      </body>
    </html>
  );
}
