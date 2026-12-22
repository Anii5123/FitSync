import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitSync — Adaptive Personal Fitness Coach",
  description:
    "Your fitness. Your people. Your progress. Adaptive nutrition, equipment-aware workouts, and private buddy accountability.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07111a] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
