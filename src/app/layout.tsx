import type { Metadata } from "next";
import { Inter, Cairo } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Arabic display font — clean, modern, fully supports Arabic script.
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-arabic-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Huda — Learn Arabic",
  description:
    "Huda is an AI-powered Arabic learning platform. Take a quick placement test, then learn the alphabet, vocabulary, and grammar through games.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${cairo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
