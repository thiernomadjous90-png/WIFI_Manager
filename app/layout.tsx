import type { ReactElement, ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WiFi Manager — Vendez vos tickets WiFi automatiquement",
  description:
    "Plateforme SaaS pour automatiser la vente de tickets WiFi via Mobile Money et MikroTik.",
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}): ReactElement {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
