import type { Metadata } from "next";
import { MotionProvider } from "@/components/animations/MotionPrimitives";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "RenderSure AI — Render Smarter. Price Fairer. Deliver On Time.",
    template: "%s | RenderSure AI",
  },
  description:
    "Intelligent GPU scheduling, deadline-aware pricing, and transparent usage billing for international VFX, 3D animation, and ArchViz studios.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        <MotionProvider>
          <ToastProvider>{children}</ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
