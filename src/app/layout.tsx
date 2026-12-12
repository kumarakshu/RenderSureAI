import type { Metadata } from "next";
import { MotionProvider } from "@/components/animations/MotionPrimitives";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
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

const THEME_INIT_SCRIPT = `(function(){try{var k=localStorage.getItem('rendersure-theme')||'light';var d=k==='dark'||(k==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <MotionProvider>
            <ToastProvider>{children}</ToastProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
