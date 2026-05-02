import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ZARA — AI Influencer That Roasts Your Amazon Listing",
  description:
    "Paste any Amazon product URL and ZARA, our savage AI influencer, will brutally roast your listing, give it a score, viral hooks, and a live voice-over. Built for Pixii.ai Hackathon.",
  keywords: [
    "AI influencer",
    "Amazon listing roast",
    "product analysis",
    "ecommerce",
    "TikTok hooks",
  ],
  openGraph: {
    title: "ZARA — AI Influencer That Roasts Your Amazon Listing",
    description:
      "Savage AI roasts your Amazon listing. Scores it. Gives you viral hooks. And reads it out loud.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
