import type { Metadata } from "next";
import { JetBrains_Mono, Open_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { QueryProvider } from "@/features/auth/QueryProvider";
import { FlashbarProvider } from "@/hooks/useFlashbar";
import { ThemeProvider } from "@/hooks/useTheme";
import "./globals.css";

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "AWS Route 53 Console",
  description: "AWS Route 53 Hosted Zones and DNS Records management console",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${openSans.variable} ${jetbrainsMono.variable}`}>
      <body>
        <ThemeProvider>
          <QueryProvider>
            <FlashbarProvider>{children}</FlashbarProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
