import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "TRACE · Campus Lost & Found Intelligence",
  description:
    "Explainable AI matching, visual fingerprint comparison, multilingual intake, and one-time QR recovery for campus lost & found.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground font-sans flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Suspense fallback={<div className="p-6 text-sm text-muted">Loading TRACE desk…</div>}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
