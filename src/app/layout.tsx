import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/components/pwa/sw-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitSync — Adaptive Personal Fitness Coach",
  description:
    "Your fitness. Your people. Your progress. Adaptive nutrition, equipment-aware workouts, and private buddy accountability.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FitSync",
  },
};

export const viewport: Viewport = {
  themeColor: "#07111a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07111a] text-slate-100 antialiased">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
